/**
 * 多模态 UI 设计分析引擎：
 *  - 支持 OpenAI 兼容视觉大模型（已验证适配 DeepSeek deepseek-flash / deepseek-v4-pro 与 OpenRouter）
 *  - 内置 429/瞬时故障指数退避重试 + 多模型自动降级兜底
 *  - 提供企微简版（analyzeDesign / analyzeScreenshot）与 Web 工作台深度渲染版（analyzeUiForWorkbench）
 */
import OpenAI from "openai";
import { assertLlmEnv, env, resolveLlmModel } from "./env";
import type {
  AnalysisResult,
  AnalyzeFocusMode,
  FigmaDesignTokens,
  FigmaNodeInfo,
  WorkbenchAnalysis,
} from "../types/wechat";

/** 模型调用超时（95 秒），为视觉推理预留充足时间。 */
const TIMEOUT_MS = 95_000;
/**
 * 输出上限提高至 16384：
 * deepseek-flash / deepseek-v4-pro 等推理视觉模型会先消耗 reasoning_tokens，
 * 充足上限可彻底防止长 HTML 代码在半途被截断。
 */
const MAX_TOKENS = 16384;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /429|rate.?limit|timeout|ECONNRESET|ETIMEDOUT|overloaded|Provider returned error/i.test(msg)
  );
}

