import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "highlight.js/styles/github-dark.css"
import "./index.css"
import { initTheme } from "@/lib/theme"
import App from "./App"

// 在 React 渲染前应用本地保存的主题色，避免首屏闪烁
initTheme()

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
