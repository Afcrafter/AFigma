/**
 * AFigma Studio Cloudflare Worker 入口：
 *  - GET  /api/health  返回脱敏配置状态、主模型映射与运行健康状况
 *  - POST /api/analyze 接收画板截图（Base64）或 Figma 链接进行双路并发视觉解析与渲染代码生成
 *  - 其他路径交由 Cloudflare Workers Static Assets (`./out`) 处理
 */
import { analyzeUiForWorkbench } from "../lib/ai";
import { buildEnvStatusRows, missingEnvVars, readEnvConfig } from "../lib/env";
import {
  exportImage,
  FigmaRateLimitError,
  getDesignTokens,
  getNodeMetadata,
  parseFigmaUrl,
  resolveTargetNodeId,
} from "../lib/figma";
import type {
  AnalyzeFocusMode,
  HealthStatusPayload,
  RuntimeEnvMap,
} from "../types/studio";

export interface WorkerEnv extends RuntimeEnvMap {
  ASSETS: Fetcher;
}

interface AnalyzeRequestBody {
  mode?: "image" | "figma";
  imageDataUrl?: string;
  figmaUrl?: string;
  focus?: AnalyzeFocusMode;
  modelOverride?: string;
  pin?: string;
}

function handleHealth(env: WorkerEnv): Response {
  const cfg = readEnvConfig(env);
  const payload: HealthStatusPayload = {
    ok: true,
    ts: Date.now(),
    runtime: "cloudflare-workers",
    envRows: buildEnvStatusRows(cfg),
    missing: missingEnvVars(cfg),
    activeModel: cfg.llm.model,
    llmBaseUrl: cfg.llm.baseURL,
    hasAccessPin: Boolean(cfg.accessPin),
    figmaReady: Boolean(cfg.figma.accessToken),
  };
  return Response.json(payload);
}

async function handleAnalyze(req: Request, env: WorkerEnv): Promise<Response> {
  const startedAt = Date.now();
  const cfg = readEnvConfig(env);

  let body: AnalyzeRequestBody;
  try {
    body = (await req.json()) as AnalyzeRequestBody;
  } catch {
    return Response.json({ ok: false, error: "请求体必须为 JSON" }, { status: 400 });
  }

  if (cfg.accessPin && body.pin !== cfg.accessPin) {
    return Response.json(
      { ok: false, code: "PIN_REQUIRED", error: "访问口令不正确或未填写" },
      { status: 401 }
    );
  }

  const mode = body.mode ?? (body.figmaUrl ? "figma" : "image");
  const focus: AnalyzeFocusMode =
    body.focus === "tokens" || body.focus === "redesign" ? body.focus : "faithful";

  try {
    if (mode === "image") {
      const imageDataUrl = (body.imageDataUrl ?? "").trim();
      if (!imageDataUrl.startsWith("data:image/")) {
        return Response.json(
          { ok: false, error: "请上传有效的图片或按 Ctrl+V 粘贴画板截图" },
          { status: 400 }
        );
      }

      const { result, usedModel } = await analyzeUiForWorkbench({
        imageUrl: imageDataUrl,
        focus,
        modelOverride: body.modelOverride,
        rawEnv: env,
      });

      return Response.json({
        ok: true,
        result,
        sourceImageUrl: imageDataUrl,
        meta: {
          mode: "image",
          model: usedModel,
          durationMs: Date.now() - startedAt,
        },
      });
    }

    const rawUrl = (body.figmaUrl ?? "").trim();
    const link = parseFigmaUrl(rawUrl);
    if (!link) {
      return Response.json(
        { ok: false, error: "无法识别该 Figma 链接，请检查是否包含 /file/ 或 /design/" },
        { status: 400 }
      );
    }
    if (!cfg.figma.accessToken) {
      return Response.json(
        { ok: false, error: "尚未配置 FIGMA_ACCESS_TOKEN，请改用截图粘贴模式" },
        { status: 400 }
      );
    }

    const target = await resolveTargetNodeId(link.fileKey, link.nodeId, env);
    const [exportRes, nodeInfo, tokens] = await Promise.all([
      exportImage(target.fileKey, target.nodeId, env),
      getNodeMetadata(target.fileKey, target.nodeId, env).catch(() => undefined),
      getDesignTokens(target.fileKey, env).catch(() => undefined),
    ]);

    const { result, usedModel } = await analyzeUiForWorkbench({
      imageUrl: exportRes.imageUrl,
      nodeInfo,
      tokens,
      focus,
      modelOverride: body.modelOverride,
      rawEnv: env,
    });

    return Response.json({
      ok: true,
      result,
      sourceImageUrl: exportRes.imageUrl,
      meta: {
        mode: "figma",
        model: usedModel,
        durationMs: Date.now() - startedAt,
        figmaNode: {
          fileKey: target.fileKey,
          nodeId: target.nodeId,
          name: nodeInfo?.name ?? target.nodeId,
        },
      },
    });
  } catch (err) {
    if (err instanceof FigmaRateLimitError) {
      return Response.json(
        {
          ok: false,
          code: "FIGMA_RATE_LIMIT",
          error: "Figma 官方 API 频控中，建议直接将画板截图（Ctrl+V）粘贴到左侧画布秒级分析！",
        },
        { status: 429 }
      );
    }
    const message = err instanceof Error ? err.message : String(err);
    const isLlm429 = /429|Rate.?Limit|Provider returned error/i.test(message);
    return Response.json(
      {
        ok: false,
        code: isLlm429 ? "LLM_RATE_LIMIT" : "ANALYZE_ERROR",
        error: message,
      },
      { status: isLlm429 ? 429 : 500 }
    );
  }
}

const workerHandler: ExportedHandler<WorkerEnv> = {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return handleHealth(env);
    }
    if (url.pathname === "/api/analyze" && request.method === "POST") {
      return handleAnalyze(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};

export default workerHandler;
