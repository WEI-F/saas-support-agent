# SaaS Support Agent

**基于 FastAPI + LangGraph + React 的全栈智能客服 Agent 应用**

支持用户认证、多会话管理、流式输出，以及基于 PostgreSQL 的对话记忆持久化。

![Python](https://img.shields.io/badge/Python-3.13+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.168-009688?logo=fastapi&logoColor=white)
![LangChain](https://img.shields.io/badge/LangChain-1.x-1C3C3C?logo=langchain&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-1.x-FF6F61)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

🔗 **在线体验**：<http://wyflytosky.dpdns.org/>

## 📖 项目简介

SaaS Support Agent 是一个前后端分离的全栈 AI 客服 / 支持助手项目：

- **后端**：FastAPI 提供 REST 与 SSE 流式接口；LangChain + LangGraph 编排 Agent，通过 `AsyncPostgresSaver` 将对话检查点持久化到 PostgreSQL，实现跨轮次的会话记忆。
- **前端**：React 19 + Vite + TypeScript + Tailwind CSS + shadcn/ui，提供暗黑玻璃拟态风格的登录 / 注册页，以及支持会话管理、历史消息加载和流式输出的对话界面。

## ✨ 功能特性

- **用户体系**：注册、OAuth2 表单登录、JWT Bearer 鉴权，密码使用 Argon2 哈希存储；支持查询和修改当前用户资料。
- **会话管理**：会话列表、新建、重命名、删除，按会话加载历史消息；数据按用户隔离，删除会话时同步清理对应的 LangGraph checkpoint。
- **流式对话**：`POST /api/v1/chat` 通过 SSE 逐段返回回复，前端实时渲染，并支持中途停止生成（`AbortController`）。
- **持久化记忆**：同一会话（`thread_id`）自动携带上下文，刷新页面或重新进入会话仍可继续对话。
- **OpenAI 兼容模型**：通过 `LLM_BASE_URL` / `LLM_MODEL` / `LLM_API_KEY` 可接入任意 OpenAI 兼容协议的大模型服务，默认开启流式输出。
- **工程化基础**：pydantic-settings 配置管理、统一响应信封、全局异常处理、structlog 结构化日志、Alembic 数据库迁移、uv 依赖管理、Docker / Docker Compose 支持。
- **现代前端体验**：登录 / 注册、会话侧栏、历史消息加载、流式回复、用户资料弹窗、响应式布局。

## 🧱 技术栈

| 层级 | 技术 |
| --- | --- |
| 后端框架 | Python 3.13 · FastAPI 0.168 · Uvicorn |
| Agent / LLM | LangChain 1.x · LangGraph 1.x · langchain-openai · langgraph-checkpoint-postgres |
| 数据库 | PostgreSQL 16 · SQLAlchemy 2（async）· asyncpg · psycopg 3 · Alembic |
| 认证与配置 | PyJWT · pwdlib（Argon2）· pydantic-settings · structlog |
| 前端 | React 19 · TypeScript 5.8 · Vite 6 · React Router 7 |
| UI | Tailwind CSS v4 · shadcn/ui（Radix）· Motion · lucide-react |
| 工具与部署 | uv · Docker · Docker Compose |

## 📂 项目结构

```text
saas-support-agent/
├── src/
│   ├── main.py                # FastAPI 入口、lifespan、全局异常处理
│   ├── agents/                # LangChain/LangGraph Agent、模型客户端、checkpointer
│   ├── modules/
│   │   ├── user/              # 用户模块（注册/登录/资料）
│   │   ├── chat_threads/      # 会话与历史消息模块
│   │   └── chat/              # 流式对话模块
│   ├── config/                # pydantic-settings 配置（.env 读取）
│   ├── core/                  # 安全（JWT/密码哈希）、依赖注入、日志、异常
│   ├── db/                    # SQLAlchemy 异步引擎、会话、Base
│   ├── common/                # 通用 Schema（统一响应结构）
│   └── test/                  # 示例接口
├── alembic/                   # 数据库迁移脚本
├── web/                       # React 前端（详见 web/README.md）
├── docker-compose.yaml        # PostgreSQL 16 + 后端应用
├── Dockerfile                 # 后端镜像（uv 安装依赖）
├── pyproject.toml / uv.lock   # 后端依赖与锁文件
├── alembic.ini
└── .env.example               # 环境变量模板
```

## 🚀 快速开始

### 1. 环境要求

- Python ≥ 3.13
- [uv](https://docs.astral.sh/uv/)（Python 包管理器）
- Node.js ≥ 18（推荐 20 / 22 LTS）与 npm
- PostgreSQL 16（本机安装或用 Docker 启动）
- Docker & Docker Compose（可选）

### 2. 克隆项目并安装后端依赖

```bash
git clone https://github.com/WEI-F/saas-support-agent.git
cd saas-support-agent
uv sync
```

> 国内网络下载依赖较慢时，可先设置 PyPI 镜像：
> `export UV_DEFAULT_INDEX=https://pypi.tuna.tsinghua.edu.cn/simple`

### 3. 配置环境变量

```bash
cp .env.example .env
```

按需填写 `.env`：

| 变量 | 说明 | 示例 |
| --- | --- | --- |
| `APP_NAME` | 应用名称（Swagger 文档标题） | `SaaS Support Agent` |
| `APP_DEBUG` | 是否开启调试模式 | `true` |
| `APP_HOST` / `APP_PORT` | 后端监听地址与端口 | `0.0.0.0` / `8000` |
| `LOGGING_LEVEL` | 日志级别 | `INFO` |
| `DB_HOST` / `DB_PORT` | PostgreSQL 地址与端口（Docker Compose 内填 `db`） | `localhost` / `5432` |
| `DB_NAME` / `DB_USER` / `DB_PASSWORD` | 数据库名、用户名、密码 | `saas_support` / `postgres` / `your_password` |
| `DB_POOL_SIZE` / `DB_MAX_OVERFLOW` | 连接池大小 / 溢出数 | `10` / `20` |
| `DB_ECHO` | 是否打印 SQL | `false` |
| `SECRET_KEY` | JWT 签名密钥（建议 `openssl rand -hex 32` 生成） | `请替换为随机长字符串` |
| `ALGORITHM` | JWT 签名算法 | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Access Token 有效期（分钟） | `60` |
| `LLM_API_KEY` | 大模型 API Key | `sk-...` |
| `LLM_BASE_URL` | OpenAI 兼容接口地址 | `https://api.openai.com/v1` |
| `LLM_MODEL` | 模型名称 | `gpt-4o-mini`（或任意兼容模型） |
| `LLM_TEMPERATURE` | 采样温度（0–2） | `0.7` |
| `LLM_MAX_TOKENS` | 最大输出 token（留空表示不限制） | `2048` |
| `LLM_TIMEOUT` | LLM 请求超时（秒） | `60` |
| `LLM_MAX_RETRIES` | 失败重试次数 | `2` |
| `LLM_STREAM` | 是否开启流式输出 | `true` |

> `.env` 已被 `.gitignore` 忽略，请勿把真实密钥提交到仓库。

### 4. 启动 PostgreSQL 并初始化数据库

```bash
# 仅启动 PostgreSQL 16 容器（读取 .env 中的 DB_* 变量）
docker compose up -d db

# 应用数据库迁移（创建 users、chat_threads 等表）
uv run alembic upgrade head
```

如果使用已有的本机 PostgreSQL，跳过第一条命令，创建好数据库后直接执行 `uv run alembic upgrade head` 即可。LangGraph 的 checkpoint 表会在应用启动时由 `checkpointer.setup()` 自动创建。

### 5. 启动后端

```bash
uv run fastapi dev
# 或：uv run uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
```

- API 文档：<http://localhost:8000/docs>
- 健康检查：<http://localhost:8000/health>

### 6. 启动前端

```bash
cd web
npm install
npm run dev
```

打开 <http://localhost:5173>。Vite 会把 `/api` 开头的请求代理到 `http://127.0.0.1:8000`（见 `web/vite.config.ts`），因此先启动后端即可。需要局域网内其他设备访问时，可使用 `npm run dev -- --host 0.0.0.0`。

> npm 下载较慢时可切换镜像：`npm config set registry https://registry.npmmirror.com`

## 📡 API 一览

Base URL：`http://localhost:8000`。业务接口通过请求头 `Authorization: Bearer <token>` 鉴权；除登录接口返回裸对象外，其余接口统一返回 `{ "code": 200, "message": "...", "data": ... }` 信封结构。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/api/user/register` | 注册（JSON：`username` / `password` / `email`） |
| `POST` | `/api/user/login` | 登录（OAuth2 表单：`username` / `password`），返回 `access_token` |
| `GET` | `/api/user/me` | 查询当前用户信息 |
| `PATCH` | `/api/user/me` | 修改当前用户信息（`username` / `email`） |
| `GET` | `/api/user/get_users` | 用户列表（`skip` / `limit` 分页） |
| `POST` | `/api/chat-threads` | 新建会话 |
| `GET` | `/api/chat-threads` | 当前用户的会话列表 |
| `PATCH` | `/api/chat-threads/{id}` | 重命名会话 |
| `DELETE` | `/api/chat-threads/{id}` | 删除会话（同时清理该会话的 checkpoint） |
| `GET` | `/api/chat-threads/{id}/messages` | 查询会话历史消息 |
| `POST` | `/api/v1/chat` | 流式对话，Body：`{ "thread_id": "...", "message": "..." }`；SSE `message` 事件为增量文本，`done` 表示结束 |
| `GET` | `/health` | 健康检查 |

## 🗄️ 数据库迁移

```bash
# 修改模型后生成新的迁移脚本
uv run alembic revision --autogenerate -m "describe your change"

# 应用迁移
uv run alembic upgrade head
```

Alembic 直接复用 `.env` 中的 `DB_*` 配置（见 `alembic/env.py`），无需修改 `alembic.ini` 里的 `sqlalchemy.url`。

## 🐳 Docker 部署

仓库提供了 `Dockerfile`（后端镜像，已内置清华源加速）和 `docker-compose.yaml`（PostgreSQL 16 + 后端应用）：

```bash
# 1. 使用 compose 时，.env 中的 DB_HOST 需改为 db（容器内通过服务名访问数据库）
# 2. 启动数据库并完成迁移（宿主机需已安装 uv，且能连到数据库）
docker compose up -d db
uv run alembic upgrade head

# 3. 构建并启动后端（映射 8000 端口）
docker compose up -d --build
```

前端生产构建：

```bash
cd web
npm run build        # 产物在 web/dist
```

将 `web/dist` 交给 Nginx 等静态服务器托管，并把 `/api` 反向代理到 `127.0.0.1:8000`。后端未配置 CORS，生产环境推荐通过 Nginx 统一入口做到前后端同源；本地服务器没有公网 IP 时，可以用 Cloudflare Tunnel 将 Nginx 端口映射到自定义域名对外访问。

> 注意：当前 `Dockerfile` 只复制了 `src/`，若要在容器内执行 Alembic 迁移，需要自行将 `alembic/` 与 `alembic.ini` 一并打入镜像。

## ❓ 常见问题

- **前端请求接口 404 / 跨域**：开发环境请通过 Vite 代理（`/api`）访问，不要直接请求 `8000` 端口；生产环境用 Nginx 同源反代。
- **数据库连接失败**：检查 `.env` 中的 `DB_*` 配置、PostgreSQL 是否已启动，以及是否执行过 `uv run alembic upgrade head`。
- **流式回复不显示**：确认 `LLM_STREAM=true`，且所选模型服务支持流式输出。
- **依赖下载慢**：uv 设置 `UV_DEFAULT_INDEX=https://pypi.tuna.tsinghua.edu.cn/simple`；npm 设置 `registry=https://registry.npmmirror.com`。

## 🗺️ Roadmap

- [ ] 为 Agent 接入工具调用与客服知识库（RAG）
- [ ] 会话标题自动生成
- [ ] 补充单元测试与 CI 流水线
- [ ] 更多模型适配与参数面板

## 📄 许可证

本项目基于 [MIT License](LICENSE) 开源。
