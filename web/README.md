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
│   ├── components/ui/       # shadcn 组件（button/input/card/label/badge）
│   ├── lib/
│   │   ├── api.ts           # 统一请求封装：自动带 Bearer Token、错误信息提取
│   │   └── utils.ts         # cn() 类名合并
│   ├── pages/
│   │   ├── Login.tsx        # 暗黑玻璃拟态登录/注册页（接 /api/user/login、/register）
│   │   └── Dashboard.tsx    # 用户列表后台（接 /api/user/get_users）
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

> 后端目前**没有配置 CORS**，所以不要直接跨域调 8000 端口；开发时走 Vite 代理即可。
