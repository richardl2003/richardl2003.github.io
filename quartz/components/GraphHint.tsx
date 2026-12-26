import { QuartzComponent, QuartzComponentConstructor } from "./types"

/**
 * Caption for the home page graph. Its script keeps a plain scroll over the graph scrolling the
 * page: only a pinch (which browsers report as ctrl + wheel) or ctrl/cmd + scroll zooms it.
 */
const GraphHint: QuartzComponent = () => (
  <p class="graph-hint">Drag to move around. Pinch, or ⌘/Ctrl + scroll, to zoom.</p>
)

GraphHint.afterDOMLoaded = `
document.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey) return
    if (e.target instanceof Element && e.target.closest(".graph-outer")) e.stopPropagation()
  },
  { capture: true, passive: true },
)
`

export default (() => GraphHint) satisfies QuartzComponentConstructor
