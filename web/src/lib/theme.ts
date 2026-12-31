/** 主题色设置：预设色板 + 自定义主色，运行时写入 CSS 变量并持久化到 localStorage */

export interface ThemePreset {
  id: string
  name: string
  from: string
  to: string
}

export interface ThemeColors {
  from: string
  to: string
  /** 选中的预设 id；自定义取色时为 "custom" */
  presetId: string
}

export const THEME_STORAGE_KEY = "saas_theme_v1"

/** 预设主题色（from 为主色，to 为渐变的第二色） */
export const THEME_PRESETS: ThemePreset[] = [
  { id: "violet", name: "星河紫", from: "#6366f1", to: "#d946ef" },
  { id: "ocean", name: "海洋蓝", from: "#0ea5e9", to: "#2563eb" },
  { id: "aurora", name: "极光青", from: "#14b8a6", to: "#0ea5e9" },
  { id: "emerald", name: "翡翠绿", from: "#22c55e", to: "#14b8a6" },
  { id: "sunset", name: "落日橙", from: "#f97316", to: "#ef4444" },
  { id: "rose", name: "玫瑰红", from: "#f43f5e", to: "#ec4899" },
]

export const DEFAULT_THEME = THEME_PRESETS[0]

/** 统一成小写 #rrggbb；支持 #rgb 简写，非法值返回 null */
export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(trimmed)
  if (short) {
    return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase()
  }
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase()
  return null
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const normalized = normalizeHexColor(hex) ?? DEFAULT_THEME.from
  const r = parseInt(normalized.slice(1, 3), 16) / 255
  const g = parseInt(normalized.slice(3, 5), 16) / 255
  const b = parseInt(normalized.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  let h = 0
  let s = 0

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0)
        break
      case g:
        h = (b - r) / d + 2
        break
      default:
        h = (r - g) / d + 4
    }
    h *= 60
  }

  return { h, s: s * 100, l: l * 100 }
}

function hslToHex(h: number, s: number, l: number): string {
  const sat = Math.max(0, Math.min(100, s)) / 100
  const light = Math.max(0, Math.min(100, l)) / 100
  const c = (1 - Math.abs(2 * light - 1)) * sat
  const hp = (((h % 360) + 360) % 360) / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let r = 0
  let g = 0
  let b = 0

  if (hp < 1) {
    r = c
    g = x
  } else if (hp < 2) {
    r = x
    g = c
  } else if (hp < 3) {
    g = c
    b = x
  } else if (hp < 4) {
    g = x
    b = c
  } else if (hp < 5) {
    r = x
    b = c
  } else {
    r = c
    b = x
  }

  const m = light - c / 2
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0")

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

/** 根据主色推导配套渐变第二色（色相偏移 +42°） */
export function deriveThemeEnd(from: string): string {
  const { h, s, l } = hexToHsl(from)
  const sat = s < 8 ? s : Math.max(s, 45)
  const light = Math.max(38, Math.min(68, l - 2))
  return hslToHex(h + 42, sat, light)
}

/** 从 localStorage 读取主题，损坏或缺失时回退到默认主题 */
export function loadTheme(): ThemeColors {
  const fallback: ThemeColors = {
    from: DEFAULT_THEME.from,
    to: DEFAULT_THEME.to,
    presetId: DEFAULT_THEME.id,
  }
  if (typeof window === "undefined") return fallback

  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (!raw) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return fallback
    const record = parsed as Record<string, unknown>
    const from = normalizeHexColor(record.from)
    if (!from) return fallback

    const matched = THEME_PRESETS.find(
      (preset) => preset.from.toLowerCase() === from,
    )
    const to = normalizeHexColor(record.to) ?? matched?.to ?? deriveThemeEnd(from)
    const preset = THEME_PRESETS.find(
      (item) =>
        item.from.toLowerCase() === from && item.to.toLowerCase() === to,
    )
    return { from, to, presetId: preset?.id ?? "custom" }
  } catch {
    return fallback
  }
}

/** 写入 CSS 变量，界面通过 var(--theme-from) / var(--theme-to) 派生颜色自动更新 */
export function applyThemeToDocument(theme: Pick<ThemeColors, "from" | "to">) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.style.setProperty("--theme-from", theme.from)
  root.style.setProperty("--theme-to", theme.to)
}

/** 立即应用并持久化主题 */
export function saveTheme(theme: ThemeColors) {
  applyThemeToDocument(theme)
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ from: theme.from, to: theme.to }),
    )
  } catch {
    /* localStorage 不可用时仅本次生效 */
  }
}

/** 应用启动时初始化（在 React 渲染前调用，避免主题闪烁） */
export function initTheme(): ThemeColors {
  const theme = loadTheme()
  applyThemeToDocument(theme)
  return theme
}

/** 根据自定义主色生成主题；若恰好命中预设主色则使用预设配套色 */
export function createThemeFromColor(color: string): ThemeColors {
  const from = normalizeHexColor(color) ?? DEFAULT_THEME.from
  const preset = THEME_PRESETS.find(
    (item) => item.from.toLowerCase() === from,
  )
  if (preset) {
    return { from: preset.from, to: preset.to, presetId: preset.id }
  }
  return { from, to: deriveThemeEnd(from), presetId: "custom" }
}
