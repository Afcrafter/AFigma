/**
 * Web 工作台实时 UI 视觉解析与渲染代码生成接口。
 * POST /api/analyze
 *  - mode="image": 直接接收 Base64 Data URL 截图进行分析（绕过 Figma 限流）
 *  - mode="figma": 解析 Figma 链接 → 导出节点信息/Token/高清图 → 分析
 */
import { env } from "../../../lib/env";
import { analyzeUiForWorkbench } from "../../../lib/ai";
import {
  exportImage,
  FigmaRateLimitError,
  getDesignTokens,
  getNodeMetadata,
  parseFigmaUrl,
  resolveTargetNodeId,
} from "../../../lib/figma";
import type { AnalyzeFocusMode } from "../../../types/wechat";

export const runtime = "nodejs";
export const maxDuration = 120;

interface AnalyzeRequestBody {
  mode?: "image" | "figma";
  imageDataUrl?: string;
  figmaUrl?: string;
  focus?: AnalyzeFocusMode;
  modelOverride?: string;
  pin?: string;
}

export async function POST(req: Request): Promise<Response> {
  const startedAt = Date.now();
  let body: AnalyzeRequestBody;
  try {
    body = (await req.json()) as AnalyzeRequestBody;
  } catch {
    return Response.json({ ok: false, error: "请求体必须为 JSON" }, { status: 400 });
  }

  if (env.accessPin && body.pin !== env.accessPin) {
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

    // mode === "figma"
    const rawUrl = (body.figmaUrl ?? "").trim();
    const link = parseFigmaUrl(rawUrl);
    if (!link) {
      return Response.json(
        { ok: false, error: "无法识别该 Figma 链接，请检查是否包含 /file/ 或 /design/" },
        { status: 400 }
      );
    }
    if (!env.figma.accessToken) {
      return Response.json(
        { ok: false, error: "尚未配置 FIGMA_ACCESS_TOKEN，请改用截图粘贴模式" },
        { status: 400 }
      );
    }

    const target = await resolveTargetNodeId(link.fileKey, link.nodeId);
    const [exportRes, nodeInfo, tokens] = await Promise.all([
      exportImage(target.fileKey, target.nodeId),
      getNodeMetadata(target.fileKey, target.nodeId).catch(() => undefined),
      getDesignTokens(target.fileKey).catch(() => undefined),
    ]);

    const { result, usedModel } = await analyzeUiForWorkbench({
      imageUrl: exportRes.imageUrl,
      nodeInfo,
      tokens,
      focus,
      modelOverride: body.modelOverride,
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
