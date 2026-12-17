import { useState } from "react"
import type { FormEvent } from "react"
import { motion } from "motion/react"
import { useNavigate } from "react-router-dom"
import {
  Bot,
  Eye,
  EyeOff,
  Lock,
  Loader2,
  Mail,
  User,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { apiFetch, errorMessage, saveToken } from "@/lib/api"

type Mode = "login" | "register"

export default function Login() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>("login")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [email, setEmail] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleLogin() {
    const res = await fetch("/api/user/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username, password }),
    })
    const data: unknown = await res.json().catch(() => null)
    if (!res.ok) throw new Error(errorMessage(data))
    const token = (data as { access_token: string }).access_token
    saveToken(token)
    navigate("/dashboard")
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (mode === "login") {
        await handleLogin()
      } else {
        // 注册成功后自动登录，直接进入后台
        await apiFetch(
          "/api/user/register",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password, email }),
          },
          { token: false },
        )
        await handleLogin()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败，请确认后端已启动")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-950 to-zinc-950">
      {/* 漂浮光斑 */}
      <motion.div
        aria-hidden
        className="absolute -top-32 -left-32 size-96 rounded-full bg-indigo-600/30 blur-3xl"
        animate={{ x: [0, 60, 0], y: [0, 40, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden
        className="absolute -right-32 -bottom-32 size-[28rem] rounded-full bg-fuchsia-600/20 blur-3xl"
        animate={{ x: [0, -70, 0], y: [0, -50, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
      />
      {/* 网格纹理 */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex min-h-screen items-center justify-center px-4"
      >
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl shadow-indigo-950/60 backdrop-blur-xl">
          {/* Logo + 标题 */}
          <div className="mb-8 flex flex-col items-center gap-4">
            <motion.div
              whileHover={{ rotate: 8, scale: 1.05 }}
              className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-lg shadow-indigo-500/40"
            >
              <Bot className="size-7 text-white" />
            </motion.div>
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                SaaS 支持代理
              </h1>
              <p className="mt-1 text-sm text-white/50">
                {mode === "login" ? "欢迎回来，请登录你的账号" : "创建一个新账号，即刻开始"}
              </p>
            </div>
          </div>

          {/* 登录/注册切换 */}
          <div className="relative mb-6 flex rounded-lg bg-white/5 p-1">
            {(["login", "register"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m)
                  setError(null)
                }}
                className={cn(
                  "relative flex-1 rounded-md py-2 text-sm font-medium transition-colors",
                  mode === m
                    ? "text-white"
                    : "text-white/50 hover:text-white/80",
                )}
              >
                {mode === m && (
                  <motion.span
                    layoutId="auth-tab"
                    className="absolute inset-0 rounded-md bg-white/10"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                  />
                )}
                <span className="relative z-10">
                  {m === "login" ? "登录" : "注册"}
                </span>
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username" className="text-white/70">
                用户名
              </Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
                <Input
                  id="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="请输入用户名"
                  autoComplete="username"
                  className="h-11 rounded-lg border-white/10 bg-white/5 pl-9 text-white placeholder:text-white/30"
                />
              </div>
            </div>

            {mode === "register" && (
              <div className="space-y-2">
                <Label htmlFor="email" className="text-white/70">
                  邮箱
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="h-11 rounded-lg border-white/10 bg-white/5 pl-9 text-white placeholder:text-white/30"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="password" className="text-white/70">
                密码
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="至少 8 位"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  className="h-11 rounded-lg border-white/10 bg-white/5 pl-9 pr-10 text-white placeholder:text-white/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 transition-colors hover:text-white/70"
                  aria-label={showPassword ? "隐藏密码" : "显示密码"}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
              >
                {error}
              </motion.p>
            )}

            <motion.div whileTap={{ scale: 0.98 }}>
              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="h-11 w-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-400 hover:to-fuchsia-400"
              >
                {loading && <Loader2 className="animate-spin" />}
                {mode === "login" ? "登 录" : "注册并登录"}
              </Button>
            </motion.div>
          </form>

          <p className="mt-6 text-center text-xs text-white/30">
            开发环境通过 Vite 代理转发 /api → http://127.0.0.1:8000
          </p>
        </div>
      </motion.div>
    </div>
  )
}
