# AF·Figma UI Studio（Cloudflare Workers 版）

> 粘贴画板截图（`Ctrl+V`）或输入 Figma 链接 → **DeepSeek 视觉大模型**双路并发解析 → 实时提取 Design Tokens、可用性审查报告并沙箱渲染 Tailwind / React TSX 组件。

已全面移除企业微信网关与 Vercel 依赖，采用 **Next.js Static Export (`out/`) + Cloudflare Workers (`worker/index.ts`)** 统一部署：无冷启动负担、支持最高 100MB 请求体、可直接绑定自定义域名（如 `ui.ccwu.cc`）。

## 核心能力

- **纯截图秒级解析（推荐）**：全局 `Ctrl+V` 粘贴、点击或拖拽上传 UI 截图，前端自动等比压缩至最长边 `<= 1600px`，完全绕过 Figma API 频控。
- **Figma 链接解析**：粘贴 `figma.com/design/...` 或 `figma.com/file/...` 链接，自动读取画板节点与变量 Tokens。
- **实时沙盒渲染 & 代码导出**：内置 `iframe` Tailwind 预览（Desktop / Tablet / Mobile 一键切换 + 新窗口打开），支持 HTML 与 React TSX 一键复制、Design Tokens 色板 HEX 与 `:root` CSS 变量导出。
- **DeepSeek 多模态深度适配**：自动兼容 `https://api.deepseek.com` 端点及模型别名（`DeepSeek-V4.1-Flash-1017 → deepseek-flash`），内置 `reasoning_effort: "low"` 与 429 自动重试/备用模型降级。

## 本地开发与自测

1. 复制环境变量模板为 `.dev.vars` 并填入密钥：

```bash
cp .env.example .dev.vars
```

2. 安装依赖并校验：

```bash
npm install
npm run typecheck      # TypeScript 类型检查
npm run test:parse     # Figma 链接解析 8 种形态测试
npm run build          # 导出静态前端至 out/
```

3. 启动本地 Cloudflare Worker（同时托管前端静态资源与 `/api/*`）：

```bash
npm run dev
# 访问 http://127.0.0.1:8787
```

## 部署到 Cloudflare Workers（含自定义域名）

### 方式 A：Cloudflare 控制台 Git 自动部署（推荐）

1. 登录 **Cloudflare Dashboard → Workers & Pages → Create（创建）→ Import a repository（导入 Git 仓库）**，选择 `Afcrafter/AFigma`。
2. 构建配置会自动读取 `wrangler.jsonc`：
   - **构建命令**：`npm run build`
   - **部署命令**：`npx wrangler deploy`
3. 部署前/后进入 Worker 的 **设置（Settings）→ 变量和机密（Variables and Secrets）** 添加：
   - Secret：`LLM_API_KEY`（你的 DeepSeek API Key）
   - Variable：`LLM_BASE_URL` = `https://api.deepseek.com/v1`
   - Variable：`LLM_MODEL` = `deepseek-flash`
   - 可选 Secret：`FIGMA_ACCESS_TOKEN`、`ACCESS_PIN`
4. 绑定自定义域名：进入 Worker **设置 → 域和路由（Domains & Routes）→ 添加 → 自定义域（Custom Domain）**，填入你的二级域名（如 `ui.ccwu.cc` 或 `figma.ccwu.cc`），Cloudflare 将自动签发 SSL 证书并配置 DNS。

### 方式 B：命令行直接部署

```bash
npx wrangler login
npx wrangler secret put LLM_API_KEY
npm run deploy
```

## 目录结构

```
app/                        # Next.js 15 静态前端（Obsidian-Aurora 工作台 UI）
  components/
    WorkbenchClient.tsx     # 双栏交互工作台 + Ctrl+V 截图 + iframe 实时渲染
    StatusModal.tsx         # Cloudflare Workers 环境与模型状态检查面板
worker/
  index.ts                  # Cloudflare Worker 主入口（/api/health、/api/analyze、静态资源代理）
lib/
  ai.ts                     # 纯 Web Fetch 多模态视觉解析引擎（429 重试 + 双路并发）
  env.ts                    # Cloudflare Env 解析与 DeepSeek 模型别名映射
  figma.ts                  # Figma URL 解析与 REST 客户端
  sample-analysis.ts        # 默认示例预设数据
wrangler.jsonc              # Cloudflare Workers + Static Assets 配置文件
```
