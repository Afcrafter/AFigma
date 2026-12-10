import type { WorkbenchAnalysis } from "../types/studio";

export const SAMPLE_WORKBENCH_ANALYSIS: WorkbenchAnalysis = {
  title: "Obsidian Studio 深海极光控制台",
  componentType: "SaaS 控制台 / 定价与额度看板",
  aestheticStyle: "Obsidian Dark + Shallow-to-Deep Ocean Glow",
  summary:
    "采用沉静暗夜锌底色（#0B0E14 内嵌画布 + #141821 卡片）搭配浅海雾蓝至深海蔚蓝的参数化单色渐变（#E0F2FE → #38BDF8 → #0284C7），1px 发光边框克制聚焦核心交互区。",
  usabilityScore: 9.2,
  interfaceLevels: [
    "顶部导航栏（58px）：浅海玻璃徽标、实时健康胶囊与示例切换",
    "Hero 聚焦区：居中标题 + 1px 浅海蓝渐变光环 Prompt 输入框",
    "指标网格（3 列）：等宽 tabular-nums 额度与吞吐 KPI 卡片",
    "分级套餐卡片：152° 深海顶部渐隐染色突出推荐套餐",
  ],
  colors: [
    { name: "深渊主画布", hex: "#0B0E14", role: "background", usage: "工作台主体底色" },
    { name: "暗夜面板框", hex: "#141821", role: "surface", usage: "KPI 与套餐卡片底色" },
    { name: "深海蔚蓝", hex: "#0284C7", role: "primary-deep", usage: "渐变深端与聚焦光晕" },
    { name: "浅海晴蓝", hex: "#38BDF8", role: "primary", usage: "1px 渐变边框与重点交互" },
    { name: "浅海雾冰蓝", hex: "#E0F2FE", role: "highlight", usage: "渐变按钮亮端高光" },
    { name: "深海墨水字", hex: "#082F49", role: "ink", usage: "亮渐变按钮内高对比文字" },
  ],
  typography: [
    { role: "主标题 H1", font: "System Sans", size: "36px", weight: "700" },
    { role: "核心数值", font: "System Sans (tabular-nums)", size: "28px", weight: "700" },
    { role: "说明正文", font: "System Sans", size: "14px", weight: "400" },
  ],
  spacingAndRadii: [
    { token: "聚焦框圆角", value: "24px (rounded-3xl)", usage: "核心输入器容器" },
    { token: "标准卡片圆角", value: "14px (rounded-xl)", usage: "KPI 与套餐面板" },
    { token: "网格间距", value: "16px (gap-4)", usage: "卡片栅格呼吸留白" },
  ],
  effects: [
    {
      name: "1px 浅海渐变发光描边",
      css: "border: 1px solid rgba(125, 211, 252, 0.36); box-shadow: 0 18px 48px -18px rgba(2, 132, 199, 0.48);",
    },
    {
      name: "152° 深海顶部渐隐底纹",
      css: "background: linear-gradient(152deg, rgba(56, 189, 248, 0.22), #141821 60%);",
    },
  ],
  suggestions: [
    {
      priority: "high",
      title: "亮渐变按钮文字务必使用深海墨水色",
      detail: "避免在浅海-深海亮蓝渐变上使用纯白字，改用 #082F49 深海墨水色可将对比度提升至 AAA 级。",
    },
    {
      priority: "medium",
      title: "关键数字统一开启 tabular-nums",
      detail: "额度余额、延迟与吞吐数字开启等宽对齐，防止数据刷新时版面产生轻微跳动。",
    },
  ],
  htmlPreview: `<div class="min-h-screen bg-[#0B0E14] text-[#FAFAFA] p-6 md:p-10 font-sans">
  <div class="max-w-4xl mx-auto space-y-8">
    <header class="flex items-center justify-between pb-5 border-b border-white/10">
      <div class="flex items-center gap-3">
        <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-[#0284C7] via-[#38BDF8] to-[#E0F2FE] text-[#082F49] font-extrabold grid place-items-center text-sm">A</div>
        <span class="font-semibold tracking-tight text-base">Ocean Aurora Gateway</span>
      </div>
      <button class="px-4 py-1.5 rounded-full text-xs font-bold text-[#082F49] bg-gradient-to-r from-[#0284C7] via-[#7DD3FC] to-[#E0F2FE] shadow-[0_0_22px_rgba(56,189,248,0.4)]">
        Upgrade Pro
      </button>
    </header>

    <div class="rounded-3xl bg-[#141821] p-5 border border-sky-300/35 shadow-[0_18px_48px_-18px_rgba(2,132,199,0.5)] space-y-4">
      <div class="text-sm text-slate-400">输入提示词或粘贴画板截图，体验 1px 浅海→深海渐变光环焦点容器...</div>
      <div class="flex items-center justify-between pt-3 border-t border-white/10">
        <div class="flex gap-2">
          <span class="px-3 py-1 rounded-lg bg-slate-800/80 border border-white/10 text-xs text-sky-200">deepseek-flash</span>
          <span class="px-3 py-1 rounded-lg bg-slate-800/80 border border-white/10 text-xs text-slate-400">Latency · 42ms</span>
        </div>
        <button class="px-4 py-1.5 rounded-xl text-xs font-bold text-[#082F49] bg-gradient-to-r from-[#0284C7] via-[#7DD3FC] to-[#E0F2FE]">
          ✦ Run Request
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="rounded-xl bg-[#141821] border border-white/10 p-5">
        <div class="text-xs text-slate-400 mb-2">可用额度</div>
        <div class="text-2xl font-bold tabular-nums text-sky-300">$148.60</div>
        <div class="text-xs text-slate-500 mt-1 font-mono">sk-af-...89f2</div>
      </div>
      <div class="rounded-xl bg-gradient-to-br from-sky-400/20 via-[#141821] to-[#141821] border border-sky-300/40 p-5">
        <div class="text-xs text-sky-300 mb-2">推荐套餐 · Standard</div>
        <div class="text-2xl font-bold tabular-nums">$39.90 <span class="text-xs font-normal text-slate-400">/ mo</span></div>
        <div class="text-xs text-slate-400 mt-1">5x 并发高速通道</div>
      </div>
      <div class="rounded-xl bg-[#141821] border border-white/10 p-5">
        <div class="text-xs text-slate-400 mb-2">24h 吞吐量</div>
        <div class="text-2xl font-bold tabular-nums">4.82M</div>
        <div class="text-xs text-slate-500 mt-1 font-mono">99.98% uptime</div>
      </div>
    </div>
  </div>
</div>`,
  reactCode: `export default function OceanAuroraCard() {
  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#FAFAFA] p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="rounded-3xl bg-[#141821] p-5 border border-sky-300/35 shadow-[0_18px_48px_-18px_rgba(2,132,199,0.5)]">
          <p className="text-sm text-slate-400">输入提示词或调用参数...</p>
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
            <span className="px-3 py-1 rounded-lg bg-slate-800/80 text-xs text-sky-200">
              deepseek-flash
            </span>
            <button className="px-4 py-1.5 rounded-xl text-xs font-bold text-[#082F49] bg-gradient-to-r from-[#0284C7] via-[#7DD3FC] to-[#E0F2FE]">
              ✦ Run Request
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}`,
};
