"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import StatusModal from "./StatusModal";
import { SAMPLE_WORKBENCH_ANALYSIS } from "../../lib/sample-analysis";
import type {
  AnalyzeFocusMode,
  EnvStatusRow,
  HealthStatusPayload,
  WorkbenchAnalysis,
} from "../../types/studio";

type LeftTab = "overview" | "tokens";
type RightTab = "render" | "html" | "react";
type ViewportSize = "desktop" | "tablet" | "mobile";

/**
 * 将用户粘贴/选择的图片压缩缩放至最长边 ≤ 1600px，
 * 确保 Worker 请求体精简高效且视觉模型推理更快。
 */
async function compressImageFile(file: File | Blob): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("读取图片失败"));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && rawUrl.length < 1_400_000) {
        resolve(rawUrl);
        return;
      }
      const scale = Math.min(maxDim / width, maxDim / height, 1);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.9));
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

async function safeReadJson<T>(res: Response, _endpointLabel: string): Promise<T> {
  const raw = await res.text();
  try {
    return JSON.parse(raw) as T;
  } catch {
    if (/^\s*</.test(raw)) {
      throw new Error("无 /api 后端，请用 CF 域名访问");
    }
    throw new Error(`接口异常 (${res.status})`);
  }
}

function buildIframeSrcDoc(htmlPreview: string): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, "PingFang SC", sans-serif; }
  </style>
