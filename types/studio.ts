/**
 * AFigma UI Studio 共享类型定义（Cloudflare Workers + Next.js Static Export）。
 */

export type RuntimeEnvMap = {
  LLM_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  LLM_BASE_URL?: string;
  LLM_MODEL?: string;
  OPENROUTER_MODEL?: string;
  LLM_FALLBACK_MODELS?: string;
  FIGMA_ACCESS_TOKEN?: string;
  FIGMA_API_BASE_URL?: string;
  ACCESS_PIN?: string;
  [key: string]: unknown;
};

export interface EnvStatusRow {
  key: string;
  value: string;
  ok: boolean;
}

export interface HealthStatusPayload {
  ok: boolean;
  ts: number;
  runtime: string;
  envRows: EnvStatusRow[];
  missing: string[];
  activeModel: string;
  llmBaseUrl: string;
  hasAccessPin: boolean;
  figmaReady: boolean;
}

/** Figma 链接解析结果。 */
export interface FigmaLink {
  fileKey: string;
  nodeId?: string;
}

/** Figma 节点元数据（精简，仅分析需要）。 */
export interface FigmaNodeInfo {
  nodeId: string;
  name: string;
  type?: string;
  width?: number;
  height?: number;
  fillColors: string[];
  fonts: string[];
  childCount: number;
}

/** Design Tokens（从 Figma Variables 提取）。 */
export interface FigmaDesignTokens {
  colors: { name: string; value: string }[];
  typography: { name: string; value: string }[];
}

/** Figma 切图导出结果。 */
export interface FigmaExport {
  nodeId: string;
  imageUrl: string;
  format: "png" | "svg";
}

/** Web 工作台深度视觉分析与实时渲染数据结构。 */
export interface WorkbenchColorToken {
  name: string;
  hex: string;
  role: string;
  usage: string;
}

export interface WorkbenchTypographyToken {
  role: string;
  font: string;
  size: string;
  weight: string;
}

export interface WorkbenchSpacingToken {
  token: string;
  value: string;
  usage: string;
}

export interface WorkbenchEffectToken {
  name: string;
  css: string;
}

export interface WorkbenchSuggestion {
  priority: "high" | "medium" | "low";
  title: string;
  detail: string;
}

export interface WorkbenchAnalysis {
  title: string;
  componentType: string;
  aestheticStyle: string;
  summary: string;
  usabilityScore: number;
  interfaceLevels: string[];
  colors: WorkbenchColorToken[];
  typography: WorkbenchTypographyToken[];
  spacingAndRadii: WorkbenchSpacingToken[];
  effects: WorkbenchEffectToken[];
  suggestions: WorkbenchSuggestion[];
  htmlPreview: string;
  reactCode: string;
}

export type AnalyzeFocusMode = "faithful" | "tokens" | "redesign";
