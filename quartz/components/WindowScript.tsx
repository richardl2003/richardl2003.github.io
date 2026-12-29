// @ts-ignore
import script from "./scripts/window.inline"
import { QuartzComponent, QuartzComponentConstructor } from "./types"

/** Renders nothing: the script behind the window's buttons, tabs and search (WindowFrame.tsx). */
const WindowScript: QuartzComponent = () => null

// Before the page is drawn, so the window doesn't change size in front of the reader. Someone
// arriving at a post, from a shared link for example, gets the window full size, ready to read;
// from the home page it stays beside the introduction until they expand it.
WindowScript.beforeDOMLoaded = `
let size
try { size = sessionStorage.getItem("window") } catch {}
if (location.pathname === "/") size = "split"
document.documentElement.dataset.window = size || "full"
`
WindowScript.afterDOMLoaded = script

export default (() => WindowScript) satisfies QuartzComponentConstructor
