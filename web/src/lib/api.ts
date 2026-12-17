// 统一 API 请求封装：自动附带 Token、统一解析错误信息
// 后端响应信封：{ code, message, data }（src/common/schemas/response.py）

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

/**
 * 通用请求：自动带上 Bearer Token（登录/注册不用，传 token=false）
 * 响应非 2xx 时抛 Error（message 已转成可读文案）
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

  if (!res.ok) throw new Error(errorMessage(data))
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
