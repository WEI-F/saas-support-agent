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

export interface ChatHistoryMessage {
  role: "user" | "assistant"
  content: string
}

export interface ChatHistoryResponse {
  thread_id: string
  messages: ChatHistoryMessage[]
}

export interface UserUpdate {
  username?: string
  email?: string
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

/** 获取当前登录用户信息：GET /api/user/me（信封） */
export function getMe() {
  return apiFetch<UserRead>("/api/user/me")
}

/**
 * 修改当前登录用户信息：PATCH /api/user/me（信封）
 * 只传需要修改的字段（username / email），返回更新后的用户信息。
 */
export function updateMe(data: UserUpdate) {
  return apiFetch<UserRead>("/api/user/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
}

/** 获取当前用户的会话列表（信封响应，apiFetch 已自动拆出 data） */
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
 * 重命名会话：PATCH /api/chat-threads/{id}（REST 路径参数）。
 * 返回更新后的会话对象（信封已由 apiFetch 拆出）。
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

/**
 * 获取某个会话的历史消息：GET /api/chat-threads/{id}/messages
 * 返回 { thread_id, messages: [{ role: "user" | "assistant", content }] }（信封已拆出）。
 */
export function getChatHistory(threadId: string) {
  return apiFetch<ChatHistoryResponse>(
    `/api/chat-threads/${encodeURIComponent(threadId)}/messages`,
  )
}

export interface ChatStreamOptions {
  /** 每收到一段增量文本时回调 */
  onDelta?: (delta: string) => void
  /** 传入 AbortController.signal 可在生成中途停止 */
  signal?: AbortSignal
}

/**
 * 把 SSE 的 data 字段还原成文本。
 * 后端通过 ServerSentEvent(data=chunk) 发送时，字符串会被 JSON 序列化（带引号，如 `"你好"`），
 * 这里做 JSON.parse；若后端改用 raw_data 或纯文本则原样返回。
 */
function decodeSseData(raw: string): string {
  if (raw === "") return ""
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed === "string") return parsed
  } catch {
    return raw
  }
  return raw
}

/** 分发单个 SSE 事件：message 为正文增量，done 表示生成结束 */
function handleSseEvent(event: string, rawData: string, onDelta?: (delta: string) => void) {
  if (event === "done") return
  if (event !== "" && event !== "message") return
  const delta = decodeSseData(rawData)
  if (delta) onDelta?.(delta)
}

async function readSseStream(
  body: ReadableStream<Uint8Array>,
  onDelta?: (delta: string) => void,
): Promise<void> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  let eventName = ""
  let dataLines: string[] = []

  const dispatch = () => {
    if (dataLines.length > 0) {
      handleSseEvent(eventName, dataLines.join("\n"), onDelta)
    }
    eventName = ""
    dataLines = []
  }

  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let newlineIndex = buffer.indexOf("\n")
      while (newlineIndex >= 0) {
        const line = buffer.slice(0, newlineIndex).replace(/\r$/, "")
        buffer = buffer.slice(newlineIndex + 1)
        if (line === "") {
          // 空行代表一个事件结束
          dispatch()
        } else if (!line.startsWith(":")) {
          // 注释行（心跳）直接忽略
          const colon = line.indexOf(":")
          const field = colon === -1 ? line : line.slice(0, colon)
          let fieldValue = colon === -1 ? "" : line.slice(colon + 1)
          if (fieldValue.startsWith(" ")) fieldValue = fieldValue.slice(1)
          if (field === "event") eventName = fieldValue
          else if (field === "data") dataLines.push(fieldValue)
        }
        newlineIndex = buffer.indexOf("\n")
      }
    }
    // 处理流结束时残留的最后一行（正常情况下后端会以空行结尾）
    buffer += decoder.decode()
    const tail = buffer.replace(/\r$/, "")
    if (tail.startsWith("data:")) {
      dataLines.push(tail.slice(5).replace(/^ /, ""))
    }
    dispatch()
  } finally {
    reader.releaseLock()
  }
}

