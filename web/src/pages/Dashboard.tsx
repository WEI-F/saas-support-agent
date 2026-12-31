import { memo, useCallback, useEffect, useRef, useState } from "react"
import type { KeyboardEvent as ReactKeyboardEvent } from "react"
import { AnimatePresence, motion } from "motion/react"
import { useNavigate } from "react-router-dom"
import {
  AlertCircle,
  Bot,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Square,
  Trash2,
  UserRound,
  X,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MarkdownContent } from "@/components/markdown-content"
import { ProfileDialog } from "@/components/profile-dialog"
import { ThemeDialog } from "@/components/theme-dialog"
import {
  ApiError,
  clearToken,
  createChatThread,
  deleteChatThread,
  getChatHistory,
  getChatThreads,
  getMe,
  hasToken,
  renameChatThread,
  streamChatMessage,
  type ChatRead,
  type UserRead,
} from "@/lib/api"
import { cn } from "@/lib/utils"

/** "2026-12-23T14:30:00" → "12-23 14:30" */
function formatTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

type ChatRole = "user" | "assistant"

interface ChatMessage {
  id: string
  role: ChatRole
  content: string
  createdAt: string
}

/** 空会话时展示的快捷提问（点击后填入输入框，可再编辑） */
const QUICK_PROMPTS = [
  "帮我介绍一下你能做什么",
  "客户反馈账号无法登录，应该怎么排查？",
  "帮我写一封产品续费提醒邮件",
]

function createMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

/** 单条消息气泡；助手消息按 Markdown 渲染，streaming 为 true 时在文末显示闪烁光标 */
const MessageBubble = memo(function MessageBubble({
  message,
  streaming = false,
}: {
  message: ChatMessage
  streaming?: boolean
}) {
  const isUser = message.role === "user"
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn("flex items-start gap-2.5 md:gap-3", isUser && "flex-row-reverse")}
    >
      {isUser ? (
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/10 text-white/70">
          <UserRound className="size-4" />
        </div>
      ) : (
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-brand-end shadow-lg shadow-brand/20">
          <Bot className="size-4 text-white" />
        </div>
      )}
      <div
        className={cn(
          "min-w-0 max-w-[85%] px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[80%] sm:px-4",
          isUser
            ? "rounded-2xl rounded-tr-md bg-gradient-to-br from-brand to-brand-end text-white shadow-lg shadow-brand/20"
            : "rounded-2xl rounded-tl-md border border-white/10 bg-white/[0.06] text-white/90",
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        ) : (
          <MarkdownContent content={message.content} streaming={streaming} />
        )}
      </div>
    </motion.div>
  )
})

