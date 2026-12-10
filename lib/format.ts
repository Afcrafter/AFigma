/**
 * 把 AI 分析结果格式化为企业微信 Markdown 卡片（手机端一屏速览）。
 */
import type {
  AnalysisResult,
  DesignTokenColor,
  FigmaDesignTokens,
  FigmaExport,
  FigmaNodeInfo,
} from "../types/wechat";

const TITLE = "## 🎨 UI 视觉与设计规范速览";

const info = (t: string): string => `<font color="info">${t}</font>`;
const comment = (t: string): string => `<font color="comment">${t}</font>`;
const warning = (t: string): string => `<font color="warning">${t}</font>`;

const MAX_BODY_CHARS = 280;

export interface AnalysisMarkdownOpts {
  nodeInfo?: FigmaNodeInfo;
  exports?: FigmaExport[];
  tokens?: FigmaDesignTokens;
  figmaUrl?: string;
  durationMs?: number;
}

function extractKeyClasses(tailwind: string): string[] {
  if (!tailwind) return [];
  const classes = new Set<string>();
  const re = /className={?["'`]([^"'`]+)["'`]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tailwind))) {
    for (const c of m[1].split(/\s+/)) {
      if (c && c.length < 30 && !c.includes("${")) classes.add(c);
    }
  }
  return [...classes].slice(0, 5);
}

function extractCoreLine(tailwind: string): string {
  const m = tailwind.match(/className={?["'`]([^"'`]+)["'`]/);
  return m ? m[1].trim() : "";
}

function resolveColors(
  analysis: AnalysisResult,
  tokens?: FigmaDesignTokens
): DesignTokenColor[] {
  if (analysis.colors?.length) return analysis.colors.slice(0, 3);
  if (tokens?.colors?.length) {
    return tokens.colors.slice(0, 3).map((c) => ({ name: c.name, value: c.value }));
  }
  const labels = ["主色", "强调色", "中性色"];
  return (analysis.primaryColors || [])
    .slice(0, 3)
    .map((v, i) => ({ name: labels[i] || `色 ${i + 1}`, value: v }));
}

export function formatProcessingMarkdown(nodeName?: string): string {
  return [
    TITLE,
    "",
    nodeName ? `> 正在解析：**${nodeName}**` : "> 正在分析你的图片/链接",
    "",
    comment("预计 10~45 秒，结果会自动推送。"),
  ].join("\n");
}

export function formatNoLinkMarkdown(): string {
  return [
    TITLE,
    "",
    warning("**未检测到 Figma 链接**"),
    "",
    "请发送一个 Figma 画板链接，或直接粘贴画板截图：",
    "> 截图可用 Ctrl+V 直接粘贴发送",
    "",
    comment("截图分析完全绕过 Figma API，不受限流影响。"),
  ].join("\n");
}

/**
 * 错误提示：严格区分「Figma API 频控」与「视觉大模型 API 限流/异常」，避免误导用户。
 */
export function formatErrorMarkdown(message: string): string {
  if (/Figma.*(频控|429|Rate.?Limit)/i.test(message)) {
    return [
      TITLE,
      "",
      warning("**⚠️ Figma 官方频控中**"),
      "",
      "请求过于频繁，请等待 **1 分钟**后再试，或直接发送画板截图。",
      "",
      comment("截图（Ctrl+V）可绕过 Figma API 限流。"),
    ].join("\n");
  }
  if (/429|Rate.?Limit|Provider returned error/i.test(message)) {
    return [
      TITLE,
      "",
      warning("**⚠️ 视觉模型接口限流 (429)**"),
      "",
      "当前视觉模型通道请求拥挤，已尝试重试仍受限，请稍候 10 秒再发一次，或打开 Web 工作台切换模型分析。",
      "",
      comment(`详情：${message.slice(0, 120)}`),
    ].join("\n");
  }
  return [
    TITLE,
    "",
    warning("**⚠️ 分析失败**"),
    "",
    message.slice(0, 220),
    "",
    comment("可尝试在 Web 工作台直接粘贴截图进行解析与实时渲染。"),
  ].join("\n");
}

export function formatAnalysisMarkdown(
  analysis: AnalysisResult,
  opts: AnalysisMarkdownOpts = {}
): string {
  const { exports, tokens, figmaUrl } = opts;
  const lines: string[] = [];

  lines.push(TITLE);
  lines.push("");

  const type = (analysis.componentType || analysis.interfaceLevels || "").slice(0, 30);
  const score = info(`**${analysis.usabilityScore} / 10**`);
  lines.push(type ? `> 组件类型：${type} · 可用性评分：${score}` : `> 综合可用性评分：${score}`);
  lines.push("");

  lines.push("**📐 结构与组件规范**");
  if (analysis.structure) {
    for (const row of analysis.structure.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 3)) {
      lines.push(`• ${row.slice(0, 30)}`);
    }
  } else {
    if (analysis.interfaceLevels) lines.push(`• 布局层级：${analysis.interfaceLevels.slice(0, 30)}`);
    const keyClasses = extractKeyClasses(analysis.tailwindSnippet);
    if (keyClasses.length) lines.push(`• 关键样式：\`${keyClasses.slice(0, 4).join("` `")}\``);
  }
  lines.push("");

  lines.push("**🎨 提取 Design Tokens**");
  const colors = resolveColors(analysis, tokens);
  for (const c of colors.slice(0, 3)) {
    lines.push(`• ${c.name || "色"}：\`${c.value}\`${c.note ? ` (${c.note.slice(0, 20)})` : ""}`);
  }
  lines.push("");

  if (analysis.suggestions?.length) {
    lines.push("**💡 体验优化建议**");
    analysis.suggestions
      .slice(0, 2)
      .forEach((s, i) => lines.push(`${i + 1}. ${s.slice(0, 18)}`));
    lines.push("");
  }

  const core = analysis.tailwindCore || extractCoreLine(analysis.tailwindSnippet);
  if (core) {
    lines.push("**⚡ 核心 Tailwind 代码**");
    lines.push(`\`${core.slice(0, 80)}\``);
    lines.push("");
  }

  const links: string[] = [];
  const firstExport = exports?.[0];
  if (firstExport?.imageUrl) links.push(`[🔗 高清图](${firstExport.imageUrl})`);
  if (figmaUrl) links.push(`[📐 原稿](${figmaUrl})`);

  const body = lines.join("\n");
  const bodyTrimmed =
    body.length > MAX_BODY_CHARS ? body.slice(0, MAX_BODY_CHARS) + "…" : body;
  return links.length ? `${bodyTrimmed}\n---\n${links.join(" · ")}` : bodyTrimmed;
}
