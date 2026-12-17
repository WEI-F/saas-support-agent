import { useCallback, useEffect, useState } from "react"
import { motion } from "motion/react"
import { useNavigate } from "react-router-dom"
import {
  AlertCircle,
  Bot,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Users,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { apiFetch, clearToken, hasToken, type APIResponse, type UserRead } from "@/lib/api"

export default function Dashboard() {
  const navigate = useNavigate()
  const [users, setUsers] = useState<UserRead[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch<APIResponse<UserRead[]>>(
        "/api/user/get_users?limit=100",
      )
      setUsers(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!hasToken()) {
      navigate("/", { replace: true })
      return
    }
    void loadUsers()
  }, [navigate, loadUsers])

  function handleLogout() {
    clearToken()
    navigate("/", { replace: true })
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-slate-950 via-slate-950 to-indigo-950/50">
      {/* 顶部光斑 */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/3 size-96 rounded-full bg-indigo-600/20 blur-3xl"
      />

      {/* 顶栏 */}
      <header className="sticky top-0 z-10 border-b border-white/10 bg-black/40 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-lg shadow-indigo-500/30">
              <Bot className="size-5 text-white" />
            </div>
            <h1 className="text-lg font-semibold text-white">SaaS 支持代理</h1>
            <Badge
              variant="secondary"
              className="border-white/10 bg-white/5 text-white/60"
            >
              已连接
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadUsers()}
              disabled={loading}
              className="border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <RefreshCw className={loading ? "animate-spin" : ""} />
              刷新
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <LogOut />
              退出
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 py-10">
        {/* 统计卡片 */}
        <div className="mb-10 grid gap-4 sm:grid-cols-3">
          {[
            { label: "用户总数", value: String(users.length), icon: Users },
            { label: "接口状态", value: error ? "异常" : "正常", icon: AlertCircle },
            { label: "数据源", value: "get_users", icon: Mail },
          ].map((item, i) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08, duration: 0.5 }}
              whileHover={{ y: -4 }}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-white/50">{item.label}</p>
                <item.icon
                  className={`size-4 ${
                    item.label === "接口状态" && error
                      ? "text-red-400"
                      : "text-indigo-400"
                  }`}
                />
              </div>
              <p className="mt-2 text-3xl font-bold text-white">{item.value}</p>
            </motion.div>
          ))}
        </div>

        <motion.h2
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mb-4 text-xl font-semibold text-white"
        >
          用户列表
        </motion.h2>

        {/* 加载骨架 */}
        {loading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-xl border border-white/10 bg-white/[0.04]"
              />
            ))}
          </div>
        )}

        {/* 错误态 */}
        {!loading && error && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-6 py-12 text-center">
            <AlertCircle className="size-8 text-red-400" />
            <p className="text-red-300">{error}</p>
            <Button
              variant="outline"
              onClick={() => void loadUsers()}
              className="border-red-500/30 text-red-300 hover:bg-red-500/10"
            >
              <RefreshCw />
              重试
            </Button>
          </div>
        )}

        {/* 用户卡片 */}
        {!loading && !error && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {users.length === 0 && (
              <p className="col-span-full rounded-xl border border-white/10 bg-white/[0.04] px-6 py-12 text-center text-white/50">
                还没有用户，去登录页注册一个吧
              </p>
            )}
            {users.map((user, i) => (
              <motion.div
                key={user.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.4 }}
                whileHover={{ y: -6, scale: 1.01 }}
              >
                <Card className="border-white/10 bg-white/[0.04] shadow-xl shadow-black/30 backdrop-blur-xl">
                  <CardHeader className="flex-row items-center gap-4 space-y-0">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-lg font-bold text-white">
                      {user.username.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-white">
                        {user.username}
                      </CardTitle>
                      <CardDescription className="truncate text-white/50">
                        {user.email}
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="truncate font-mono text-xs text-white/30">
                      ID: {user.id}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}

        {loading && (
          <div className="sr-only">
            <Loader2 className="animate-spin" />
          </div>
        )}
      </main>
    </div>
  )
}