/** 从模型输出中剥离 markdown 围栏并提取 JSON 主体。 */
function extractJsonBody(text: string): string {
  let s = text.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) {
    s = fence[1].trim();
  } else if (s.startsWith("```")) {
    s = s.replace(/^```[a-z]*\s*/i, "").trim();
  }
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start !== -1 && end > start) {
    s = s.slice(start, end + 1);
  }
  return s;
}

/** 带 429 退避重试 + 备用模型降级的统一视觉调用。 */
async function callVisionWithFallback(params: {
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[];
  jsonMode?: boolean;
  temperature?: number;
  modelOverride?: string;
}): Promise<{ content: string; usedModel: string }> {
  assertLlmEnv();
  const client = new OpenAI({
    apiKey: env.llm.apiKey,
    baseURL: env.llm.baseURL,
    timeout: TIMEOUT_MS,
  });

  const primary = params.modelOverride
    ? resolveLlmModel(params.modelOverride, env.llm.baseURL)
    : env.llm.model;
  const candidateModels = [...new Set([primary, ...env.llm.fallbackModels])];

  let lastErr: unknown;
  for (const model of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const reqBody: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming & {
          reasoning_effort?: "low" | "medium" | "high";
        } = {
          model,
          temperature: params.temperature ?? 0.2,
          max_tokens: MAX_TOKENS,
          messages: params.messages,
        };
        if (/api\.deepseek\.com/i.test(env.llm.baseURL)) {
          reqBody.reasoning_effort = "low";
        }
        if (params.jsonMode) {
          reqBody.response_format = { type: "json_object" };
        }
        const res = await client.chat.completions.create(reqBody, {
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const content = res.choices?.[0]?.message?.content ?? "";
        if (!content.trim()) {
          throw new Error(`模型 ${model} 返回正文为空（可能推理耗尽 token 上限）`);
        }
        return { content, usedModel: model };
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);

        // 若模型不支持 response_format，去掉 json_object 立即再试一次
        if (params.jsonMode && /response_format|json_object|unsupported|not support/i.test(msg)) {
          try {
            const res = await client.chat.completions.create(
              {
                model,
                temperature: params.temperature ?? 0.2,
                max_tokens: MAX_TOKENS,
                messages: params.messages,
              },
              { signal: AbortSignal.timeout(TIMEOUT_MS) }
            );
            const content = res.choices?.[0]?.message?.content ?? "";
            if (content.trim()) return { content, usedModel: model };
          } catch (innerErr) {
            lastErr = innerErr;
          }
        }

        if (attempt === 0 && isRetryableStatus(lastErr)) {
          const delayMs = 1200 * (attempt + 1);
          console.warn(`[ai] ${model} 瞬时限流/异常，${delayMs}ms 后重试:`, msg.slice(0, 120));
          await sleep(delayMs);
          continue;
        }
        break;
      }
    }
    console.warn(`[ai] 模型 ${model} 调用失败，尝试降级下一个备用模型...`);
  }

  const finalMsg = lastErr instanceof Error ? lastErr.message : String(lastErr);
  throw new Error(`视觉模型分析失败: ${finalMsg}`);
}

/* ============ 1. 企微网关解析（保留兼容） ============ */

const SYSTEM_PROMPT = `你是一位资深 UI 设计师与前端工程师。请分析用户提供的界面设计图，输出严格的 JSON 对象（不要输出任何其他文字或 markdown 围栏），结构如下：
{
  "interfaceLevels": "对界面信息层级结构的简述（如：顶部导航 → 主视觉 → 内容卡片 → 底部操作区）",
  "primaryColors": ["主色调1", "主色调2", "强调色"],
  "usabilityScore": 8,
  "suggestions": ["可用性改进建议1", "建议2", "建议3"],
  "tailwindSnippet": "用 Tailwind CSS 实现该界面基础布局的 JSX 代码片段（尽量精简）",
  "reactSnippet": "用 React 组件（function component）实现核心布局的 TypeScript 代码片段"
}
注意：usabilityScore 是 0-10 的整数；suggestions 至少 2 条、最多 4 条；代码片段保持简洁可读。`;

export function parseAnalysisJson(text: string): AnalysisResult {
  if (!text) throw new Error("模型返回为空");
  const cleaned = extractJsonBody(text);
  try {
    const obj = JSON.parse(cleaned) as Partial<AnalysisResult>;
    return {
      interfaceLevels: String(obj.interfaceLevels ?? ""),
      primaryColors: Array.isArray(obj.primaryColors) ? obj.primaryColors.map(String) : [],
      usabilityScore: Number.isFinite(Number(obj.usabilityScore))
        ? Math.max(0, Math.min(10, Number(obj.usabilityScore)))
        : 0,
      suggestions: Array.isArray(obj.suggestions) ? obj.suggestions.map(String) : [],
      tailwindSnippet: String(obj.tailwindSnippet ?? ""),
      reactSnippet: String(obj.reactSnippet ?? ""),
      componentType: String(obj.componentType ?? ""),
      structure: String(obj.structure ?? ""),
      colors: Array.isArray(obj.colors)
        ? obj.colors.map((c) => ({
            name: String(c?.name ?? ""),
            value: String(c?.value ?? ""),
            note: String(c?.note ?? ""),
          }))
        : [],
      tailwindCore: String(obj.tailwindCore ?? ""),
    };
  } catch (e) {
    const preview = text.length > 300 ? `${text.slice(0, 300)}…` : text;
    throw new Error(`模型输出无法解析为 JSON：${preview}`);
  }
}

export async function analyzeDesign(
  imageUrl: string,
  nodeInfo?: FigmaNodeInfo,
  tokens?: FigmaDesignTokens
): Promise<AnalysisResult> {
  const context = buildFigmaContextText(nodeInfo, tokens);
  const userText = context
    ? `这是画板「${nodeInfo?.name ?? ""}」的设计图。\n${context}\n请按系统要求分析：`
    : "请按系统要求分析这张设计图：";

  const { content } = await callVisionWithFallback({
    jsonMode: true,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          { type: "text", text: userText },
          { type: "image_url", image_url: { url: imageUrl } },
        ],
      },
    ],
  });
  return parseAnalysisJson(content);
}

const SCREENSHOT_SYSTEM_PROMPT = `你是一个资深 UI/UX 前端工程师。请根据用户提供的 UI 截图，直接严格按照以下 Markdown 格式输出精炼的设计规范速览（字数控制在 250 字以内，确保每句话完整，严禁截断）：

## 🎨 UI 视觉与设计规范速览

> 组件类型：[一句话说明组件类型] · 可用性评分：<font color="info">[8.5 / 10]</font>

**📐 结构与组件规范**
• 容器层级：[如 rounded-2xl、边框与阴影效果]
• 间距排版：[如 space-y-4、内部内边距 p-4]
• 交互状态：[如 Hover、Active 状态表现]

**🎨 提取 Design Tokens**
• 容器背景：\`#HEX\`
• 标题/文字：\`#HEX\`
• 强调/边框：\`#HEX\`

**💡 体验优化建议**
1. [第 1 条具体建议]
2. [第 2 条具体建议]

**⚡ 核心 Tailwind 原子类**
\`div className="[提取最核心的一行 class 组合]"\``;

export async function analyzeScreenshot(imageDataUrl: string): Promise<string> {
  const { content } = await callVisionWithFallback({
    jsonMode: false,
    messages: [
      { role: "system", content: SCREENSHOT_SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          { type: "text", text: "请分析这张 UI 截图，按系统模板输出设计规范速览 Markdown：" },
          { type: "image_url", image_url: { url: imageDataUrl } },
        ],
      },
    ],
  });
  return content;
}

/* ============ 2. Web 工作台深度解析 + 实时渲染代码生成 ============ */

function buildFigmaContextText(
  nodeInfo?: FigmaNodeInfo,
  tokens?: FigmaDesignTokens
): string {
  let context = "";
  if (nodeInfo) {
    context += `画板信息：名称="${nodeInfo.name}"，类型=${nodeInfo.type ?? "未知"}，尺寸=${nodeInfo.width ?? "?"}x${nodeInfo.height ?? "?"}，子节点=${nodeInfo.childCount} 个。`;
    if (nodeInfo.fillColors.length) {
      context += `提取实色：${nodeInfo.fillColors.slice(0, 8).join(", ")}。`;
    }
    if (nodeInfo.fonts.length) {
      context += `字体：${nodeInfo.fonts.slice(0, 4).join(", ")}。`;
    }
  }
  if (tokens?.colors?.length) {
    context += `Figma 变量色：${tokens.colors
      .slice(0, 8)
      .map((c) => `${c.name}=${c.value}`)
      .join(", ")}。`;
  }
  return context;
}

const FOCUS_INSTRUCTIONS: Record<AnalyzeFocusMode, string> = {
  faithful:
    "请以【高保真复刻】为第一目标：精确还原截图的配色、渐变、圆角、阴影、排版比例与信息层级，生成的 htmlPreview 必须完整可渲染、无占位空框，文字用中文或贴合原图的真实文案。",
  tokens:
    "请以【Design Tokens 与工程规范提取】为重点：尽可能精确提取 6-8 个色板 Hex、字号/字重/字距、圆角间距与特效 CSS，htmlPreview 则用规范组件预览方式呈现。",
  redesign:
    "请以【美学升级重构】为目标：在保留原界面功能与信息结构的基础上，融入克制的暗夜/亮色高阶层次、细腻渐变描边与呼吸感留白，输出更高级的 htmlPreview 与 reactCode。",
};

const WORKBENCH_META_SYSTEM_PROMPT = `你是一位资深 UI 架构师与体验审查师。请分析用户提供的 UI 设计图，严格只输出一个合法 JSON 对象（不要输出 markdown 围栏或多余文字）：
{
  "title": "界面简明标题（如：暗黑翡翠绿关于作者卡片）",
  "componentType": "组件/页面类型（如：个人介绍卡片 / AI 控制台）",
  "aestheticStyle": "美学风格标签（如：Obsidian Dark + Emerald Glow）",
  "summary": "2 句话以内的核心设计诊断与视觉特点总结",
  "usabilityScore": 8.7,
  "interfaceLevels": ["层级1：...", "层级2：...", "层级3：..."],
  "colors": [
    { "name": "主背景", "hex": "#0D0D0F", "role": "background", "usage": "全局画布底色" },
    { "name": "主强调", "hex": "#10B981", "role": "primary", "usage": "按钮与聚焦高光" }
  ],
  "typography": [
    { "role": "主标题 H1", "font": "System Sans", "size": "30px", "weight": "700" },
    { "role": "正文 Body", "font": "System Sans", "size": "14px", "weight": "400" }
  ],
  "spacingAndRadii": [
    { "token": "卡片圆角", "value": "16px (rounded-2xl)", "usage": "主内容面板" },
    { "token": "内边距", "value": "24px (p-6)", "usage": "卡片内容区" }
  ],
  "effects": [
    { "name": "渐变/光效/玻璃质感", "css": "backdrop-filter: blur(24px); border: 1px solid rgba(255,255,255,0.1);" }
  ],
  "suggestions": [
    { "priority": "high", "title": "建议标题", "detail": "具体的可执行改进方案" }
  ]
}
注意：只提取设计与结构规范，不要输出 HTML 或 React 代码。colors 4~8 个精准 #HEX；typography 2~4 条；spacingAndRadii 2~4 条；effects 1~3 条；suggestions 2~4 条。`;

const WORKBENCH_CODE_SYSTEM_PROMPT = `你是一位顶级的资深前端工程师。请根据用户提供的 UI 设计图，只输出一个 \`\`\`html 代码块（由系统自动转换为 React TSX），严格遵守：
1. 代码必须精炼紧凑（控制在 80 行以内），但必须是一个视觉完整、可直接被 Tailwind CSS 渲染的页面片段（含容器背景色、渐变/光晕/描边、中文或贴合原图的真实文案、卡片与按钮细节）。
2. 禁止写 <html> / <head> / <body> / <script> 标签；图标优先用极简 16px 内联 SVG（单条 path）或 Unicode 图标，避免超长 SVG 路径占满输出预算。
3. 必须以 \`\`\` 完整闭合代码块，不要输出多余闲聊。`;

function sanitizeHtmlPreview(raw: string): string {
  return raw
    .replace(/^```(?:html)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<\/?(?:html|head|body)\b[^>]*>/gi, "")
    .trim();
}

function htmlToReactFallback(html: string): string {
  const jsxBody = html
    .replace(/<!--([\s\S]*?)-->/g, "{/*$1*/}")
    .replace(/\bclass=/g, "className=")
    .replace(/\bfor=/g, "htmlFor=")
    .replace(/\bstroke-width=/g, "strokeWidth=")
    .replace(/\bstroke-linecap=/g, "strokeLinecap=")
    .replace(/\bstroke-linejoin=/g, "strokeLinejoin=");
  return `export default function GeneratedUI() {\n  return (\n    <>\n${jsxBody
    .split("\n")
    .map((l) => `      ${l}`)
    .join("\n")}\n    </>\n  );\n}`;
}

function safeParseJsonLoose<T>(raw: string): T {
  const cleaned = extractJsonBody(raw).replace(/,\s*([}\]])/g, "$1");
  return JSON.parse(cleaned) as T;
}

function normalizeMetaObj(
  obj: Partial<WorkbenchAnalysis>
): Omit<WorkbenchAnalysis, "htmlPreview" | "reactCode"> {
  return {
    title: String(obj.title || "UI 设计解析结果"),
    componentType: String(obj.componentType || "界面组件"),
    aestheticStyle: String(obj.aestheticStyle || "Modern UI"),
    summary: String(obj.summary || ""),
    usabilityScore: Number.isFinite(Number(obj.usabilityScore))
      ? Math.max(0, Math.min(10, Number(obj.usabilityScore)))
      : 8.0,
    interfaceLevels: Array.isArray(obj.interfaceLevels)
      ? obj.interfaceLevels.map(String).filter(Boolean)
      : [],
    colors: Array.isArray(obj.colors)
      ? obj.colors
          .map((c) => ({
            name: String(c?.name || "Color"),
            hex: String(c?.hex || "#10B981"),
            role: String(c?.role || "accent"),
            usage: String(c?.usage || ""),
          }))
          .slice(0, 8)
      : [],
    typography: Array.isArray(obj.typography)
      ? obj.typography
          .map((t) => ({
            role: String(t?.role || "Text"),
            font: String(t?.font || "System Sans"),
            size: String(t?.size || "14px"),
            weight: String(t?.weight || "400"),
          }))
          .slice(0, 5)
      : [],
    spacingAndRadii: Array.isArray(obj.spacingAndRadii)
      ? obj.spacingAndRadii
          .map((s) => ({
            token: String(s?.token || "spacing"),
            value: String(s?.value || "16px"),
            usage: String(s?.usage || ""),
          }))
          .slice(0, 5)
      : [],
    effects: Array.isArray(obj.effects)
      ? obj.effects
          .map((e) => ({
            name: String(e?.name || "Effect"),
            css: String(e?.css || ""),
          }))
          .slice(0, 4)
      : [],
    suggestions: Array.isArray(obj.suggestions)
      ? obj.suggestions
          .map((s) => {
            const p: "high" | "medium" | "low" =
              s?.priority === "high" || s?.priority === "low" ? s.priority : "medium";
            return {
              priority: p,
              title: String(s?.title || "体验建议"),
              detail: String(s?.detail || ""),
            };
          })
          .slice(0, 5)
      : [],
  };
}

function extractFencedCode(text: string): { htmlPreview: string; reactCode: string } {
  const htmlMatch = text.match(/```html\s*([\s\S]*?)```/i);
  const tsxMatch = text.match(/```(?:tsx|jsx|typescriptreact|react)\s*([\s\S]*?)```/i);

  let htmlPreview = htmlMatch ? sanitizeHtmlPreview(htmlMatch[1]) : "";
  if (!htmlPreview) {
    // Fallback: extract first <div ...>...</div> block if fence was omitted or unclosed
    const unclosedHtml = text.match(/```html\s*([\s\S]*)$/i);
    if (unclosedHtml) {
      htmlPreview = sanitizeHtmlPreview(unclosedHtml[1]);
    } else {
      const divStart = text.indexOf("<div");
      const divEnd = text.lastIndexOf("</div>");
      if (divStart !== -1 && divEnd > divStart) {
        htmlPreview = sanitizeHtmlPreview(text.slice(divStart, divEnd + 6));
      }
    }
  }

  let reactCode = tsxMatch ? tsxMatch[1].trim() : "";
  if (!reactCode && htmlPreview) {
    reactCode = htmlToReactFallback(htmlPreview);
  }

  return { htmlPreview, reactCode };
}

