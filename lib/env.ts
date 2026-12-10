/**
 * 环境变量读取、模型别名归一与校验。
 * 不在模块顶层 throw（避免 `next build` 因缺 .env 而失败）。
 */

const WECHAT_DEFAULT_API_BASE = "https://qyapi.weixin.qq.com";
const AES_KEY_LEN = 43;

function normalizeLlmBaseUrl(rawUrl: string, hasOpenRouterKey: boolean): string {
  const trimmed = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!trimmed) {
    return hasOpenRouterKey ? "https://openrouter.ai/api/v1" : "";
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

function buildFallbackModels(primaryModel: string, baseURL: string): string[] {
  const explicit = (process.env.LLM_FALLBACK_MODELS || "")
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

const rawOpenRouterKey = process.env.OPENROUTER_API_KEY ?? "";
const rawLlmKey = process.env.LLM_API_KEY ?? "";
const resolvedLlmBaseUrl = normalizeLlmBaseUrl(
  process.env.LLM_BASE_URL ?? "",
  Boolean(rawOpenRouterKey)
);
const rawModel =
  process.env.OPENROUTER_MODEL ||
  process.env.LLM_MODEL ||
  (resolvedLlmBaseUrl.includes("deepseek.com")
    ? "deepseek-flash"
    : "qwen/qwen-2.5-vl-72b-instruct");

const resolvedPrimaryModel = resolveLlmModel(rawModel, resolvedLlmBaseUrl);

export const env = {
  wechat: {
    corpid: process.env.WECHAT_CORP_ID || process.env.WECHAT_CORPID || "",
    agentId: process.env.WECHAT_AGENT_ID ?? "",
    secret: process.env.WECHAT_SECRET ?? "",
    token: process.env.WECHAT_TOKEN ?? "",
    encodingAESKey: process.env.WECHAT_ENCODING_AES_KEY ?? "",
    apiBaseUrl: process.env.WECHAT_API_BASE_URL || WECHAT_DEFAULT_API_BASE,
  },
  figma: {
    accessToken: process.env.FIGMA_ACCESS_TOKEN ?? "",
    apiBaseUrl: process.env.FIGMA_API_BASE_URL || "https://api.figma.com",
  },
  llm: {
    apiKey: rawLlmKey || rawOpenRouterKey || "",
    baseURL: resolvedLlmBaseUrl,
    rawModel,
    model: resolvedPrimaryModel,
    fallbackModels: buildFallbackModels(resolvedPrimaryModel, resolvedLlmBaseUrl),
  },
  accessPin: process.env.ACCESS_PIN ?? "",
};

/** 返回缺失的企微+Figma+LLM全量环境变量名列表（供系统状态面板展示）。 */
export function missingEnvVars(): string[] {
  const missing: string[] = [];
  if (!env.wechat.corpid) missing.push("WECHAT_CORP_ID");
  if (!env.wechat.agentId) missing.push("WECHAT_AGENT_ID");
  if (!env.wechat.secret) missing.push("WECHAT_SECRET");
  if (!env.wechat.token) missing.push("WECHAT_TOKEN");
  if (!env.wechat.encodingAESKey) missing.push("WECHAT_ENCODING_AES_KEY");
  if (!env.figma.accessToken) missing.push("FIGMA_ACCESS_TOKEN");
  if (!env.llm.apiKey) missing.push("LLM_API_KEY / OPENROUTER_API_KEY");
  if (!env.llm.baseURL) missing.push("LLM_BASE_URL");
  if (!env.llm.model) missing.push("LLM_MODEL");
  return missing;
}

/** 仅校验 LLM 必备变量（Web 截图工作台无需企微变量即可直接运行）。 */
export function assertLlmEnv(): void {
  const missing: string[] = [];
  if (!env.llm.apiKey) missing.push("LLM_API_KEY / OPENROUTER_API_KEY");
  if (!env.llm.baseURL) missing.push("LLM_BASE_URL");
  if (!env.llm.model) missing.push("LLM_MODEL");
  if (missing.length > 0) {
    throw new Error(`LLM 环境变量未配置完整：${missing.join(", ")}`);
  }
}

/** 校验企微回调与全链路所需环境变量。 */
export function assertEnv(): void {
  const errors: string[] = [];
  const missing = missingEnvVars();
  if (missing.length > 0) {
    errors.push(`缺少环境变量: ${missing.join(", ")}`);
  }
  if (env.wechat.encodingAESKey && env.wechat.encodingAESKey.length !== AES_KEY_LEN) {
    errors.push(
      `WECHAT_ENCODING_AES_KEY 长度必须为 ${AES_KEY_LEN} 位（当前 ${env.wechat.encodingAESKey.length} 位），请勿误填回调 Token`
    );
  }
  if (errors.length > 0) {
    throw new Error(errors.join("；") + "。请检查 Vercel 环境变量或 .env.local");
  }
}