/** 解析一行 JSONL：当前 FastAPI 生成器默认返回 application/jsonl，每行是一个 ServerSentEvent 对象 */
function handleJsonlLine(line: string, onDelta?: (delta: string) => void) {
  const trimmed = line.trim()
  if (!trimmed) return
  let item: unknown
  try {
    item = JSON.parse(trimmed)
  } catch {
    return
  }
  // 兼容直接按行输出的 JSON 字符串
  if (typeof item === "string") {
    if (item) onDelta?.(item)
    return
  }
  if (!item || typeof item !== "object") return
  const record = item as Record<string, unknown>
  const event = typeof record.event === "string" ? record.event : "message"
  if (event === "done") return
  if (event !== "message" && event !== "") return
  const data = record.data
  if (typeof data === "string") {
    if (data) onDelta?.(data)
  } else if (data !== null && data !== undefined) {
    onDelta?.(typeof data === "object" ? JSON.stringify(data) : String(data))
  }
}

async function readJsonlStream(
  body: ReadableStream<Uint8Array>,
  onDelta?: (delta: string) => void,
): Promise<void> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""

  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let newlineIndex = buffer.indexOf("\n")
      while (newlineIndex >= 0) {
        handleJsonlLine(buffer.slice(0, newlineIndex), onDelta)
        buffer = buffer.slice(newlineIndex + 1)
        newlineIndex = buffer.indexOf("\n")
      }
    }
    buffer += decoder.decode()
    if (buffer.trim()) handleJsonlLine(buffer, onDelta)
  } finally {
    reader.releaseLock()
  }
}

/**
 * 流式发送一条对话消息：POST /api/v1/chat
 * 请求体：{ thread_id, message }
 *
 * 后端有两种流式输出格式，这里都兼容：
 * 1. `text/event-stream`（标准 SSE，FastAPI 指定 response_class=EventSourceResponse 时）：
 *    事件 message 的 data 是 JSON 序列化的文本增量，done 表示结束。
 * 2. `application/jsonl`（FastAPI 生成器端点的默认行为）：
 *    每行一个 JSON 对象 { data, event, ... }，event=message 为文本增量，event=done 结束。
 * 另外兼容旧版非流式整包 JSON 响应（application/json 字符串）。
 *
 * 用户主动停止时 fetch/reader 会抛出 AbortError，调用方通过 signal.aborted 判断即可。
 */
export async function streamChatMessage(
  threadId: string,
  message: string,
  { onDelta, signal }: ChatStreamOptions = {},
): Promise<void> {
  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "text/event-stream, application/jsonl, application/json",
  })
  const saved = localStorage.getItem(TOKEN_KEY)
  if (saved) headers.set("Authorization", `Bearer ${saved}`)

  let res: Response
  try {
    res = await fetch("/api/v1/chat", {
      method: "POST",
      headers,
      body: JSON.stringify({ thread_id: threadId, message }),
      signal,
    })
  } catch (err) {
    if ((err instanceof DOMException && err.name === "AbortError") || signal?.aborted) {
      throw err
    }
    throw new ApiError("无法连接服务器，请确认后端已启动", 0)
  }

  if (!res.ok) {
    const data: unknown = await res.json().catch(() => null)
    throw new ApiError(errorMessage(data), res.status)
  }

  const contentType = (res.headers.get("content-type") ?? "").toLowerCase()

  // 兼容旧版：非流式整包 JSON（返回一个字符串）
  if (contentType.includes("application/json") && !contentType.includes("jsonl")) {
    const data: unknown = await res.json().catch(() => null)
    if (typeof data === "string" && data) onDelta?.(data)
    return
  }

  if (!res.body) {
    throw new ApiError("当前浏览器不支持流式响应", 0)
  }

  if (contentType.includes("text/event-stream")) {
    await readSseStream(res.body, onDelta)
  } else {
    await readJsonlStream(res.body, onDelta)
  }
}
