"use client";

import { useState } from "react";

export interface EnvStatusRow {
  key: string;
  value: string;
  ok: boolean;
}

interface StatusModalProps {
  open: boolean;
  onClose: () => void;
  rows: EnvStatusRow[];
  missing: string[];
  activeModel: string;
  llmBaseUrl: string;
}

export default function StatusModal({
  open,
  onClose,
  rows,
  missing,
  activeModel,
  llmBaseUrl,
}: StatusModalProps) {
  const [healthResult, setHealthResult] = useState<string>("");
  const [checking, setChecking] = useState(false);

  if (!open) return null;

  async function runHealthCheck() {
    setChecking(true);
    try {
      const res = await fetch("/api/health");
      const json = await res.json();
      setHealthResult(`HTTP ${res.status} · ok=${String(json.ok)} · ts=${json.ts}`);
    } catch (e) {
      setHealthResult(`检查失败: ${(e as Error).message}`);
    } finally {
      setChecking(false);
    }
  }

  const allOk = missing.length === 0;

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
              系统环境与企业微信网关状态
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--obs-muted)" }}>
              当前主模型：<code style={{ color: "#6ee7b7" }}>{activeModel}</code> · 端点：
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
            border: `1px solid ${allOk ? "rgba(52,211,153,0.35)" : "rgba(251,191,36,0.35)"}`,
            background: allOk ? "rgba(16,185,129,0.12)" : "rgba(245,158,11,0.10)",
            fontSize: 13,
          }}
        >
          {allOk
            ? "✅ 企业微信 + Figma + 视觉模型全链路环境变量已就绪"
            : `⚠️ 未配置项（不影响纯网页截图分析）：${missing.join(", ")}`}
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
                  {r.ok ? "✅" : "❌"}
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
          <strong style={{ color: "var(--obs-fg)" }}>企业微信回调端点：</strong>
          <code>/api/wechat</code>（安全模式，5 秒回包 + <code>waitUntil</code> 异步分析）
          <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 10 }}>
            <button className="wb-pill-btn" onClick={runHealthCheck} disabled={checking}>
              {checking ? "检测中..." : "检测 /api/health"}
            </button>
            {healthResult && <code style={{ color: "#6ee7b7" }}>{healthResult}</code>}
          </div>
        </div>
      </div>
    </div>
  );
}
