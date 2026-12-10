import { env, missingEnvVars } from "../lib/env";
import WorkbenchClient from "./components/WorkbenchClient";
import type { EnvStatusRow } from "./components/StatusModal";

export const dynamic = "force-dynamic";

function mask(v: string): string {
  if (!v) return "";
  if (v.length <= 6) return "***";
  return `${v.slice(0, 3)}****${v.slice(-3)}`;
}

export default function Home() {
  const missing = missingEnvVars();
  const rows: EnvStatusRow[] = [
    { key: "WECHAT_CORP_ID", value: mask(env.wechat.corpid), ok: !!env.wechat.corpid },
    { key: "WECHAT_AGENT_ID", value: env.wechat.agentId, ok: !!env.wechat.agentId },
    { key: "WECHAT_SECRET", value: mask(env.wechat.secret), ok: !!env.wechat.secret },
    { key: "WECHAT_TOKEN", value: mask(env.wechat.token), ok: !!env.wechat.token },
    {
      key: "WECHAT_ENCODING_AES_KEY",
      value: mask(env.wechat.encodingAESKey),
      ok: !!env.wechat.encodingAESKey,
    },
    { key: "WECHAT_API_BASE_URL", value: env.wechat.apiBaseUrl, ok: true },
    { key: "FIGMA_ACCESS_TOKEN", value: mask(env.figma.accessToken), ok: !!env.figma.accessToken },
    { key: "FIGMA_API_BASE_URL", value: env.figma.apiBaseUrl, ok: true },
    { key: "LLM_API_KEY", value: mask(env.llm.apiKey), ok: !!env.llm.apiKey },
    { key: "LLM_BASE_URL", value: env.llm.baseURL, ok: !!env.llm.baseURL },
    {
      key: "LLM_MODEL",
      value:
        env.llm.rawModel && env.llm.rawModel !== env.llm.model
          ? `${env.llm.rawModel} → ${env.llm.model}`
          : env.llm.model,
      ok: !!env.llm.model,
    },
  ];

  return (
    <WorkbenchClient
      envRows={rows}
      missingEnv={missing}
      activeModel={env.llm.model}
      llmBaseUrl={env.llm.baseURL}
      hasAccessPin={Boolean(env.accessPin)}
    />
  );
}
