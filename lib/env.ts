/**
 * Cloudflare Workers / Node 运行时环境变量解析、模型别名归一与脱敏状态输出。
 * 所有读取均基于传入的 env binding（缺失时安全回退 process.env），不在模块顶层缓存密钥。
 */
import type { EnvStatusRow, RuntimeEnvMap } from "../types/studio";

export interface ResolvedEnvConfig {
  figma: {
    accessToken: string;
    apiBaseUrl: string;
  };
  llm: {
    apiKey: string;
    baseURL: string;
    rawModel: string;
    model: string;
    fallbackModels: string[];
  };
  accessPin: string;
}

function pickStr(rawEnv: RuntimeEnvMap | undefined, key: string): string {
  const fromArg = rawEnv?.[key];
  if (typeof fromArg === "string") return fromArg;
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return process.env[key] as string;
  }
  return "";
}

export function normalizeLlmBaseUrl(rawUrl: string, hasOpenRouterKey: boolean): string {
  const trimmed = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed) {
    return hasOpenRouterKey ? "https://openrouter.ai/api/v1" : "https://api.deepseek.com/v1";
  }
  if (/^https:\/\/api\.deepseek\.com$/i.test(trimmed)) {
    return "https://api.deepseek.com/v1";
  }
  return trimmed;
}

/**
 * 针对官方 DeepSeek 端点做模型名别名自动映射：
 * 例如 `DeepSeek-V4.1-Flash-1017` -> `deepseek-flash`，避免官方接口报 invalid_request_error。
 */
export function resolveLlmModel(rawModel: string, baseURL: string): string {
  const m = (rawModel || "").trim();
  if (!m) return "deepseek-flash";
  if (/api\.deepseek\.com/i.test(baseURL)) {
    const lower = m.toLowerCase();
    if (lower === "deepseek-flash" || lower === "deepseek-v4-pro") return lower;
    if (lower.includes("pro")) return "deepseek-v4-pro";
    if (lower.includes("flash") || lower.includes("v4")) return "deepseek-flash";
  }
  return m;
}

function buildFallbackModels(
  rawFallback: string,
  primaryModel: string,
  baseURL: string
): string[] {
  const explicit = (rawFallback || "")
    .split(",")
    .map((s) => resolveLlmModel(s, baseURL))
    .filter(Boolean);
  if (explicit.length > 0) {
    return explicit.filter((m) => m !== primaryModel);
  }
  if (/api\.deepseek\.com/i.test(baseURL)) {
    return primaryModel === "deepseek-flash" ? ["deepseek-v4-pro"] : ["deepseek-flash"];
  }
  return [];
}

/** 从 Cloudflare Env 绑定或本地 .dev.vars 解析全量配置。 */
export function readEnvConfig(rawEnv?: RuntimeEnvMap): ResolvedEnvConfig {
  const rawOpenRouterKey = pickStr(rawEnv, "OPENROUTER_API_KEY");
  const rawLlmKey = pickStr(rawEnv, "LLM_API_KEY");
  const resolvedLlmBaseUrl = normalizeLlmBaseUrl(
    pickStr(rawEnv, "LLM_BASE_URL"),
    Boolean(rawOpenRouterKey)
  );
  const rawModel =
    pickStr(rawEnv, "OPENROUTER_MODEL") ||
    pickStr(rawEnv, "LLM_MODEL") ||
    (resolvedLlmBaseUrl.includes("deepseek.com")
      ? "deepseek-flash"
      : "qwen/qwen-2.5-vl-72b-instruct");
  const resolvedPrimaryModel = resolveLlmModel(rawModel, resolvedLlmBaseUrl);

  return {
    figma: {
      accessToken: pickStr(rawEnv, "FIGMA_ACCESS_TOKEN"),
      apiBaseUrl: (pickStr(rawEnv, "FIGMA_API_BASE_URL") || "https://api.figma.com").replace(
        /\/+$/,
        ""
      ),
    },
    llm: {
      apiKey: rawLlmKey || rawOpenRouterKey || "",
      baseURL: resolvedLlmBaseUrl,
      rawModel,
      model: resolvedPrimaryModel,
      fallbackModels: buildFallbackModels(
        pickStr(rawEnv, "LLM_FALLBACK_MODELS"),
        resolvedPrimaryModel,
        resolvedLlmBaseUrl
      ),
    },
    accessPin: pickStr(rawEnv, "ACCESS_PIN"),
  };
}

export function missingEnvVars(cfg: ResolvedEnvConfig): string[] {
  const missing: string[] = [];
  if (!cfg.llm.apiKey) missing.push("LLM_API_KEY");
  if (!cfg.llm.baseURL) missing.push("LLM_BASE_URL");
  if (!cfg.llm.model) missing.push("LLM_MODEL");
  if (!cfg.figma.accessToken) missing.push("FIGMA_ACCESS_TOKEN (可选)");
  return missing;
}

/** 仅校验核心视觉模型变量；Figma Token 缺失仍可使用纯截图分析模式。 */
export function assertLlmEnv(cfg: ResolvedEnvConfig): void {
  const missing: string[] = [];
  if (!cfg.llm.apiKey) missing.push("LLM_API_KEY / OPENROUTER_API_KEY");
  if (!cfg.llm.baseURL) missing.push("LLM_BASE_URL");
  if (!cfg.llm.model) missing.push("LLM_MODEL");
  if (missing.length > 0) {
    throw new Error(`LLM 环境变量未配置完整：${missing.join(", ")}`);
  }
}

function maskSecret(v: string): string {
  if (!v) return "";
  if (v.length <= 6) return "***";
  return `${v.slice(0, 3)}****${v.slice(-3)}`;
}

export function buildEnvStatusRows(cfg: ResolvedEnvConfig): EnvStatusRow[] {
  return [
    { key: "LLM_API_KEY", value: maskSecret(cfg.llm.apiKey), ok: Boolean(cfg.llm.apiKey) },
    { key: "LLM_BASE_URL", value: cfg.llm.baseURL, ok: Boolean(cfg.llm.baseURL) },
    {
      key: "LLM_MODEL",
      value:
        cfg.llm.rawModel && cfg.llm.rawModel !== cfg.llm.model
          ? `${cfg.llm.rawModel} → ${cfg.llm.model}`
          : cfg.llm.model,
      ok: Boolean(cfg.llm.model),
    },
    {
      key: "FIGMA_ACCESS_TOKEN",
      value: maskSecret(cfg.figma.accessToken) || "未配置（截图模式免配置）",
      ok: Boolean(cfg.figma.accessToken),
    },
    { key: "FIGMA_API_BASE_URL", value: cfg.figma.apiBaseUrl, ok: true },
    {
      key: "ACCESS_PIN",
      value: cfg.accessPin ? "已开启访问口令保护" : "未设置（公开访问）",
      ok: true,
    },
  ];
}
