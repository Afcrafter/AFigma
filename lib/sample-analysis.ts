import type { WorkbenchAnalysis } from "../types/studio";

export const SAMPLE_WORKBENCH_ANALYSIS: WorkbenchAnalysis = {
  title: "Obsidian Ocean · 默认沙箱",
  componentType: "浅海-深海 UI 规范工作台",
  aestheticStyle: "Obsidian Dark + Ocean Glow",
  summary: "暗夜锌底色（#0B0E14 / #141821）配浅海至深海蓝 1px 渐变描边与玻璃层次。",
  usabilityScore: 9.2,
  interfaceLevels: [
    "顶部导航：玻璃徽标与 Workers 状态胶囊",
    "沙箱主画布：渐变聚焦输入器 + 响应式视口",
    "组件区：Token 色板与高对比 CTA 按钮规范",
  ],
  colors: [
    { name: "深渊主画布", hex: "#0B0E14", role: "background", usage: "工作台底色" },
    { name: "暗夜面板框", hex: "#141821", role: "surface", usage: "卡片底色" },
    { name: "深海蔚蓝", hex: "#0284C7", role: "primary-deep", usage: "渐变深端" },
    { name: "浅海晴蓝", hex: "#38BDF8", role: "primary", usage: "聚焦边框" },
    { name: "浅海雾冰蓝", hex: "#E0F2FE", role: "highlight", usage: "按钮亮端" },
    { name: "深海墨水字", hex: "#082F49", role: "ink", usage: "亮按钮文字" },
  ],
  typography: [
    { role: "主标题 H1", font: "System Sans", size: "24px", weight: "700" },
    { role: "正文 Body", font: "System Sans", size: "13px", weight: "400" },
  ],
  spacingAndRadii: [
    { token: "面板圆角", value: "20px (rounded-[20px])", usage: "左右对齐主容器" },
    { token: "卡片圆角", value: "12px (rounded-xl)", usage: "内嵌功能卡片" },
  ],
  effects: [
    {
      name: "1px 浅海渐变发光描边",
      css: "border: 1px solid rgba(125, 211, 252, 0.36); box-shadow: 0 18px 48px -18px rgba(2, 132, 199, 0.48);",
    },
  ],
  suggestions: [
    {
      priority: "high",
      title: "亮渐变按钮配深海墨水文字",
      detail: "浅海-深海亮蓝按钮统一用 #082F49 深海墨水字保证高对比度。",
    },
    {
      priority: "medium",
      title: "主容器统一 20px 圆角与等高对齐",
      detail: "左右栏保持统一描边语言与底部齐平，减少视觉割裂感。",
    },
  ],
  htmlPreview: `<div class="min-h-screen bg-[#0B0E14] text-[#FAFAFA] p-6 md:p-10 font-sans">
  <div class="max-w-3xl mx-auto space-y-6">
    <header class="flex items-center justify-between pb-4 border-b border-white/10">
      <div class="flex items-center gap-3">
        <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-[#0284C7] via-[#38BDF8] to-[#E0F2FE] text-[#082F49] font-extrabold grid place-items-center text-sm">AF</div>
        <span class="font-semibold tracking-tight text-base">Ocean Aurora Sandbox</span>
      </div>
      <span class="px-3 py-1 rounded-full text-xs font-medium text-sky-200 bg-sky-500/15 border border-sky-300/30">
        等待粘贴 UI 截图解析
      </span>
    </header>

    <div class="rounded-2xl bg-[#141821] p-5 border border-sky-300/35 shadow-[0_18px_48px_-18px_rgba(2,132,199,0.45)] space-y-4">
      <div class="text-sm text-slate-300">在左侧按 <span class="text-sky-300 font-semibold">Ctrl+V</span> 粘贴设计图或填入 Figma 链接，右侧将实时替换为对应界面的高保真渲染代码。</div>
      <div class="flex items-center justify-between pt-3 border-t border-white/10">
        <div class="flex gap-2">
          <span class="px-2.5 py-1 rounded-lg bg-slate-800/80 border border-white/10 text-xs text-sky-200">HTML + Tailwind</span>
          <span class="px-2.5 py-1 rounded-lg bg-slate-800/80 border border-white/10 text-xs text-slate-300">React TSX</span>
        </div>
        <div class="px-3.5 py-1.5 rounded-xl text-xs font-bold text-[#082F49] bg-gradient-to-r from-[#0284C7] via-[#7DD3FC] to-[#E0F2FE]">
          Ocean Glow Tokens
        </div>
      </div>
    </div>
  </div>
</div>`,
  reactCode: `export default function OceanAuroraSandbox() {
  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#FAFAFA] p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl bg-[#141821] p-5 border border-sky-300/35 shadow-[0_18px_48px_-18px_rgba(2,132,199,0.45)]">
          <p className="text-sm text-slate-300">粘贴 UI 截图后将在此生成高保真 React 组件代码。</p>
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800/80 text-xs text-sky-200">
              Ocean Glow Tokens
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}`,
};
