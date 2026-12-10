import type { WorkbenchAnalysis } from "../types/wechat";

export const SAMPLE_WORKBENCH_ANALYSIS: WorkbenchAnalysis = {
  title: "Obsidian Studio AI 算力控制台",
  componentType: "SaaS 控制台 / 定价与额度看板",
  aestheticStyle: "Obsidian Dark + Parametric Emerald Glow",
  summary:
    "采用低饱和深锌暗色分层（#0D0D0F 内嵌画布 + #18181B 卡片）与单主色翡翠绿参数化渐变，通过 1px 发光边框聚焦核心操作区，克制不杂乱。",
  usabilityScore: 9.2,
  interfaceLevels: [
    "顶部导航栏（56px）：品牌标识、模型切换胶囊与主转换按钮",
    "Hero 聚焦区：居中标题 + 1px 渐变光环 Prompt 输入框",
    "指标网格（3 列）：等宽 tabular-nums 额度与吞吐 KPI 卡片",
    "分级套餐卡片：152° 顶部渐隐染色突出推荐套餐",
  ],
  colors: [
    { name: "深邃主画布", hex: "#0D0D0F", role: "background", usage: "工作台主体背景" },
    { name: "卡片与外框", hex: "#18181B", role: "surface", usage: "KPI 与套餐卡片底色" },
    { name: "翡翠主锚点", hex: "#10B981", role: "primary", usage: "渐变终点与交互聚焦" },
    { name: "薄荷高光色", hex: "#D1FAE5", role: "highlight", usage: "渐变按钮亮端高光" },
    { name: "深森墨水字", hex: "#052E1E", role: "ink", usage: "亮渐变按钮内文字高对比" },
    { name: "主文本白", hex: "#FAFAFA", role: "foreground", usage: "标题与关键数值" },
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
      name: "1px 渐变发光描边",
      css: "border: 1px solid rgba(52, 211, 153, 0.35); box-shadow: 0 18px 48px -18px rgba(16, 185, 129, 0.45);",
    },
    {
      name: "152° 顶部渐隐底纹",
      css: "background: linear-gradient(152deg, rgba(16, 185, 129, 0.22), #18181B 60%);",
    },
  ],
  suggestions: [
    {
      priority: "high",
      title: "亮渐变按钮文字务必使用深色墨水",
      detail: "避免在薄荷-翡翠渐变上使用纯白字，改用 #052E1E 深森墨水色可将对比度提升至 AAA 级。",
    },
    {
      priority: "medium",
      title: "关键数字统一开启 tabular-nums",
      detail: "额度余额、延迟与价格数字开启等宽数字对齐，防止刷新时版面轻微跳动。",
    },
  ],
  htmlPreview: `<div class="min-h-screen bg-[#0D0D0F] text-[#FAFAFA] p-6 md:p-10 font-sans">
  <div class="max-w-4xl mx-auto space-y-8">
    <header class="flex items-center justify-between pb-5 border-b border-white/10">
      <div class="flex items-center gap-3">
        <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-200 text-[#052E1E] font-extrabold grid place-items-center text-sm">A</div>
        <span class="font-semibold tracking-tight text-base">Aurora Gateway</span>
      </div>
      <button class="px-4 py-1.5 rounded-full text-xs font-bold text-[#052E1E] bg-gradient-to-r from-[#10B981] via-[#34D399] to-[#D1FAE5] shadow-[0_0_20px_rgba(16,185,129,0.4)]">
        Upgrade Pro
      </button>
    </header>

    <div class="rounded-3xl bg-[#18181B] p-5 border border-emerald-400/35 shadow-[0_18px_48px_-18px_rgba(16,185,129,0.45)] space-y-4">
      <div class="text-sm text-zinc-400">输入提示词或调用参数，体验 1px 翡翠光环焦点容器...</div>
      <div class="flex items-center justify-between pt-3 border-t border-white/10">
        <div class="flex gap-2">
          <span class="px-3 py-1 rounded-lg bg-zinc-800 border border-white/10 text-xs text-zinc-200">deepseek-flash</span>
          <span class="px-3 py-1 rounded-lg bg-zinc-800 border border-white/10 text-xs text-zinc-400">Latency · 42ms</span>
        </div>
        <button class="px-4 py-1.5 rounded-xl text-xs font-bold text-[#052E1E] bg-gradient-to-r from-[#10B981] via-[#34D399] to-[#D1FAE5]">
          ✦ Run Request
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="rounded-xl bg-[#18181B] border border-white/10 p-5">
        <div class="text-xs text-zinc-400 mb-2">可用额度</div>
        <div class="text-2xl font-bold tabular-nums text-emerald-300">$148.60</div>
        <div class="text-xs text-zinc-500 mt-1 font-mono">sk-af-...89f2</div>
      </div>
      <div class="rounded-xl bg-gradient-to-br from-emerald-500/20 via-[#18181B] to-[#18181B] border border-emerald-400/40 p-5">
        <div class="text-xs text-emerald-300 mb-2">推荐套餐 · Standard</div>
        <div class="text-2xl font-bold tabular-nums">$39.90 <span class="text-xs font-normal text-zinc-400">/ mo</span></div>
        <div class="text-xs text-zinc-400 mt-1">5x 并发高速通道</div>
      </div>
      <div class="rounded-xl bg-[#18181B] border border-white/10 p-5">
        <div class="text-xs text-zinc-400 mb-2">24h 吞吐量</div>
        <div class="text-2xl font-bold tabular-nums">4.82M</div>
        <div class="text-xs text-zinc-500 mt-1 font-mono">99.98% uptime</div>
      </div>
    </div>
  </div>
</div>`,
  reactCode: `export default function AuroraGatewayCard() {
  return (
    <div className="min-h-screen bg-[#0D0D0F] text-[#FAFAFA] p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="rounded-3xl bg-[#18181B] p-5 border border-emerald-400/35 shadow-[0_18px_48px_-18px_rgba(16,185,129,0.45)]">
          <p className="text-sm text-zinc-400">输入提示词或调用参数...</p>
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
            <span className="px-3 py-1 rounded-lg bg-zinc-800 text-xs text-zinc-200">
              deepseek-flash
            </span>
            <button className="px-4 py-1.5 rounded-xl text-xs font-bold text-[#052E1E] bg-gradient-to-r from-[#10B981] via-[#34D399] to-[#D1FAE5]">
              ✦ Run Request
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}`,
};
