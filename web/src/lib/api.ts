// 统一 API 请求封装：自动附带 Token、统一解析错误信息
// 后端有两类响应，apiFetch 会统一处理：
//   1. 信封 { code, message, data }（src/common/schemas/response.py）→ 自动拆出 data
//   2. 裸对象/裸数组（如 login）→ 原样返回
// 调用方拿到的永远是"真正的数据"，不用关心信封。

export const TOKEN_KEY = "saas_token"

export interface APIResponse<T> {
  code: number
  message: string
  data: T | null
}

export interface UserRead {
  id: string
  username: string
  email: string
}

export interface ChatRead {
  id: string
  title: string
  created_at: string
  updated_at: string
}

export interface LoginResponse {
  access_token: string
  token_type: string
}

/** 带 HTTP 状态码的请求错误：401 时前端可据此自动登出 */
export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

/** 从任意后端响应里提取人类可读的错误信息（兼容 422 校验错误数组） */
export function errorMessage(data: unknown): string {
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>
    if (typeof obj.detail === "string") return obj.detail
    if (Array.isArray(obj.detail) && obj.detail.length > 0) {
      const first = obj.detail[0] as { msg?: string } | undefined
      return first?.msg ?? "请求参数错误"
    }
    if (typeof obj.message === "string") return obj.message
  }
  return "请求失败，请稍后重试"
}

/** 判断响应是否是统一信封 { code, message, data } */
function isEnvelope(data: unknown): data is APIResponse<unknown> {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const obj = data as Record<string, unknown>
    return "code" in obj && "message" in obj && "data" in obj
  }
  return false
}

/**
 * 通用请求：自动带上 Bearer Token（登录/注册不用，传 token=false）
 * 信封响应自动拆出 data；业务失败（信封 code≠200）或 HTTP 非 2xx 抛 ApiError
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  { token = true }: { token?: boolean } = {},
): Promise<T> {
  const headers = new Headers(init.headers)
  const saved = localStorage.getItem(TOKEN_KEY)
  if (token && saved) headers.set("Authorization", `Bearer ${saved}`)

  const res = await fetch(path, { ...init, headers })
  const data: unknown = await res.json().catch(() => null)

  if (!res.ok) throw new ApiError(errorMessage(data), res.status)

  if (isEnvelope(data)) {
    if (data.code !== 200) throw new ApiError(data.message, data.code)
    return data.data as T
  }
  return data as T
}

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export function hasToken() {
  return Boolean(localStorage.getItem(TOKEN_KEY))
}

/* ================= 业务接口 ================= */

/** 登录：OAuth2 表单格式（目前后端返回裸对象，apiFetch 原样返回） */
export function login(username: string, password: string) {
  return apiFetch<LoginResponse>(
    "/api/user/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username, password }),
    },
    { token: false },
  )
}

/** 注册（响应是信封，apiFetch 已自动拆出 data） */
export function register(username: string, password: string, email: string) {
  return apiFetch<UserRead>(
    "/api/user/register",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, email }),
    },
    { token: false },
  )
}

/** 获取当前用户的会话列表（响应是裸数组 list[ChatRead]，不是信封） */
export function getChatThreads() {
  return apiFetch<ChatRead[]>("/api/chat-threads")
}

/** 新建会话，返回新会话对象 */
export function createChatThread(title: string) {
  return apiFetch<ChatRead>("/api/chat-threads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  })
}

/**
 * 重命名会话。
 * 注意：后端 DELETE 已改成路径参数，但 PATCH 目前仍是 query 风格
 * （api.py: `@API_ROUTER.patch("")` + `chat_thread_id: UUID` 裸参数 → PATCH /api/chat-threads?chat_thread_id=…）。
 * 若后端 PATCH 也改成 PATCH /api/chat-threads/{id}，只需把下一行 URL 改成
 * `/api/chat-threads/${encodeURIComponent(id)}`。
 */
export function renameChatThread(id: string, title: string) {
  return apiFetch<ChatRead>(
    `/api/chat-threads/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    },
  )
}

/**
 * 删除会话。
 * 后端已改为 REST 路径参数：DELETE /api/chat-threads/{id}。
 * 返回被删除的会话对象（信封已由 apiFetch 拆出）。
 */
export function deleteChatThread(id: string) {
  return apiFetch<ChatRead>(`/api/chat-threads/${encodeURIComponent(id)}`, {
    method: "DELETE",
  })
}
