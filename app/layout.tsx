import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "AF·Figma — UI 视觉解析与实时渲染工作台",
  description:
    "粘贴画板截图或 Figma 链接，自动提取 Design Tokens、可用性审查报告并实时沙箱渲染 Tailwind / React UI。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="aurora-bg" aria-hidden="true">
          <div className="aurora-orb aurora-orb--1" />
          <div className="aurora-orb aurora-orb--2" />
          <div className="aurora-dots" />
          <div className="aurora-grain" />
        </div>
        {children}
      </body>
    </html>
  );
}
