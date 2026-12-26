import { QuartzComponent, QuartzComponentConstructor } from "./types"

/**
 * Renders nothing. The comment box loads only when scrolled to, and misses a dark mode switch made
 * before that, so this sends it the current theme once it first reports in.
 *
 * The box can only load its theme from the deployed site, so local previews use giscus's built-in
 * themes. With no theme at all, its text follows the system setting: white on a light page.
 */
const CommentsThemeSync: QuartzComponent = () => null

CommentsThemeSync.afterDOMLoaded = `
const useBuiltInThemes = () => {
  const box = document.querySelector(".giscus[data-theme-url]")
  if (!box) return
  box.dataset.themeUrl = "https://giscus.app/themes"
  box.dataset.lightTheme = "light"
  box.dataset.darkTheme = "dark"
}
if (["localhost", "127.0.0.1"].includes(location.hostname)) {
  // capture: before the comments plugin's own listeners read these
  document.addEventListener("nav", useBuiltInThemes, { capture: true })
  document.addEventListener("render", useBuiltInThemes, { capture: true })
}

window.addEventListener("message", (e) => {
  if (e.origin !== "https://giscus.app" || !e.data?.giscus) return
  const frame = document.querySelector("iframe.giscus-frame")
  const box = document.querySelector(".giscus[data-theme-url]")
  if (!frame || !box || e.source !== frame.contentWindow || frame.dataset.themeSynced) return
  frame.dataset.themeSynced = "true"
  const dark = document.documentElement.getAttribute("saved-theme") === "dark"
  const theme = box.dataset.themeUrl + "/" + (dark ? box.dataset.darkTheme : box.dataset.lightTheme) + ".css"
  frame.contentWindow.postMessage({ giscus: { setConfig: { theme } } }, "https://giscus.app")
})
`

export default (() => CommentsThemeSync) satisfies QuartzComponentConstructor