export async function analyzeUiForWorkbench(opts: {
  imageUrl: string;
  nodeInfo?: FigmaNodeInfo;
  tokens?: FigmaDesignTokens;
  focus?: AnalyzeFocusMode;
  modelOverride?: string;
}): Promise<{ result: WorkbenchAnalysis; usedModel: string }> {
  const focus = opts.focus ?? "faithful";
  const context = buildFigmaContextText(opts.nodeInfo, opts.tokens);
  const focusNote = FOCUS_INSTRUCTIONS[focus];
  const ctxSuffix = context ? `\n附加上下文：${context}` : "";

  const [metaRes, codeRes] = await Promise.all([
    callVisionWithFallback({
      jsonMode: true,
      modelOverride: opts.modelOverride,
      messages: [
        { role: "system", content: WORKBENCH_META_SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `${focusNote}${ctxSuffix}\n请提取该 UI 图的 Design Tokens 与规范 JSON：`,
            },
            { type: "image_url", image_url: { url: opts.imageUrl } },
          ],
        },
      ],
    }),
    callVisionWithFallback({
      jsonMode: false,
      modelOverride: opts.modelOverride,
      messages: [
        { role: "system", content: WORKBENCH_CODE_SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `${focusNote}${ctxSuffix}\n请直接输出该界面的完整、紧凑 \`\`\`html 代码块：`,
            },
            { type: "image_url", image_url: { url: opts.imageUrl } },
          ],
        },
      ],
    }),
  ]);

  let metaObj: Partial<WorkbenchAnalysis> = {};
  try {
    metaObj = safeParseJsonLoose<Partial<WorkbenchAnalysis>>(metaRes.content);
  } catch (err) {
    console.warn("[ai] META JSON 解析容错降级:", (err as Error).message);
  }

  const { htmlPreview, reactCode } = extractFencedCode(codeRes.content);
  if (!htmlPreview && !metaObj.title) {
    throw new Error("视觉模型未能提取有效 UI 代码与规范，请重试或换张更清晰的截图");
  }

  return {
    result: {
      ...normalizeMetaObj(metaObj),
      htmlPreview,
      reactCode,
    },
    usedModel: codeRes.usedModel || metaRes.usedModel,
  };
}
