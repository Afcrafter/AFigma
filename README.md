# AF·Figma UI Studio

> 粘贴 UI 截图（`Ctrl+V`）或 Figma 链接 → **DeepSeek 多模态视觉大模型**双路并发解析 → 实时提取 **Design Tokens**、可用性审查报告，并在隔离沙盒中渲染预览与生成 **HTML + Tailwind / React TSX** 代码。

基于 **Next.js Static Export (`out/`) + Cloudflare Workers (`worker/index.ts`)** 构建，零 Node / Vercel 重依赖，边缘冷启动极快，原生支持高达 100MB 请求体与自定义域名绑定（线上实例：[blast.ccwu.cc](https://blast.ccwu.cc/)）。

---

## 核心特性

- **截图秒级直连（推荐）**：全局 `Ctrl+V` 粘贴、点击或拖拽上传截图，浏览器端 `<canvas>` 自动等比缩放至最长边 `<= 1600px`，完全绕过 Figma API 频控限制。
- **Figma 画板解析**：粘贴 `figma.com/design/...` 或 `figma.com/file/...` 链接，自动读取画板节点元数据、样式变量与高清切图（可选配置 `FIGMA_ACCESS_TOKEN`）。
- **双路并发引擎与实时渲染**：
  - 左侧：结构层级诊断、可用性评分、体验优化建议、`Design Tokens` 色板 HEX 一键复制及 `:root` CSS 变量导出。
  - 右侧：`iframe` Tailwind 沙盒实时渲染（支持桌面 / 平板 / 手机视口切换与新窗口预览），自动输出完整 `HTML + Tailwind` 与 `React + TS` 组件代码。
- **DeepSeek 视觉模型兼容**：自动归一化 `https://api.deepseek.com` → `https://api.deepseek.com/v1`，自动将别名 `DeepSeek-V4.1-Flash-1017` 映射为 `deepseek-flash`，默认启用 `reasoning_effort: "low"` 与 429 自动重试 / 备用模型切换。
- **Obsidian Ocean-Glow 界面**：采用深暗夜锌色分层、`1px` 浅海雾蓝→深海蔚蓝（`#E0F2FE → #7DD3FC → #0284C7`）OKLCH 参数化单色渐变，高对比深海墨水文字（`#082F49`）确保视觉清晰克制。

---

## 架构概览

```text
浏览器工作台 (Next.js Static Export -> ./out)
   │
   ├── GET  /                  → Cloudflare Workers Static Assets (env.ASSETS)
   ├── GET  /api/health        → 返回脱敏运行时配置、主模型映射与健康状态
   └── POST /api/analyze       → 双路并发调用 DeepSeek / OpenRouter 视觉接口
                                  ├─ 路 1 (jsonMode): 提取设计规范与 Design Tokens
                                  └─ 路 2 (code): 生成完整 HTML + 自动派生 React TSX
```

---

## 本地开发与校验

### 1. 配置本地环境变量

复制模板为 `.dev.vars`（已被 `.gitignore` 忽略，不会误提交密钥）：

```bash
cp .env.example .dev.vars
```

按需填入 `LLM_API_KEY`（DeepSeek API Key）、`LLM_BASE_URL=https://api.deepseek.com/v1`、`LLM_MODEL=deepseek-flash`。

### 2. 安装依赖与运行校验

```bash
npm install
npm run typecheck      # TypeScript 严格类型检查
npm run test:parse     # Figma 链接解析 8 组单测
npm run build          # 导出静态前端产物至 ./out
```

### 3. 启动本地 Cloudflare Worker

```bash
npm run dev
# 构建 ./out 并启动 wrangler dev（默认 http://127.0.0.1:8787）
```

---

## 部署到 Cloudflare Workers（Git 自动部署 + 自定义域名）

### 1. 连接 Git 仓库

1. 登录 **Cloudflare Dashboard → Workers & Pages → 创建 → 导入 Git 仓库**，选择本仓库 `main` 分支。
2. Cloudflare 会自动识别 `wrangler.jsonc`：
   - **构建命令**：`npm run build`
   - **部署命令**：`npx wrangler deploy`

### 2. 配置运行时变量与机密

> ⚠️ **注意区分位置**：请务必添加在 Worker 的 **「设置 → 运行时变量和密钥（Variables and Secrets）」**，而**不是**「构建配置 → 构建变量（Build variables）」，否则线上接口会提示 `LLM_API_KEY` 缺失。

| 变量名 | 类型 | 示例值 / 说明 |
|---|---|---|
| `LLM_API_KEY` | **密钥 (Secret)** | 你的 DeepSeek API Key（`sk-...`） |
| `LLM_BASE_URL` | 文本 / 密钥 | `https://api.deepseek.com/v1` |
| `LLM_MODEL` | 文本 / 密钥 | `deepseek-flash`（或 `deepseek-v4-pro`） |
| `ACCESS_PIN` | **密钥 (Secret, 可选)** | 个人访问口令，开启后前端自动要求输入口令才可调用分析 |
| `FIGMA_ACCESS_TOKEN` | **密钥 (Secret, 可选)** | Figma 个人访问令牌（仅用截图粘贴模式可不填） |

修改后点击 **保存并部署（Save and deploy）** 生效。

### 3. 绑定自定义域名

进入 Worker → **设置 → 域和路由（Domains & Routes）→ 添加 → 自定义域（Custom Domain）**，填入子域名（如 `blast.ccwu.cc`），Cloudflare 会自动完成 DNS 解析与 SSL 证书签发。

---

## 常用命令行部署（可选）

```bash
npx wrangler login
npx wrangler secret put LLM_API_KEY
npm run deploy
```

---

## 目录结构

```text
app/
  globals.css                # Obsidian Ocean-Glow 浅海-深海渐变设计系统与布局样式
  layout.tsx                 # 全局极光背景层与页面元数据
  page.tsx                   # 静态入口页
  components/
    WorkbenchClient.tsx      # 双栏交互工作台、Ctrl+V 压缩上传、iframe 实时沙盒
    StatusModal.tsx          # 运行时配置与 /api/health 状态检查弹窗
worker/
  index.ts                   # Cloudflare Worker 入口（/api/health、/api/analyze、静态资源代理）
lib/
  ai.ts                      # 纯 Fetch 多模态视觉解析引擎（429 重试 + 备用降级 + 双路并发）
  env.ts                     # 运行时变量读取与 DeepSeek 模型别名自动映射
  figma.ts                   # Figma URL 解析与 REST API 客户端
  sample-analysis.ts         # 工作台初始示例预览数据
types/
  studio.ts                  # 前后端共享 TypeScript 类型定义
scripts/
  parse-figma.test.ts        # Figma URL 解析单元测试
wrangler.jsonc               # Cloudflare Workers + Static Assets 配置文件
```