</head>
<body>
${htmlPreview || '<div class="min-h-screen bg-[#0D0D0F] text-zinc-400 grid place-items-center text-sm">暂无可渲染 HTML 片段</div>'}
</body>
</html>`;
}

export default function WorkbenchClient() {
  const [envRows, setEnvRows] = useState<EnvStatusRow[]>([]);
  const [missingEnv, setMissingEnv] = useState<string[]>([]);
  const [activeModel, setActiveModel] = useState<string>("deepseek-flash");
  const [llmBaseUrl, setLlmBaseUrl] = useState<string>("https://api.deepseek.com/v1");
  const [hasAccessPin, setHasAccessPin] = useState<boolean>(false);
  const [runtimeName, setRuntimeName] = useState<string>("cloudflare-workers");
  const [healthLoaded, setHealthLoaded] = useState<boolean>(false);
  const [apiUnavailable, setApiUnavailable] = useState<boolean>(false);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [bottomOpen, setBottomOpen] = useState<boolean>(false);

  const [imageDataUrl, setImageDataUrl] = useState<string>("");
  const [figmaUrl, setFigmaUrl] = useState<string>("");
  const [focus, setFocus] = useState<AnalyzeFocusMode>("faithful");
  const [modelOverride, setModelOverride] = useState<string>("deepseek-flash");
  const [pin, setPin] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [dragging, setDragging] = useState(false);

  const [analysis, setAnalysis] = useState<WorkbenchAnalysis>(SAMPLE_WORKBENCH_ANALYSIS);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string>("");
  const [metaInfo, setMetaInfo] = useState<{ model: string; durationMs?: number; isSample?: boolean }>({
    model: "deepseek-flash",
    isSample: true,
  });

  const [leftTab, setLeftTab] = useState<LeftTab>("overview");
  const [rightTab, setRightTab] = useState<RightTab>("render");
  const [viewport, setViewport] = useState<ViewportSize>("desktop");
  const [statusOpen, setStatusOpen] = useState(false);

  const noticeTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showNotice = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    setNotice({ kind, text });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  const handleImageBlob = useCallback(
    async (blob: File | Blob) => {
      try {
        const compressed = await compressImageFile(blob);
        setImageDataUrl(compressed);
        setSourcePreviewUrl(compressed);
        showNotice("已载入截图，点击开始解析", "ok");
      } catch (e) {
        showNotice((e as Error).message, "err");
      }
    },
    [showNotice]
  );

  // 启动时读取 Worker 运行时状态与主模型映射
  useEffect(() => {
    let cancelled = false;
    fetch("/api/health")
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return safeReadJson<HealthStatusPayload>(res, "/api/health");
      })
      .then((data) => {
        if (!data || cancelled) return;
        setApiUnavailable(false);
        setEnvRows(data.envRows ?? []);
        setMissingEnv(data.missing ?? []);
        if (data.activeModel) {
          setActiveModel(data.activeModel);
          setModelOverride(data.activeModel);
          setMetaInfo((prev) => (prev.isSample ? { ...prev, model: data.activeModel } : prev));
        }
        if (data.llmBaseUrl) setLlmBaseUrl(data.llmBaseUrl);
        if (data.runtime) setRuntimeName(data.runtime);
        setHasAccessPin(Boolean(data.hasAccessPin));
        setHealthLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setApiUnavailable(true);
        setHealthLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 全局 Ctrl+V 粘贴截图支持
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleImageBlob(blob);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleImageBlob]);

  async function runAnalyze(explicitMode?: "image" | "figma") {
    const mode = explicitMode ?? (imageDataUrl ? "image" : "figma");
    if (mode === "image" && !imageDataUrl) {
      showNotice("请先粘贴截图或填入 Figma 链接", "err");
      return;
    }
    if (mode === "figma" && !figmaUrl.trim()) {
      showNotice("请粘贴截图或填写 Figma 链接", "err");
      return;
    }

    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          imageDataUrl: mode === "image" ? imageDataUrl : undefined,
          figmaUrl: mode === "figma" ? figmaUrl.trim() : undefined,
          focus,
          modelOverride,
          pin: pin || undefined,
        }),
      });
      const json = await safeReadJson<{
        ok?: boolean;
        error?: string;
        result?: WorkbenchAnalysis;
        sourceImageUrl?: string;
        meta?: { model?: string; durationMs?: number };
      }>(res, "/api/analyze");
      if (!res.ok || !json.ok || !json.result) {
        throw new Error(json.error || `请求失败 (${res.status})`);
      }
      setAnalysis(json.result);
      if (json.sourceImageUrl) setSourcePreviewUrl(json.sourceImageUrl);
      setMetaInfo({
        model: json.meta?.model || modelOverride,
        durationMs: json.meta?.durationMs,
        isSample: false,
      });
      setRightTab("render");
      setBottomOpen(true);
      showNotice("解析与渲染完成", "ok");
    } catch (e) {
      showNotice((e as Error).message, "err");
    } finally {
      setLoading(false);
    }
  }

  function copyText(text: string, label: string) {
    navigator.clipboard.writeText(text).then(
      () => showNotice(`已复制 ${label}`, "ok"),
      () => showNotice("复制失败，请手动复制", "err")
    );
  }

  function copyCssVariables() {
    const lines = [":root {"];
    for (const c of analysis.colors) {
      const varName = c.role.replace(/[^a-zA-Z0-9_-]/g, "-").toLowerCase() || "color";
      lines.push(`  --token-${varName}: ${c.hex}; /* ${c.name} */`);
    }
    lines.push("}");
    copyText(lines.join("\n"), "CSS 变量");
  }

  function openInNewWindow() {
    const win = window.open("", "_blank");
    if (!win) {
      showNotice("新窗口被拦截，请允许弹窗", "err");
      return;
    }
    win.document.open();
    win.document.write(buildIframeSrcDoc(analysis.htmlPreview));
    win.document.close();
  }

  const iframeSrcDoc = useMemo(
    () => buildIframeSrcDoc(analysis.htmlPreview),
    [analysis.htmlPreview]
  );

  const iframeWidth =
    viewport === "mobile" ? "390px" : viewport === "tablet" ? "768px" : "100%";

  const isDeepSeek = /deepseek\.com/i.test(llmBaseUrl);

  return (
    <div className="wb-shell">
      <header className="wb-header">
        <div className="wb-brand">
          <div className="liquid-badge">AF</div>
          <div>
            <div className="wb-brand-title">
              AF<span style={{ opacity: 0.45 }}>·</span>
              <span className="studio-gradient-text">Figma</span> UI Studio
            </div>
            <div className="wb-brand-sub">
              截图 / Figma 链接 → Design Tokens 提取 → 实时沙箱渲染与代码生成
            </div>
          </div>
        </div>

        <div className="wb-header-right">
          <button
            className="wb-pill-btn"
            onClick={() => {
              setAnalysis(SAMPLE_WORKBENCH_ANALYSIS);
              setMetaInfo({ model: modelOverride, isSample: true });
              setRightTab("render");
              showNotice("已恢复默认沙箱", "ok");
            }}
          >
            示例预览
          </button>

          <button
            className={`wb-pill-btn ${
              healthLoaded && !apiUnavailable && !missingEnv.some((m) => m.startsWith("LLM_"))
                ? "active"
                : ""
            }`}
            onClick={() => setStatusOpen(true)}
          >
            <span>
              {!healthLoaded
                ? "⚙ 检测状态..."
                : apiUnavailable
                  ? "⚠ 无 /api 后端"
                  : !missingEnv.some((m) => m.startsWith("LLM_"))
                    ? "● CF Workers 已就绪"
                    : "⚙ 系统状态"}
            </span>
          </button>
        </div>
      </header>

      {notice && (
        <div
          role="status"
          className={`wb-top-notice ${notice.kind === "err" ? "err" : "ok"}`}
        >
          <span>{notice.kind === "err" ? "⚠" : "✓"} {notice.text}</span>
          <button
            type="button"
            className="wb-notice-close"
            aria-label="关闭提醒"
            onClick={() => setNotice(null)}
          >
            ✕
          </button>
        </div>
      )}

      <main className="wb-main">
        {/* 第一、二板块并排对齐：1. 视觉解析输入（左） + 2. 实时渲染预览（右） */}
        <div className="wb-top-grid">
          {/* 板块 1：视觉解析输入 */}
          <section className="wb-left-col">
            <div className="studio-glow-ring dropzone">
              <div className="wb-card-head">
                <span className="wb-card-title">视觉解析输入</span>
                <button
                  type="button"
                  className={`wb-guide-toggle ${guideOpen ? "active" : ""}`}
                  onClick={() => setGuideOpen((v) => !v)}
                >
                  {guideOpen ? "收起说明" : "设置说明"}
                </button>
              </div>

              {guideOpen && (
                <div className="wb-guide-box">
                  <div>1. <strong>截图模式</strong>：按 <code>Ctrl+V</code> 粘贴或上传图片，直连视觉模型（免 Token）。</div>
                  <div>2. <strong>环境变量</strong>：在 Cloudflare Workers 配置 <code>LLM_API_KEY</code> 与 <code>LLM_BASE_URL</code>。</div>
                  <div>3. <strong>访问域名</strong>：请使用绑定 CF Workers 的域名（静态站不含 <code>/api</code>）。</div>
                </div>
              )}

              <div
                className={`dropzone-area ${dragging ? "dragging" : ""}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith("image/")) {
                  void handleImageBlob(file);
                }
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImageBlob(file);
                }}
              />
              <div style={{ fontSize: 13.5, fontWeight: 600, color: "#fafafa" }}>
                {imageDataUrl ? "✅ 已就绪：画板截图（点击更换或 Ctrl+V 覆盖）" : "📋 直接按 Ctrl+V 粘贴截图，或拖拽/点击上传"}
              </div>
              <div style={{ fontSize: 12, color: "var(--obs-muted)", marginTop: 4 }}>
                纯截图直连视觉模型，完全绕过 Figma 官方 API 限流
              </div>
            </div>

            {sourcePreviewUrl && (
              <div
                style={{
                  borderRadius: 12,
                  overflow: "hidden",
                  border: "1px solid var(--obs-border)",
                  background: "#09090b",
                  maxHeight: 160,
                  display: "grid",
                  placeItems: "center",
                  position: "relative",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sourcePreviewUrl}
                  alt="待分析 UI 参考图"
                  style={{ maxWidth: "100%", maxHeight: 158, objectFit: "contain" }}
                />
                {imageDataUrl && (
                  <button
                    className="wb-pill-btn"
                    style={{ position: "absolute", top: 8, right: 8, height: 26, fontSize: 11 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setImageDataUrl("");
                      setSourcePreviewUrl("");
                    }}
                  >
                    清除图片
                  </button>
                )}
              </div>
            )}

            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="url"
                className="wb-input"
                placeholder="或粘贴 Figma 链接（https://www.figma.com/design/...）"
                value={figmaUrl}
                onChange={(e) => setFigmaUrl(e.target.value)}
              />
            </div>

            {hasAccessPin && (
              <input
                type="password"
                className="wb-input"
                placeholder="输入访问口令 (ACCESS_PIN)"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
              />
            )}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <select
                  className="wb-select"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value as AnalyzeFocusMode)}
                  title="解析策略"
                >
                  <option value="faithful">高保真复刻渲染</option>
                  <option value="tokens">Design Tokens 深度提取</option>
                  <option value="redesign">美学升级重构</option>
                </select>

                {isDeepSeek ? (
                  <select
                    className="wb-select"
                    value={modelOverride}
                    onChange={(e) => setModelOverride(e.target.value)}
                    title="视觉模型选择"
                  >
                    <option value="deepseek-flash">deepseek-flash (极速)</option>
                    <option value="deepseek-v4-pro">deepseek-v4-pro (旗舰)</option>
                  </select>
                ) : (
                  <input
                    className="wb-select"
                    style={{ width: 170 }}
                    value={modelOverride}
                    onChange={(e) => setModelOverride(e.target.value)}
                    placeholder="视觉模型名"
                  />
                )}
              </div>

              <button
                className="studio-gradient-fill sug-btn"
                style={{ padding: "9px 18px", borderRadius: 12, fontSize: 13 }}
                disabled={loading}
                onClick={() => void runAnalyze(imageDataUrl ? "image" : "figma")}
              >
                <span className="sug-streak" aria-hidden="true" />
                <span style={{ position: "relative", zIndex: 1 }}>
                  {loading ? "✦ 视觉解析渲染中..." : "✦ 开始解析与渲染"}
                </span>
              </button>
            </div>
          </div>
        </section>

          {/* 板块 2（原第三板块移至第二位）：实时沙箱渲染预览 */}
          <section className="glass-panel wb-right-col">
            <div className="bento-wash-glow" aria-hidden="true" />
            <div className="preview-toolbar">
              <div className="wb-tabs">
                <button
                  className={`wb-tab ${rightTab === "render" ? "active" : ""}`}
                  onClick={() => setRightTab("render")}
                >
                  ✦ 实时渲染预览
                </button>
                <button
                  className={`wb-tab ${rightTab === "html" ? "active" : ""}`}
                  onClick={() => setRightTab("html")}
                >
                  HTML + Tailwind
                </button>
                <button
                  className={`wb-tab ${rightTab === "react" ? "active" : ""}`}
                  onClick={() => setRightTab("react")}
                >
                  React + TS
                </button>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                {rightTab === "render" && (
                  <div className="wb-tabs">
                    <button
                      className={`wb-tab ${viewport === "desktop" ? "active" : ""}`}
                      onClick={() => setViewport("desktop")}
                    >
                      桌面
                    </button>
                    <button
                      className={`wb-tab ${viewport === "tablet" ? "active" : ""}`}
                      onClick={() => setViewport("tablet")}
                    >
                      平板
                    </button>
                    <button
                      className={`wb-tab ${viewport === "mobile" ? "active" : ""}`}
                      onClick={() => setViewport("mobile")}
                    >
                      手机
                    </button>
                  </div>
                )}

                <button className="wb-pill-btn" onClick={openInNewWindow}>
                  新窗口预览
                </button>
                <button
                  className="wb-pill-btn active"
                  onClick={() =>
                    copyText(
                      rightTab === "react" ? analysis.reactCode : analysis.htmlPreview,
                      rightTab === "react" ? "React 组件代码" : "HTML + Tailwind 代码"
                    )
                  }
                >
                  复制代码
                </button>
              </div>
            </div>

            {rightTab === "render" ? (
              <div className="preview-viewport">
                <iframe
                  title="UI 实时沙箱渲染"
                  className="preview-frame"
                  style={{ width: iframeWidth }}
                  sandbox="allow-scripts"
                  srcDoc={iframeSrcDoc}
                />
              </div>
            ) : (
              <pre className="code-block">
                <code>{rightTab === "react" ? analysis.reactCode : analysis.htmlPreview}</code>
              </pre>
            )}
          </section>
        </div>

        {/* 板块 3（原第二板块移至最下方并支持折叠，未来陆续板块顺次往下放） */}
        <section className="glass-panel wb-bottom-panel">
          <div className="wb-collapse-head" onClick={() => setBottomOpen((v) => !v)}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", minWidth: 0 }}>
              <span className="wb-card-title">{analysis.title}</span>
              <span
                className="tabular-nums"
                style={{
                  padding: "2px 8px",
                  borderRadius: 9999,
                  background: "var(--obs-accent-bg)",
                  border: "1px solid var(--obs-accent-border)",
                  fontWeight: 700,
                  fontSize: 11.5,
                  color: "var(--obs-accent-text)",
                }}
              >
                {analysis.usabilityScore.toFixed(1)} / 10
              </span>
              <span style={{ fontSize: 12, color: "var(--obs-muted)" }}>
                {metaInfo.isSample ? "默认沙箱" : `${metaInfo.model} · ${((metaInfo.durationMs ?? 0) / 1000).toFixed(1)}s`}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }} onClick={(e) => e.stopPropagation()}>
              {bottomOpen && (
                <div className="wb-tabs">
                  <button
                    className={`wb-tab ${leftTab === "overview" ? "active" : ""}`}
                    onClick={() => setLeftTab("overview")}
                  >
                    设计概览
                  </button>
                  <button
                    className={`wb-tab ${leftTab === "tokens" ? "active" : ""}`}
                    onClick={() => setLeftTab("tokens")}
                  >
                    Tokens ({analysis.colors.length})
                  </button>
                </div>
              )}
              <button
                type="button"
                className={`wb-guide-toggle ${bottomOpen ? "active" : ""}`}
                onClick={() => setBottomOpen((v) => !v)}
              >
                {bottomOpen ? "收起 ▲" : "展开详情 ▼"}
              </button>
            </div>
          </div>

          {bottomOpen && (
            <div className="wb-collapse-body">
              {leftTab === "overview" ? (
                <div className="wb-bottom-grid">
                  <div className="wb-bottom-col">
                    <div style={{ fontSize: 12, color: "var(--obs-accent-text)", fontWeight: 600 }}>
                      {analysis.componentType} · {analysis.aestheticStyle}
                    </div>
                    {analysis.summary && (
                      <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55, color: "var(--obs-muted)" }}>
                        {analysis.summary}
                      </p>
                    )}
                    {analysis.interfaceLevels.length > 0 && (
                      <div className="wb-compact-group">
                        <div className="wb-section-label">结构层级</div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                          {analysis.interfaceLevels.slice(0, 4).map((lvl, idx) => (
                            <div key={idx} className="wb-level-row">
                              <span className="wb-level-dot" />
                              <span>{lvl}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {analysis.suggestions.length > 0 && (
                    <div className="wb-bottom-col">
                      <div className="wb-section-label">优化建议</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {analysis.suggestions.slice(0, 3).map((s, idx) => (
                          <div key={idx} className="wb-tip-row">
                            <div style={{ fontSize: 12, fontWeight: 600, color: "#f4f4f5" }}>
                              <span
                                style={{
                                  fontSize: 10,
                                  padding: "1px 6px",
                                  borderRadius: 9999,
                                  marginRight: 6,
                                  background:
                                    s.priority === "high"
                                      ? "rgba(244,63,94,0.2)"
                                      : "var(--obs-accent-bg)",
                                  color:
                                    s.priority === "high" ? "#fda4af" : "var(--obs-accent-text)",
                                }}
                              >
                                {s.priority.toUpperCase()}
                              </span>
                              {s.title}
                            </div>
                            {s.detail && (
                              <div style={{ fontSize: 11.5, color: "var(--obs-muted)", marginTop: 3, lineHeight: 1.45 }}>
                                {s.detail}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>🎨 提取色板（点击复制 HEX）</span>
                  <button className="wb-pill-btn" style={{ height: 28, fontSize: 11.5 }} onClick={copyCssVariables}>
                    复制 :root CSS
                  </button>
                </div>

                <div className="swatch-grid">
                  {analysis.colors.map((c, idx) => (
                    <button
                      key={`${c.hex}-${idx}`}
                      className="swatch-card"
                      onClick={() => copyText(c.hex, c.hex)}
                      title={`点击复制 ${c.hex}`}
                    >
                      <span className="swatch-chip" style={{ background: c.hex }} />
                      <span style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#fafafa" }}>{c.name}</div>
                        <div
                          style={{
                            fontSize: 11,
                            fontFamily: "monospace",
                            color: "var(--obs-accent-text)",
                            marginTop: 2,
                          }}
                        >
                          {c.hex}
                        </div>
                      </span>
                    </button>
                  ))}
                </div>

                {analysis.typography.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>🔤 字体排版比例</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {analysis.typography.map((t, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: 12,
                            padding: "7px 10px",
                            borderRadius: 9,
                            background: "rgba(255,255,255,0.03)",
                            border: "1px solid var(--obs-border)",
                          }}
                        >
                          <span>{t.role}</span>
                          <span style={{ fontFamily: "monospace", color: "var(--obs-muted)" }}>
                            {t.size} · w{t.weight}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {analysis.effects.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>✨ 渐变 / 光效 CSS</div>
                    {analysis.effects.map((ef, idx) => (
                      <div
                        key={idx}
                        onClick={() => copyText(ef.css, ef.name)}
                        style={{
                          padding: "8px 10px",
                          borderRadius: 9,
                          background: "#09090b",
                          border: "1px solid var(--obs-border)",
                          fontSize: 11.5,
                          marginBottom: 6,
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ color: "var(--obs-accent-text)", fontWeight: 600, marginBottom: 3 }}>{ef.name}</div>
                        <code style={{ color: "var(--obs-muted)", wordBreak: "break-all" }}>{ef.css}</code>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            </div>
          )}
        </section>
      </main>

      <StatusModal
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        rows={envRows}
        missing={missingEnv}
        activeModel={metaInfo.model || activeModel}
        llmBaseUrl={llmBaseUrl}
        runtime={runtimeName}
        apiUnavailable={apiUnavailable}
      />
    </div>
  );
}