/** 助手思考中的三点动画 */
function TypingBubble() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-start gap-2.5 md:gap-3"
      role="status"
    >
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-brand-end shadow-lg shadow-brand/20">
        <Bot className="size-4 text-white" />
      </div>
      <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-white/10 bg-white/[0.06] px-4 py-3.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="size-1.5 animate-bounce rounded-full bg-white/50"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
        <span className="sr-only">助手正在思考…</span>
      </div>
    </motion.div>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [threads, setThreads] = useState<ChatRead[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 重命名相关：editingId 为正在编辑的会话 id，draftTitle 为输入中的新标题
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState("")
  const [renaming, setRenaming] = useState(false)
  // 删除相关：confirmId 为等待确认删除的会话 id，deletingId 为请求中的会话 id
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  // 对话相关：messagesByThread 按会话 id 存消息；pendingByThread 标记"等待助手回复中"
  const [messagesByThread, setMessagesByThread] = useState<Record<string, ChatMessage[]>>({})
  const [pendingByThread, setPendingByThread] = useState<Record<string, boolean>>({})
  const [input, setInput] = useState("")
  const [chatErrorByThread, setChatErrorByThread] = useState<Record<string, string>>({})
  // 会话历史加载状态（按会话 id）
  const [historyLoadingByThread, setHistoryLoadingByThread] = useState<Record<string, boolean>>({})
  const [historyErrorByThread, setHistoryErrorByThread] = useState<Record<string, string>>({})
  // 当前登录用户信息（侧栏展示用户名 + 账户信息弹窗）
  const [me, setMe] = useState<UserRead | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [themeOpen, setThemeOpen] = useState(false)
  // 移动端会话侧栏抽屉开关（桌面端侧栏常驻显示）
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const activeIdRef = useRef<string | null>(null)
  // 已删除的会话 id：防止在途请求返回后把消息写回已删除的会话
  const deletedIdsRef = useRef<Set<string>>(new Set())
  // 正在等待回复的会话 id：同步防重入（避免连点发送 / 连按回车重复请求）
  const inFlightRef = useRef<Set<string>>(new Set())
  // 已从后端拉取过历史消息的会话 / 正在拉取历史的会话（避免重复请求）
  const historyLoadedRef = useRef<Set<string>>(new Set())
  const historyLoadingRef = useRef<Set<string>>(new Set())
  // 每个会话当前的流式请求控制器：用于“停止生成”，以及删除会话 / 退出登录时中止请求
  const controllersRef = useRef<Map<string, AbortController>>(new Map())
  const scrollRef = useRef<HTMLDivElement>(null)
  // 用户是否停留在消息列表底部（决定流式输出时是否自动跟随滚动）
  const stickToBottomRef = useRef(true)

  const loadThreads = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await getChatThreads()
      const validIds = new Set(list.map((t) => t.id))
      setThreads(list)
      // 清理已被其他端删除的会话对应的前端状态
      setMessagesByThread((prev) => {
        let changed = false
        const next: Record<string, ChatMessage[]> = {}
        for (const [id, messages] of Object.entries(prev)) {
          if (validIds.has(id)) next[id] = messages
          else changed = true
        }
        return changed ? next : prev
      })
      historyLoadedRef.current.forEach((id) => {
        if (!validIds.has(id)) historyLoadedRef.current.delete(id)
      })
      // 刷新后保持选中项；若已不存在或未选中，自动选第一条
      setActiveId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev
        return list[0]?.id ?? null
      })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken()
        navigate("/", { replace: true })
        return
      }
      setError(err instanceof Error ? err.message : "加载失败")
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    if (!hasToken()) {
      navigate("/", { replace: true })
      return
    }
    // 历史消息现在从后端拉取，清掉旧版本遗留的本地缓存
    try {
      localStorage.removeItem("saas_chat_messages_v1")
    } catch {
      /* ignore */
    }
    void loadThreads()
  }, [navigate, loadThreads])

  // 获取当前登录用户信息（用于侧栏展示用户名与账户信息弹窗）
  useEffect(() => {
    if (!hasToken()) return
    let cancelled = false
    getMe()
      .then((user) => {
        if (!cancelled) setMe(user)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) {
          clearToken()
          navigate("/", { replace: true })
        }
      })
    return () => {
      cancelled = true
    }
  }, [navigate])

  // 记录当前选中的会话 id，供异步回调里判断用户是否还停留在该会话
  useEffect(() => {
    activeIdRef.current = activeId
    stickToBottomRef.current = true
  }, [activeId])

  // 切换会话时按需拉取该会话的历史消息
  useEffect(() => {
    if (!activeId) return
    void loadThreadHistory(activeId)
  }, [activeId])

  // 移动端会话抽屉打开时，按 Esc 关闭
  useEffect(() => {
    if (!sidebarOpen) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSidebarOpen(false)
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [sidebarOpen])

  // 组件卸载时中止所有仍在进行的流式请求
  useEffect(() => {
    const controllers = controllersRef.current
    return () => {
      controllers.forEach((controller) => controller.abort())
      controllers.clear()
    }
  }, [])

  // 切换会话时清空输入并把焦点放回输入框
  useEffect(() => {
    setInput("")
    const frame = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [activeId])

  // 输入框随内容自动增高（上限 160px）
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [input])

  const activeMessages = activeId ? (messagesByThread[activeId] ?? []) : []
  const activePending = activeId ? Boolean(pendingByThread[activeId]) : false
  const activeChatError = activeId ? (chatErrorByThread[activeId] ?? null) : null
  const activeHistoryLoading = activeId
    ? Boolean(historyLoadingByThread[activeId])
    : false
  const activeHistoryError = activeId ? (historyErrorByThread[activeId] ?? null) : null
  // 历史还没加载完 / 加载失败且没有内容时，暂不允许发送消息
  const historyBlocked =
    activeHistoryLoading || (Boolean(activeHistoryError) && activeMessages.length === 0)
  // 输入区上方的错误提示：发送错误优先，其次是刷新历史时的错误（已有消息时）
  const visibleChatError =
    activeChatError ?? (activeMessages.length > 0 ? activeHistoryError : null)
  // 最后一条是助手消息且仍在生成中：展示光标 / 等待动画
  const lastActiveMessage = activeMessages[activeMessages.length - 1]
  const activeStreaming = activePending && lastActiveMessage?.role === "assistant"
  const showTyping = activeStreaming && lastActiveMessage.content.length === 0
  const lastContentLength = lastActiveMessage?.content.length ?? 0
  const composerPlaceholder = activeHistoryLoading
    ? "正在加载会话历史…"
    : activeHistoryError && activeMessages.length === 0
      ? "会话历史加载失败，请重新加载后再发送"
      : activePending
        ? "正在生成回复，可点击右侧按钮停止…"
        : "输入消息，Enter 发送，Shift + Enter 换行"

  // 新消息 / 流式增量 / 等待回复时滚动到底部（仅当用户本来就在底部附近时）
  useEffect(() => {
    if (stickToBottomRef.current) {
      bottomRef.current?.scrollIntoView({ block: "end" })
    }
  }, [activeId, activeMessages.length, activePending, lastContentLength])

  /** 拉取某个会话的历史消息（默认每个会话只拉一次；force 用于手动刷新 / 重试） */
  async function loadThreadHistory(threadId: string, force = false) {
    if (inFlightRef.current.has(threadId)) return
    if (!force && historyLoadedRef.current.has(threadId)) return
    if (historyLoadingRef.current.has(threadId)) return

    historyLoadingRef.current.add(threadId)
    setHistoryLoadingByThread((prev) => ({ ...prev, [threadId]: true }))
    setHistoryErrorByThread((prev) => {
      if (!(threadId in prev)) return prev
      const next = { ...prev }
      delete next[threadId]
      return next
    })

    try {
      const history = await getChatHistory(threadId)
      if (deletedIdsRef.current.has(threadId)) return
      // 拉取期间如果已经开始发送新消息，则以本地最新状态为准，避免覆盖正在生成的内容
      if (inFlightRef.current.has(threadId)) return

      historyLoadedRef.current.add(threadId)
      const serverMessages: ChatMessage[] = history.messages.map((msg) => ({
        id: createMessageId(),
        role: msg.role,
        content: msg.content,
        createdAt: new Date().toISOString(),
      }))
      setMessagesByThread((prev) => ({ ...prev, [threadId]: serverMessages }))
    } catch (err) {
      if (deletedIdsRef.current.has(threadId)) return
      if (err instanceof ApiError && err.status === 401) {
        clearToken()
        navigate("/", { replace: true })
        return
      }
      setHistoryErrorByThread((prev) => ({
        ...prev,
        [threadId]: err instanceof Error ? err.message : "加载会话历史失败",
      }))
    } finally {
      historyLoadingRef.current.delete(threadId)
      setHistoryLoadingByThread((prev) => {
        if (!(threadId in prev)) return prev
        const next = { ...prev }
        delete next[threadId]
        return next
      })
    }
  }

  async function handleCreate() {
    if (creating) return
    setCreating(true)
    setError(null)
    try {
      const thread = await createChatThread("新会话")
      // 新会话没有历史消息，直接标记为已加载，避免多一次空请求和加载闪烁
      historyLoadedRef.current.add(thread.id)
      setMessagesByThread((prev) => ({ ...prev, [thread.id]: [] }))
      setThreads((prev) => [thread, ...prev])
      setActiveId(thread.id)
      setSidebarOpen(false)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken()
        navigate("/", { replace: true })
        return
      }
      setError(err instanceof Error ? err.message : "创建失败")
    } finally {
      setCreating(false)
    }
  }

  function handleLogout() {
    // 中止所有进行中的流式请求
    controllersRef.current.forEach((controller) => controller.abort())
    controllersRef.current.clear()
    clearToken()
    navigate("/", { replace: true })
  }

  function clearThreadError(threadId: string) {
    setChatErrorByThread((prev) => {
      if (!(threadId in prev)) return prev
      const next = { ...prev }
      delete next[threadId]
      return next
    })
  }

  function clearHistoryError(threadId: string) {
    setHistoryErrorByThread((prev) => {
      if (!(threadId in prev)) return prev
      const next = { ...prev }
      delete next[threadId]
      return next
    })
  }

  function dismissVisibleError(threadId: string) {
    clearThreadError(threadId)
    clearHistoryError(threadId)
  }

  /** 更新某个会话中指定消息的内容 */
  function updateMessageContent(
    threadId: string,
    messageId: string,
    updater: (content: string) => string,
  ) {
    setMessagesByThread((prev) => {
      const list = prev[threadId]
      if (!list) return prev
      let changed = false
      const nextList = list.map((m) => {
        if (m.id !== messageId) return m
        const nextContent = updater(m.content)
        if (nextContent === m.content) return m
        changed = true
        return { ...m, content: nextContent }
      })
      return changed ? { ...prev, [threadId]: nextList } : prev
    })
  }

  /** 从某个会话中移除指定 id 的消息（用于发送失败 / 停止生成时回滚） */
  function removeMessages(threadId: string, messageIds: string[]) {
    const ids = new Set(messageIds)
    setMessagesByThread((prev) => {
      const list = prev[threadId]
      if (!list) return prev
      const remaining = list.filter((m) => !ids.has(m.id))
      const next = { ...prev }
      if (remaining.length > 0) next[threadId] = remaining
      else delete next[threadId]
      return next
    })
  }

  /** 停止某个会话正在进行的流式生成（已生成的内容会保留） */
  function stopStreaming(threadId: string) {
    controllersRef.current.get(threadId)?.abort()
  }

  /**
   * 发送消息：先乐观插入用户消息 + 空的助手占位消息，
   * 再通过流式接口不断把增量文本拼到助手消息里。
   */
  async function submitMessage(threadId: string, rawText: string) {
    const text = rawText.trim()
    if (!text || inFlightRef.current.has(threadId) || historyLoadingRef.current.has(threadId)) {
      return
    }
    inFlightRef.current.add(threadId)
    stickToBottomRef.current = true

    clearThreadError(threadId)
    setInput("")

    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    }
    const assistantMessage: ChatMessage = {
      id: createMessageId(),
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    }
    setMessagesByThread((prev) => ({
      ...prev,
      [threadId]: [...(prev[threadId] ?? []), userMessage, assistantMessage],
    }))
    setPendingByThread((prev) => ({ ...prev, [threadId]: true }))

    const controller = new AbortController()
    controllersRef.current.set(threadId, controller)

    // 累计本次已收到的文本，用于判断是否收到过内容以及结束后的首尾去空白
    let received = ""

    try {
      await streamChatMessage(threadId, text, {
        signal: controller.signal,
        onDelta: (delta) => {
          if (deletedIdsRef.current.has(threadId)) return
          received += delta
          updateMessageContent(threadId, assistantMessage.id, (content) => content + delta)
        },
      })
      if (deletedIdsRef.current.has(threadId)) return

      if (!received.trim()) {
        updateMessageContent(threadId, assistantMessage.id, () => "（助手返回了空回复，请重试）")
      } else if (received !== received.trim()) {
        updateMessageContent(threadId, assistantMessage.id, () => received.trim())
      }
    } catch (err) {
      if (deletedIdsRef.current.has(threadId)) return

      // 用户主动停止：保留已生成的部分；如果还没生成任何内容，则把输入还给用户
      if (controller.signal.aborted) {
        if (!received.trim()) {
          removeMessages(threadId, [userMessage.id, assistantMessage.id])
          if (activeIdRef.current === threadId) {
            setInput((current) => current || text)
          }
        }
        return
      }

      if (err instanceof ApiError && err.status === 401) {
        clearToken()
        navigate("/", { replace: true })
        return
      }

      const message = err instanceof Error ? err.message : "发送失败，请稍后重试"
      setChatErrorByThread((prev) => ({ ...prev, [threadId]: message }))
      if (!received.trim()) {
        // 完全没收到回复：撤回用户消息和占位气泡，把内容放回输入框，方便直接重试
        removeMessages(threadId, [userMessage.id, assistantMessage.id])
        if (activeIdRef.current === threadId) {
          setInput((current) => current || text)
        }
      }
      // 已收到部分回复时保留已显示内容，仅展示错误提示
    } finally {
      if (controllersRef.current.get(threadId) === controller) {
        controllersRef.current.delete(threadId)
      }
      inFlightRef.current.delete(threadId)
      setPendingByThread((prev) => {
        if (!(threadId in prev)) return prev
        const next = { ...prev }
        delete next[threadId]
        return next
      })
    }
  }

  function handleSend() {
    if (!activeId || activePending || historyBlocked) return
    void submitMessage(activeId, input)
  }

  /** Enter 发送，Shift + Enter 换行；中文输入法组词期间的回车不发送 */
  function handleComposerKeyDown(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      handleSend()
    }
  }

  function fillQuickPrompt(prompt: string) {
    setInput(prompt)
    inputRef.current?.focus()
  }

  function startRename(t: ChatRead) {
    setEditingId(t.id)
    setDraftTitle(t.title)
    setConfirmId(null)
  }

  function cancelRename() {
    if (renaming) return
    setEditingId(null)
    setDraftTitle("")
  }

  async function commitRename() {
    if (!editingId || renaming) return
    const title = draftTitle.trim()
    // 没改动或空标题：直接退出编辑
    const original = threads.find((t) => t.id === editingId)?.title
    if (!title || title === original) {
      setEditingId(null)
      setDraftTitle("")
      return
    }

    setRenaming(true)
    setError(null)
    try {
      const updated = await renameChatThread(editingId, title)
      // 替换这条会话并按 updated_at 倒序重排（改名会刷新 updated_at，会话浮到顶部）
      setThreads((prev) =>
        [...prev.filter((t) => t.id !== updated.id), updated].sort((a, b) =>
          b.updated_at.localeCompare(a.updated_at),
        ),
      )
      setEditingId(null)
      setDraftTitle("")
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken()
        navigate("/", { replace: true })
        return
      }
      // 出错保持编辑态，方便直接改重试
      setError(err instanceof Error ? err.message : "重命名失败")
    } finally {
      setRenaming(false)
    }
  }

  async function confirmDelete(t: ChatRead) {
    if (deletingId) return
    setDeletingId(t.id)
    setError(null)
    try {
      await deleteChatThread(t.id)
      // 中止该会话仍在进行的流式请求，并标记为已删除、清掉该会话的前端状态
      controllersRef.current.get(t.id)?.abort()
      deletedIdsRef.current.add(t.id)
      historyLoadedRef.current.delete(t.id)
      historyLoadingRef.current.delete(t.id)
      setMessagesByThread((prev) => {
        if (!(t.id in prev)) return prev
        const next = { ...prev }
        delete next[t.id]
        return next
      })
      setHistoryLoadingByThread((prev) => {
        if (!(t.id in prev)) return prev
        const next = { ...prev }
        delete next[t.id]
        return next
      })
      clearThreadError(t.id)
      clearHistoryError(t.id)
      // 从列表移除；若删的是当前选中项，自动选中剩余第一条
      const next = threads.filter((x) => x.id !== t.id)
      setThreads(next)
      if (activeId === t.id) setActiveId(next[0]?.id ?? null)
      setConfirmId(null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken()
        navigate("/", { replace: true })
        return
      }
      // 出错保持确认态，方便直接重试
      setError(err instanceof Error ? err.message : "删除失败")
    } finally {
      setDeletingId(null)
    }
  }

  const active = threads.find((t) => t.id === activeId) ?? null

  return (
    <div className="relative flex h-dvh overflow-hidden bg-gradient-to-b from-slate-950 via-slate-950 to-brand/20">
      {/* 顶部光斑 */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-1/4 size-96 rounded-full bg-brand/20 blur-3xl"
      />

      {/* 移动端侧栏遮罩 */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
          />
        )}
      </AnimatePresence>

      {/* ============ 左侧会话栏（移动端为抽屉） ============ */}
      <aside
        aria-label="会话列表"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] shrink-0 flex-col border-r border-white/10 bg-slate-950/95 backdrop-blur-xl transition-transform duration-200 ease-out md:static md:z-10 md:w-72 md:max-w-none md:translate-x-0 md:bg-black/30 md:shadow-none md:transition-none",
          sidebarOpen ? "translate-x-0 shadow-2xl shadow-black/50" : "-translate-x-full",
        )}
      >
        {/* 品牌区 */}
        <header className="flex items-center gap-2.5 border-b border-white/10 px-4 py-4 md:gap-3 md:px-5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-end shadow-lg shadow-brand/30">
            <Bot className="size-5 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold text-white">
              SaaS 支持代理
            </h1>
            <p className="truncate text-xs text-white/40">
              {me ? `${me.username} · ${threads.length} 个会话` : `${threads.length} 个会话`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            title="账户信息"
            aria-label="账户信息"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <UserRound className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            title="关闭会话列表"
            aria-label="关闭会话列表"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition-colors hover:bg-white/10 hover:text-white md:hidden"
          >
            <X className="size-4" />
          </button>
        </header>

        {/* 新建会话 */}
        <div className="p-3">
          <Button
            onClick={() => void handleCreate()}
            disabled={creating}
            className="w-full bg-gradient-to-r from-brand to-brand-end font-medium text-white shadow-lg shadow-brand/25 hover:from-brand-hover hover:to-brand-end-hover"
          >
            {creating ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            新建会话
          </Button>
        </div>

        {/* 会话列表 */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {loading && (
            <div className="space-y-1.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-lg border border-white/10 bg-white/[0.04]"
                />
              ))}
            </div>
          )}

          {!loading && threads.length === 0 && (
            <div className="mt-8 flex flex-col items-center gap-3 px-4 text-center">
              <MessageSquare className="size-8 text-white/20" />
              <p className="text-sm text-white/40">
                还没有会话
                <br />
                点击「新建会话」开始
              </p>
            </div>
          )}

          <AnimatePresence initial={false}>
            {threads.map((t, i) => (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.25, delay: Math.min(i * 0.03, 0.2) }}
                className="group relative"
              >
                {editingId === t.id ? (
                  /* 重命名编辑态 */
                  <div className="flex items-center gap-3 rounded-lg border border-brand-muted/40 bg-white/10 px-3 py-2">
                    <MessageSquare className="size-4 shrink-0 text-brand-soft" />
                    <div className="min-w-0 flex-1">
                      <input
                        autoFocus
                        value={draftTitle}
                        disabled={renaming}
                        maxLength={200}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault()
                            void commitRename()
                          } else if (e.key === "Escape") {
                            e.preventDefault()
                            cancelRename()
                          }
                        }}
                        onBlur={cancelRename}
                        placeholder="输入新标题"
                        className="w-full rounded-md border border-white/20 bg-black/40 px-2 py-1 text-sm text-white placeholder:text-white/30 outline-none focus:border-brand-muted/60"
                      />
                      <span className="block px-1 pt-0.5 text-xs text-white/30">
                        {renaming ? "保存中…" : "回车保存，Esc 取消"}
                      </span>
                    </div>
                    {renaming && (
                      <Loader2 className="size-4 shrink-0 animate-spin text-brand-soft" />
                    )}
                  </div>
                ) : confirmId === t.id ? (
                  /* 删除确认态：行内二次确认，防止误删 */
                  <div className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2">
                    <Trash2 className="size-4 shrink-0 text-red-400" />
                    <span className="min-w-0 flex-1 truncate text-sm text-red-200">
                      删除「{t.title}」？
                    </span>
                    {deletingId === t.id ? (
                      <Loader2 className="size-4 shrink-0 animate-spin text-red-300" />
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => void confirmDelete(t)}
                          className="rounded-md bg-red-500/80 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-red-500"
                        >
                          删除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="rounded-md border border-white/20 px-2.5 py-1 text-xs text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                        >
                          取消
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(t.id)
                        setSidebarOpen(false)
                      }}
                      onDoubleClick={() => startRename(t)}
                      title="双击重命名"
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg border py-2.5 pl-3 pr-16 text-left transition-colors",
                        t.id === activeId
                          ? "border-brand-muted/30 bg-white/10 text-white"
                          : "border-transparent text-white/60 hover:bg-white/5 hover:text-white/90",
                      )}
                    >
                      <MessageSquare
                        className={cn(
                          "size-4 shrink-0",
                          t.id === activeId ? "text-brand-soft" : "text-white/30",
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {t.title}
                        </span>
                        <span className="block text-xs text-white/30">
                          {formatTime(t.updated_at)}
                        </span>
                      </span>
                    </button>
                    {/* 悬停出现的重命名按钮 */}
                    <button
                      type="button"
                      title="重命名"
                      onClick={() => startRename(t)}
                      className={cn(
                        "absolute right-8 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-white/40 transition-all hover:bg-white/10 hover:text-white",
                        t.id === activeId
                          ? "opacity-100"
                          : "opacity-100 md:opacity-0 md:group-hover:opacity-100",
                      )}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    {/* 悬停出现的删除按钮：点击进入行内确认态，不直接删 */}
                    <button
                      type="button"
                      title="删除"
                      onClick={() => setConfirmId(t.id)}
                      className={cn(
                        "absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-white/40 transition-all hover:bg-red-500/20 hover:text-red-300",
                        t.id === activeId
                          ? "opacity-100"
                          : "opacity-100 md:opacity-0 md:group-hover:opacity-100",
                      )}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </nav>

        {/* 底部操作 */}
        <footer className="flex items-center justify-between gap-2 border-t border-white/10 p-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setThemeOpen(true)}
            className="border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <Palette />
            主题色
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
        </footer>
      </aside>

      {/* ============ 主区域 ============ */}
      <main className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* 移动端顶栏（桌面端隐藏，打开会话列表抽屉） */}
        <header className="flex items-center gap-2.5 border-b border-white/10 bg-black/20 px-3 py-2.5 backdrop-blur md:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            title="会话列表"
            aria-label="打开会话列表"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Menu className="size-5" />
          </button>
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-brand-end shadow-lg shadow-brand/25">
            <Bot className="size-4 text-white" />
          </div>
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
            {active ? active.title : "SaaS 支持代理"}
          </h2>
        </header>

        {/* 错误横幅 */}
        {error && (
          <div className="flex items-center justify-between gap-3 border-b border-red-500/30 bg-red-500/10 px-4 py-3 md:px-6">
            <div className="flex min-w-0 items-center gap-2 text-sm text-red-300">
              <AlertCircle className="size-4 shrink-0" />
              <span className="truncate">{error}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadThreads()}
              className="shrink-0 border-red-500/30 text-red-300 hover:bg-red-500/10"
            >
              重试
            </Button>
          </div>
        )}

        {active ? (
          <>
            {/* 会话标题栏（桌面端） */}
            <header className="hidden items-center gap-3 border-b border-white/10 bg-black/20 px-8 py-4 backdrop-blur md:flex">
              <MessageSquare className="size-5 text-brand-muted" />
              <h2 className="min-w-0 flex-1 truncate text-lg font-semibold text-white">
                {active.title}
              </h2>
              <Badge
                variant="secondary"
                className="border-white/10 bg-white/5 text-white/40"
              >
                创建于 {formatTime(active.created_at)}
              </Badge>
            </header>

            {/* 聊天区 */}
            <div className="flex min-h-0 flex-1 flex-col">
              {activeHistoryLoading && activeMessages.length === 0 ? (
                /* 首次进入会话：正在加载历史消息 */
                <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center md:px-8">
                  <Loader2 className="size-6 animate-spin text-brand-soft" />
                  <p className="text-sm text-white/40">正在加载会话历史…</p>
                </div>
              ) : activeHistoryError && activeMessages.length === 0 ? (
                /* 历史加载失败且没有可展示的消息：给出重试入口 */
                <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center md:px-8">
                  <div className="flex size-14 items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/10">
                    <AlertCircle className="size-7 text-red-300" />
                  </div>
                  <div>
                    <p className="text-base font-medium text-white">
                      会话历史加载失败
                    </p>
                    <p className="mt-1 max-w-sm text-sm text-white/40">
                      {activeHistoryError}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => activeId && void loadThreadHistory(activeId, true)}
                    className="border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
                  >
                    <RefreshCw className="size-3.5" />
                    重新加载
                  </Button>
                </div>
              ) : activeMessages.length === 0 && !activePending ? (
                /* 空会话：欢迎语 + 快捷提问 */
                <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center md:px-8">
                  <div className="flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-brand/20 to-brand-end/20 md:size-16">
                    <Bot className="size-7 text-brand-soft md:size-8" />
                  </div>
                  <div>
                    <p className="text-lg font-medium text-white">
                      开始新的对话
                    </p>
                    <p className="mt-1 max-w-sm text-sm text-white/40">
                      描述你的问题，助手会记住本会话的上下文；也可以从下面的快捷提问开始。
                    </p>
                  </div>
                  <div className="mt-1 flex max-w-lg flex-wrap justify-center gap-2">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => fillQuickPrompt(prompt)}
                        className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs text-white/60 transition-colors hover:border-brand-muted/40 hover:bg-brand/10 hover:text-white"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                /* 消息列表 */
                <div
                  ref={scrollRef}
                  role="log"
                  aria-live="polite"
                  onScroll={(e) => {
                    const el = e.currentTarget
                    // 距离底部 80px 内视为“跟随底部”
                    stickToBottomRef.current =
                      el.scrollHeight - el.scrollTop - el.clientHeight < 80
                  }}
                  className="min-h-0 flex-1 overflow-y-auto px-3 py-4 md:px-6 md:py-6"
                >
                  <div className="mx-auto flex max-w-3xl flex-col gap-4 md:gap-5">
                    {activeMessages.map((message) => {
                      const isStreaming =
                        activeStreaming && message.id === lastActiveMessage?.id
                      // 占位消息还没收到任何文本时，用下方的三点动画代替空气泡
                      if (isStreaming && message.content.length === 0) return null
                      return (
                        <MessageBubble
                          key={message.id}
                          message={message}
                          streaming={isStreaming}
                        />
                      )
                    })}
                    {showTyping && <TypingBubble />}
                    <div ref={bottomRef} />
                  </div>
                </div>
              )}

              {/* 输入区 */}
              <div className="border-t border-white/10 bg-black/20 px-3 py-3 backdrop-blur md:px-6 md:py-4">
                <div className="mx-auto max-w-3xl">
                  {visibleChatError && (
                    <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                      <span className="flex min-w-0 items-center gap-2">
                        <AlertCircle className="size-4 shrink-0" />
                        <span className="truncate">{visibleChatError}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => activeId && dismissVisibleError(activeId)}
                        className="shrink-0 text-xs text-red-200/70 transition-colors hover:text-red-100"
                      >
                        关闭
                      </button>
                    </div>
                  )}
                  <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 transition-colors focus-within:border-brand-muted/50 focus-within:bg-white/[0.07] md:gap-3 md:px-4 md:py-3">
                    <textarea
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleComposerKeyDown}
                      disabled={historyBlocked}
                      rows={1}
                      placeholder={composerPlaceholder}
                      className="max-h-40 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-base leading-6 text-white placeholder:text-white/30 outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
                    />
                    {activePending ? (
                      <Button
                        type="button"
                        size="icon"
                        onClick={() => activeId && stopStreaming(activeId)}
                        aria-label="停止生成"
                        title="停止生成"
                        className="shrink-0 rounded-xl border border-white/10 bg-white/10 text-white hover:bg-white/20"
                      >
                        <Square className="size-3.5 fill-current" />
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="icon"
                        onClick={handleSend}
                        disabled={!input.trim() || historyBlocked}
                        aria-label="发送"
                        className="shrink-0 rounded-xl bg-gradient-to-r from-brand to-brand-end text-white shadow-lg shadow-brand/25 hover:from-brand-hover hover:to-brand-end-hover disabled:opacity-40"
                      >
                        <Send className="size-4" />
                      </Button>
                    )}
                  </div>
                  <p className="mt-1.5 text-center text-[11px] text-white/30 md:mt-2 md:text-xs">
                    回复由 AI 生成，请注意甄别
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : (
          !loading && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center md:px-8">
              <div className="flex size-16 items-center justify-center rounded-3xl border border-white/10 bg-white/[0.04] md:size-20">
                <Bot className="size-8 text-brand-soft md:size-10" />
              </div>
              <p className="text-lg font-medium text-white">
                选择或新建一个会话
              </p>
              <p className="max-w-sm text-sm text-white/40">
                打开会话列表选择已有会话继续，或点击「新建会话」开始新的对话。
              </p>
              <Button
                onClick={() => void handleCreate()}
                disabled={creating}
                className="mt-2 bg-gradient-to-r from-brand to-brand-end font-medium text-white shadow-lg shadow-brand/25 hover:from-brand-hover hover:to-brand-end-hover"
              >
                {creating ? <Loader2 className="animate-spin" /> : <Plus />}
                新建会话
              </Button>
            </div>
          )
        )}
      </main>

      <ProfileDialog
        open={profileOpen}
        initialUser={me}
        onClose={() => setProfileOpen(false)}
        onUpdated={(user) => setMe(user)}
      />
      <ThemeDialog open={themeOpen} onClose={() => setThemeOpen(false)} />
    </div>
  )
}
