import {
  isValidElement,
  memo,
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import remarkBreaks from "remark-breaks"
import rehypeHighlight from "rehype-highlight"
import { Check, Copy, TriangleAlert } from "lucide-react"

import { cn } from "@/lib/utils"

/** 递归提取 ReactNode 中的纯文本（用于复制代码块） */
function extractText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(extractText).join("")
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children)
  }
  return ""
}

/** 复制文本：优先使用 Clipboard API，非安全上下文（如局域网 HTTP）降级为 execCommand */
async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      /* 继续尝试降级方案 */
    }
  }
  try {
    const textarea = document.createElement("textarea")
    textarea.value = text
    textarea.setAttribute("readonly", "")
    textarea.style.position = "fixed"
    textarea.style.top = "-9999px"
    textarea.style.opacity = "0"
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

/** 代码块：在 pre 外包一层容器，并显示悬浮复制按钮 */
function CodeBlock({
  children,
  className,
  ...props
}: ComponentPropsWithoutRef<"pre">) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle")
  const resetTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  async function handleCopy() {
    const code = extractText(children).replace(/\n$/, "")
    const ok = await copyText(code)
    setCopyState(ok ? "copied" : "failed")
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current)
    }
    resetTimerRef.current = window.setTimeout(() => setCopyState("idle"), 1800)
  }

  const label =
    copyState === "copied" ? "已复制" : copyState === "failed" ? "复制失败" : "复制代码"

  return (
    <div className="markdown-code-block group/code">
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={label}
        title={label}
        className={cn(
          "absolute right-2 top-2 z-10 flex items-center gap-1 rounded-md border px-1.5 py-1 text-[11px] font-medium backdrop-blur-sm transition-all focus-visible:opacity-100",
          copyState === "copied"
            ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300 opacity-100"
            : copyState === "failed"
              ? "border-red-400/30 bg-red-500/15 text-red-300 opacity-100"
              : "border-white/10 bg-white/10 text-white/65 opacity-100 hover:bg-white/15 hover:text-white md:opacity-0 md:group-hover/code:opacity-100",
        )}
      >
        {copyState === "copied" ? (
          <Check className="size-3.5" />
        ) : copyState === "failed" ? (
          <TriangleAlert className="size-3.5" />
        ) : (
          <Copy className="size-3.5" />
        )}
        <span>{label}</span>
      </button>
      <pre className={cn("markdown-pre", className)} {...props}>
        {children}
      </pre>
    </div>
  )
}

/** Markdown 元素映射：外链新窗口打开、表格横向滚动、代码块带复制按钮 */
const markdownComponents: Components = {
  pre({ node: _node, children, ...props }) {
    return <CodeBlock {...props}>{children}</CodeBlock>
  },
  a({ node: _node, href, children, ...props }) {
    const isExternal = Boolean(href && /^https?:\/\//i.test(href))
    return (
      <a
        {...props}
        href={href}
        {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    )
  },
  table({ node: _node, children, ...props }) {
    return (
      <div className="markdown-table-wrap">
        <table {...props}>{children}</table>
      </div>
    )
  },
  img({ node: _node, className, alt = "", ...props }) {
    return (
      <img
        {...props}
        alt={alt}
        loading="lazy"
        className={cn("markdown-image", className)}
      />
    )
  },
}

interface MarkdownContentProps {
  content: string
  /** 流式输出中：在最后一个块级元素末尾显示闪烁光标 */
  streaming?: boolean
  className?: string
}

/**
 * 助手消息 Markdown 渲染组件。
 * 支持 GFM（表格、任务列表、删除线、自动链接）与代码高亮；
 * 默认不解析原始 HTML（react-markdown 会转义），避免 XSS。
 */
export const MarkdownContent = memo(function MarkdownContent({
  content,
  streaming = false,
  className,
}: MarkdownContentProps) {
  return (
    <div
      className={cn(
        "markdown-body min-w-0 max-w-full break-words",
        streaming && "markdown-streaming",
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
})
