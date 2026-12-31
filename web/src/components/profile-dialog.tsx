import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import { AnimatePresence, motion } from "motion/react"
import { useNavigate } from "react-router-dom"
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, UserRound, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  ApiError,
  clearToken,
  getMe,
  updateMe,
  type UserRead,
  type UserUpdate,
} from "@/lib/api"

interface ProfileDialogProps {
  open: boolean
  /** 打开弹窗时先用已有的用户信息占位，同时后台拉取最新数据 */
  initialUser?: UserRead | null
  onClose: () => void
  onUpdated: (user: UserRead) => void
}

/** 账户信息弹窗：查看 / 修改当前登录用户的用户名和邮箱 */
export function ProfileDialog({
  open,
  initialUser,
  onClose,
  onUpdated,
}: ProfileDialogProps) {
  const navigate = useNavigate()
  const [user, setUser] = useState<UserRead | null>(initialUser ?? null)
  const [username, setUsername] = useState(initialUser?.username ?? "")
  const [email, setEmail] = useState(initialUser?.email ?? "")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  // 每次打开弹窗时拉取最新用户信息并重置表单
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setError(null)
    setSuccess(null)
    if (initialUser) {
      setUser(initialUser)
      setUsername(initialUser.username)
      setEmail(initialUser.email)
    }
    setLoading(!initialUser)
    getMe()
      .then((data) => {
        if (cancelled) return
        setUser(data)
        setUsername(data.username)
        setEmail(data.email)
        onUpdated(data)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) {
          clearToken()
          navigate("/", { replace: true })
          return
        }
        if (!initialUser) {
          setError(err instanceof Error ? err.message : "加载账户信息失败")
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // 仅在打开 / 重试时请求，initialUser 与 onUpdated 取当次渲染的快照即可
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reloadKey, navigate])

  // Esc 关闭弹窗
  useEffect(() => {
    if (!open) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, saving, onClose])

  const trimmedUsername = username.trim()
  const trimmedEmail = email.trim()
  const dirty = Boolean(
    user &&
      (trimmedUsername !== user.username || trimmedEmail !== user.email),
  )

  function resetFeedback() {
    setError(null)
    setSuccess(null)
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!user || saving || !dirty) return
    if (!trimmedUsername) {
      setSuccess(null)
      setError("用户名不能为空")
      return
    }
    if (!trimmedEmail) {
      setSuccess(null)
      setError("邮箱不能为空")
      return
    }

    const payload: UserUpdate = {}
    if (trimmedUsername !== user.username) payload.username = trimmedUsername
    if (trimmedEmail !== user.email) payload.email = trimmedEmail

    setSaving(true)
    setError(null)
    setSuccess(null)
    try {
      const updated = await updateMe(payload)
      setUser(updated)
      setUsername(updated.username)
      setEmail(updated.email)
      onUpdated(updated)
      setSuccess("保存成功")
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken()
        navigate("/", { replace: true })
        return
      }
      setError(err instanceof Error ? err.message : "保存失败，请稍后重试")
    } finally {
      setSaving(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          {/* 遮罩 */}
          <div
            aria-hidden
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => {
              if (!saving) onClose()
            }}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-dialog-title"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/95 shadow-2xl shadow-black/50"
          >
            {/* 顶部光斑 */}
            <div
              aria-hidden
              className="pointer-events-none absolute -top-24 right-0 size-48 rounded-full bg-brand/20 blur-3xl"
            />

            <div className="relative flex items-center gap-3 border-b border-white/10 px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-end shadow-lg shadow-brand/25">
                <UserRound className="size-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="profile-dialog-title"
                  className="text-base font-semibold text-white"
                >
                  账户信息
                </h2>
                <p className="truncate text-xs text-white/40">
                  修改用户名或邮箱，保存后立即生效
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                aria-label="关闭"
                className="rounded-lg p-2 text-white/40 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
              >
                <X className="size-4" />
              </button>
            </div>

            {loading && !user ? (
              <div className="relative flex items-center justify-center gap-2 px-4 py-16 text-sm text-white/50 sm:px-6">
                <Loader2 className="size-4 animate-spin" />
                正在加载账户信息…
              </div>
            ) : !user && error ? (
              <div className="relative flex flex-col items-center gap-3 px-4 py-12 text-center sm:px-6">
                <AlertCircle className="size-8 text-red-400" />
                <p className="text-sm text-red-300">{error}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
                >
                  <RefreshCw className="size-3.5" />
                  重试
                </Button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="relative space-y-4 px-4 py-4 sm:px-6 sm:py-5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-white/60">用户名</span>
                  <input
                    autoFocus
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value)
                      resetFeedback()
                    }}
                    disabled={saving}
                    required
                    maxLength={64}
                    placeholder="请输入用户名"
                    autoComplete="username"
                    className="h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-base text-white outline-none transition-colors placeholder:text-white/25 focus:border-brand-muted/60 focus:bg-white/[0.07] disabled:opacity-50 md:text-sm"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-white/60">邮箱</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      resetFeedback()
                    }}
                    disabled={saving}
                    required
                    maxLength={320}
                    placeholder="请输入邮箱"
                    autoComplete="email"
                    className="h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-base text-white outline-none transition-colors placeholder:text-white/25 focus:border-brand-muted/60 focus:bg-white/[0.07] disabled:opacity-50 md:text-sm"
                  />
                </label>

                {error && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
                  >
                    <AlertCircle className="size-4 shrink-0" />
                    <span className="min-w-0 break-words">{error}</span>
                  </div>
                )}
                {success && (
                  <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300"
                  >
                    <CheckCircle2 className="size-4 shrink-0" />
                    {success}
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onClose}
                    disabled={saving}
                    className="border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
                  >
                    取消
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving || !dirty}
                    className="bg-gradient-to-r from-brand to-brand-end text-white shadow-lg shadow-brand/25 hover:from-brand-hover hover:to-brand-end-hover disabled:opacity-40"
                  >
                    {saving && <Loader2 className="animate-spin" />}
                    保存修改
                  </Button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}