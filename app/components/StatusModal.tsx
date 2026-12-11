"use client";

import { useState } from "react";
import type { EnvStatusRow } from "../../types/studio";

interface StatusModalProps {
  open: boolean;
  onClose: () => void;
  rows: EnvStatusRow[];
  missing: string[];
  activeModel: string;
  llmBaseUrl: string;
  runtime: string;
  apiUnavailable?: boolean;
}

export default function StatusModal({
  open,
  onClose,
  rows,
  missing,
  activeModel,
  llmBaseUrl,
  runtime,
  apiUnavailable = false,
}: StatusModalProps) {
  const [healthResult, setHealthResult] = useState<string>("");
  const [checking, setChecking] = useState(false);

  if (!open) return null;

  async function runHealthCheck() {
    setChecking(true);
    try {
      const res = await fetch("/api/health");
      const text = await res.text();
      let json: { ok?: boolean; ts?: number; runtime?: string } | null = null;
      try {
        json = JSON.parse(text) as { ok?: boolean; ts?: number; runtime?: string };
      } catch {
        json = null;
      }
      if (!json) {
        setHealthResult(
          `HTTP ${res.status} 返回非 JSON（静态预览站不含 Worker /api，请打开 https://blast.ccwu.cc）`
        );
        return;
      }
      setHealthResult(
        `HTTP ${res.status} · ok=${String(json.ok)} · runtime=${json.runtime ?? "cf"} · ts=${json.ts}`
      );
    } catch (e) {
      setHealthResult(`检查失败: ${(e as Error).message}`);
    } finally {
      setChecking(false);
    }
  }

  const llmReady = !apiUnavailable && !missing.some((m) => m.startsWith("LLM_"));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="glass-panel modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
              系统环境与 Cloudflare Workers 状态
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--obs-muted)" }}>
              运行时：<code style={{ color: "var(--obs-accent-text)" }}>{runtime}</code> · 主模型：
              <code style={{ color: "var(--obs-accent-text)" }}>{activeModel}</code> · 端点：
              <code>{llmBaseUrl || "未配置"}</code>
            </p>
          </div>
          <button className="wb-pill-btn" onClick={onClose}>
            关闭
          </button>
        </div>

        <div
          style={{
            padding: "12px 14px",
            borderRadius: 12,
            marginBottom: 16,
            border: `1px solid ${llmReady ? "var(--obs-accent-border)" : "rgba(251,191,36,0.35)"}`,
            background: llmReady ? "var(--obs-accent-bg)" : "rgba(245,158,11,0.10)",
            fontSize: 13,
          }}
        >
          {apiUnavailable
            ? "⚠️ 当前为纯静态托管预览（无 /api 后端），请访问 Cloudflare Workers 域名 https://blast.ccwu.cc 使用 AI 解析"
            : llmReady
              ? missing.length === 0
                ? "✅ Cloudflare Workers 视觉解析引擎与 Figma 接口全链路已就绪"
                : `✅ 视觉模型已就绪（支持 Ctrl+V 截图秒级解析）；未配置项：${missing.join(", ")}`
              : `⚠️ 核心模型配置缺失：${missing.join(", ")}`}
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr style={{ textAlign: "left", color: "var(--obs-muted)" }}>
              <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--obs-border)" }}>
                变量
              </th>
              <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--obs-border)" }}>
                脱敏值
              </th>
              <th style={{ padding: "8px 10px", borderBottom: "1px solid var(--obs-border)" }}>
                状态
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td
                  style={{
                    padding: "7px 10px",
                    borderBottom: "1px solid rgba(255,255,255,0.05)",
                    fontFamily: "monospace",
                  }}
                >
                  {r.key}
                </td>
                <td
                  style={{
                    padding: "7px 10px",
                    borderBottom: "1px solid rgba(255,255,255,0.05)",
                    fontFamily: "monospace",
                    color: "var(--obs-muted)",
                    wordBreak: "break-all",
                  }}
                >
                  {r.value || "—"}
                </td>
                <td
                  style={{
                    padding: "7px 10px",
                    borderBottom: "1px solid rgba(255,255,255,0.05)",
                  }}
                >
                  {r.ok ? "✅" : "⚠️"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div
          style={{
            marginTop: 18,
            padding: 14,
            borderRadius: 12,
            background: "rgba(255,255,255,0.03)",
            border: "1px solid var(--obs-border)",
            fontSize: 12.5,
            color: "var(--obs-muted)",
            lineHeight: 1.7,
          }}
        >
          <strong style={{ color: "var(--obs-fg)" }}>Worker API 端点：</strong>
          <code>POST /api/analyze</code>（双路并发视觉解析 + 实时渲染） ·{" "}
          <code>GET /api/health</code>
          <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 10 }}>
            <button className="wb-pill-btn" onClick={runHealthCheck} disabled={checking}>
              {checking ? "检测中..." : "检测 /api/health"}
            </button>
            {healthResult && <code style={{ color: "var(--obs-accent-text)" }}>{healthResult}</code>}
          </div>
        </div>
      </div>
    </div>
  );
}
