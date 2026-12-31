# SaaS 支持代理 · 前端

React 19 + Vite + TypeScript + Tailwind CSS v4 + shadcn/ui + Motion（Framer Motion）。

## 快速开始

```bash
cd web
npm install
npm run dev        # http://localhost:5173
```

开发服务器会把 `/api` 开头的请求代理到 `http://127.0.0.1:8000`（见 `vite.config.ts`），
所以先启动后端（`uv run uvicorn src.main:app --reload`）再打开前端即可。

## 生产构建

```bash
npm run build      # 产物在 dist/，交给 nginx 托管即可
npm run preview    # 本地预览构建产物
```

## 目录结构

```
web/
├── components.json          # shadcn/ui 配置（以后可 npx shadcn@latest add xxx）
├── src/
│   ├── components/
│   │   ├── ui/              # shadcn 组件（button/input/card/label/badge）
│   │   ├── markdown-content.tsx    # 助手消息 Markdown 渲染（GFM、代码高亮、代码块复制）
│   │   ├── profile-dialog.tsx   # 当前用户信息查看/修改弹窗（接 /api/user/me）
│   │   └── theme-dialog.tsx     # 主题色设置弹窗（预设色板 + 自定义取色）
│   ├── lib/
│   │   ├── api.ts           # 统一请求封装：自动带 Bearer Token、错误信息提取、流式对话解析
│   │   ├── theme.ts         # 主题色预设、自定义颜色推导、CSS 变量应用与 localStorage 持久化
│   │   └── utils.ts         # cn() 类名合并
│   ├── pages/
│   │   ├── Login.tsx        # 暗黑玻璃拟态登录/注册页（接 /api/user/login、/register）
│   │   └── Dashboard.tsx    # 会话管理 + 历史消息加载 + 流式对话 + Markdown 渲染
│   ├── App.tsx              # 路由
│   └── main.tsx
└── vite.config.ts           # @ 别名 + /api 代理
```

## 已对接的后端接口

| 接口 | 说明 |
| --- | --- |
| `POST /api/user/login` | 登录（OAuth2 表单格式），成功存 `localStorage.saas_token` |
| `POST /api/user/register` | 注册后自动登录 |
| `GET /api/user/get_users` | 用户列表（带 Bearer Token） |
| `GET /api/user/me` | 查询当前登录用户信息（用户名、邮箱） |
| `PATCH /api/user/me` | 修改当前用户信息 `{ username?, email? }`，仅提交发生变化的字段 |
| `GET /api/chat-threads` | 当前用户的会话列表 |
| `POST /api/chat-threads` | 新建会话 |
| `PATCH /api/chat-threads/{id}` | 重命名会话 |
| `DELETE /api/chat-threads/{id}` | 删除会话（后端同时清理该会话的对话检查点） |
| `GET /api/chat-threads/{id}/messages` | 查询会话历史消息，按会话 id 按需加载并展示 |
| `POST /api/v1/chat` | 发送消息 `{ thread_id, message }`，**流式**返回助手回复增量：`message` 事件为文本片段，`done` 事件表示结束；兼容 SSE 与 JSONL 两种格式 |

> 后端目前**没有配置 CORS**，所以不要直接跨域调 8000 端口；开发时走 Vite 代理即可。
>
> 历史消息由后端持久化保存，前端切换到某个会话时通过 `GET /api/chat-threads/{id}/messages` 加载（每个会话只拉取一次，加载失败时可点击「重新加载」重试）。
> `localStorage` 现在只保存登录 Token（`saas_token`），不再缓存聊天消息；旧版本遗留的 `saas_chat_messages_v1` 会在页面加载时自动清理。
>
> 流式输出说明：后端使用 FastAPI 的 `ServerSentEvent` 生成器。若路由指定 `response_class=EventSourceResponse`
> 则返回标准 SSE（`text/event-stream`）；未指定时 FastAPI 默认返回 JSONL（`application/jsonl`，每行一个事件对象）。
> 前端 `streamChatMessage()` 两种格式都已兼容，并支持通过 `AbortController` 停止生成。
>
> Markdown 渲染说明：助手消息使用 `react-markdown` + `remark-gfm` + `remark-breaks` 渲染，支持标题、列表、表格、
> 任务列表、引用、链接、行内代码与代码块高亮（`rehype-highlight` + `highlight.js`），代码块带复制按钮；
> 流式输出过程中会实时解析 Markdown，并在文末显示闪烁光标。原始 HTML 默认转义不执行，避免 XSS。
>
> 主题色说明：侧栏底部「主题色」按钮可打开设置弹窗，支持 6 套预设主题色和自定义取色；主题通过 CSS 变量
> `--theme-from` / `--theme-to` 驱动全局品牌色（包括按钮、导航选中态、消息气泡、登录页与 Markdown 强调色），
> 选择后立即生效并保存到 `localStorage`（key: `saas_theme_v1`），刷新或重新登录后保持。
>
> 移动端适配：窄屏（< 768px）下会话侧栏收起为抽屉，点击主区域左上角菜单按钮打开，选择会话或新建会话后自动收起；
> 聊天区、输入框、顶部栏与弹窗使用响应式间距，消息气泡在手机上自动加宽；输入框和弹窗表单在移动端使用 16px 字号避免
> iOS 聚焦自动缩放，页面高度使用 `dvh` 适配移动端浏览器动态地址栏。