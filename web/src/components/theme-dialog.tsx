import { useEffect, useState } from "react"
import type { ChangeEvent } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Check, Palette, RotateCcw, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DEFAULT_THEME,
  THEME_PRESETS,
  createThemeFromColor,
  loadTheme,
  saveTheme,
  type ThemeColors,
  type ThemePreset,
} from "@/lib/theme"
import { cn } from "@/lib/utils"

interface ThemeDialogProps {
  open: boolean
  onClose: () => void
}

const DEFAULT_THEME_COLORS: ThemeColors = {
  from: DEFAULT_THEME.from,
  to: DEFAULT_THEME.to,
  presetId: DEFAULT_THEME.id,
}

/** 主题色设置弹窗：预设色板 + 自定义取色，点击后立即生效并持久化 */
export function ThemeDialog({ open, onClose }: ThemeDialogProps) {
  const [theme, setTheme] = useState<ThemeColors>(() => loadTheme())
  const isDefault = theme.presetId === DEFAULT_THEME.id
  const activePresetName =
    THEME_PRESETS.find((preset) => preset.id === theme.presetId)?.name ?? "自定义"

  // 每次打开弹窗时同步最新的本地主题，并监听 Esc 关闭
  useEffect(() => {
    if (!open) return
    setTheme(loadTheme())
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, onClose])

  function selectPreset(preset: ThemePreset) {
    const next: ThemeColors = {
      from: preset.from,
      to: preset.to,
      presetId: preset.id,
    }
    saveTheme(next)
    setTheme(next)
  }

  function handleCustomColor(e: ChangeEvent<HTMLInputElement>) {
    const next = createThemeFromColor(e.target.value)
    saveTheme(next)
    setTheme(next)
  }

  function resetDefault() {
    saveTheme(DEFAULT_THEME_COLORS)
    setTheme(DEFAULT_THEME_COLORS)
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
            onClick={onClose}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="theme-dialog-title"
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
                <Palette className="size-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="theme-dialog-title"
                  className="text-base font-semibold text-white"
                >
                  主题色
                </h2>
                <p className="truncate text-xs text-white/40">
                  选择喜欢的主题色，立即应用到整个界面
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭"
                className="rounded-lg p-2 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="relative space-y-5 px-4 py-4 sm:px-6 sm:py-5">
              {/* 当前主题预览 */}
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="flex items-center gap-3">
                  <div
                    className="h-2 min-w-0 flex-1 rounded-full shadow-sm"
                    style={{
                      backgroundImage: `linear-gradient(90deg, ${theme.from}, ${theme.to})`,
                    }}
                  />
                  <span className="shrink-0 text-xs text-white/55">
                    {activePresetName}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-white/35">
                    {theme.from.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* 预设主题色 */}
              <div>
                <p className="mb-2 text-xs font-medium text-white/50">
                  预设主题色
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {THEME_PRESETS.map((preset) => {
                    const selected = theme.presetId === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => selectPreset(preset)}
                        className={cn(
                          "flex items-center gap-2 rounded-xl border px-2.5 py-2.5 text-left text-sm transition-all sm:gap-2.5 sm:px-3",
                          selected
                            ? "border-brand/60 bg-brand/10 text-white shadow-sm shadow-brand/20"
                            : "border-white/10 bg-white/[0.04] text-white/70 hover:border-white/20 hover:bg-white/[0.08] hover:text-white",
                        )}
                      >
                        <span
                          aria-hidden
                          className="size-5 shrink-0 rounded-full shadow-inner ring-1 ring-white/25"
                          style={{
                            backgroundImage: `linear-gradient(135deg, ${preset.from}, ${preset.to})`,
                          }}
                        />
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {preset.name}
                        </span>
                        {selected && (
                          <Check className="size-3.5 shrink-0 text-brand-soft" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 自定义颜色 */}
              <div>
                <p className="mb-2 text-xs font-medium text-white/50">
                  自定义主题色
                </p>
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <label
                    title="选择自定义主题色"
                    className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-lg shadow-inner ring-1 ring-white/20 transition-transform hover:scale-105"
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${theme.from}, ${theme.to})`,
                    }}
                  >
                    <input
                      type="color"
                      value={theme.from}
                      onChange={handleCustomColor}
                      aria-label="选择自定义主题色"
                      className="absolute inset-0 size-full cursor-pointer opacity-0"
                    />
                  </label>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white">取色器</p>
                    <p className="text-xs text-white/40">
                      点击左侧色块选择颜色，自动生成配套渐变色
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-white/10 bg-black/25 px-2 py-1 font-mono text-[11px] text-white/55">
                    {theme.from.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            <div className="relative flex items-center justify-between gap-3 border-t border-white/10 px-4 py-4 sm:px-6">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetDefault}
                disabled={isDefault}
                className="border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="size-3.5" />
                恢复默认
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={onClose}
                className="bg-gradient-to-r from-brand to-brand-end text-white shadow-lg shadow-brand/25 hover:from-brand-hover hover:to-brand-end-hover"
              >
                完成
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
