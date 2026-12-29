// The window's buttons, tabs, search and keys (frames/WindowFrame.tsx). Everything here is extra:
// without it the window still shows the page, the post list and the links.

// the same as $phone in styles/custom.scss
const PHONE = window.matchMedia(
  "(max-width: 640px), (max-width: 1120px) and (max-height: 500px) and (pointer: coarse)",
)
const root = document.documentElement
const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const isFull = () => root.dataset.window === "full"

function remember(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {} // private windows may refuse it; the page still works for this view
}

function recall(key: string): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

// ---- size and side panels --------------------------------------------------------------------

function setSize(size: "split" | "full") {
  root.dataset.window = size
  remember("window", size)
  $("[data-do=size]")?.setAttribute(
    "aria-label",
    size === "full" ? "Shrink window" : "Expand window",
  )
}

function togglePanel(panel: "list" | "links", show = root.hasAttribute(`data-no-${panel}`)) {
  root.toggleAttribute(`data-no-${panel}`, !show)
}

// ---- tabs ------------------------------------------------------------------------------------

type Tab = { path: string; title: string }
let tabs: Tab[] = []
let current = 0
let openInNewTab = false
try {
  const saved = JSON.parse(recall("tabs") ?? "null")
  if (Array.isArray(saved?.tabs)) ({ tabs, current } = saved)
} catch {}

function syncTabs() {
  const here = { path: window.location.pathname, title: $(".window")?.dataset.title ?? "" }
  const open = tabs.findIndex((tab) => tab.path === here.path)
  if (open >= 0) current = open
  else if (openInNewTab || tabs.length === 0) current = tabs.length
  tabs[current] = here
  openInNewTab = false
  drawTabs()
}

function drawTabs() {
  remember("tabs", JSON.stringify({ tabs, current }))
  $(".tabs")?.replaceChildren(
    ...tabs.map((tab, i) => {
      const element = document.createElement("div")
      element.className = "tab"
      element.toggleAttribute("data-current", i === current)
      const open = document.createElement("a")
      open.href = tab.path
      open.textContent = tab.title
      element.append(open)
      if (tabs.length > 1) {
        const close = document.createElement("button")
        close.type = "button"
        close.dataset.close = String(i)
        close.setAttribute("aria-label", `Close ${tab.title}`)
        close.textContent = "×"
        element.append(close)
      }
      return element
    }),
  )
}

function closeTab(index: number) {
  const wasCurrent = index === current
  tabs.splice(index, 1)
  if (current > index || current === tabs.length) current--
  if (wasCurrent) go(tabs[current].path)
  else drawTabs()
}

function go(path: string) {
  const url = new URL(path, window.location.href)
  if (window.spaNavigate) window.spaNavigate(url)
  else window.location.assign(url)
}

// ---- search ----------------------------------------------------------------------------------

type Hit = { href: string; slug: string; title: string; summary: string; text: string }

/** What can be found: the posts in the list, in its order, then the library's notes. */
async function searchable(): Promise<Hit[]> {
  const index = (await fetchData) as Record<string, { title: string; content: string }>
  const posts = [...document.querySelectorAll<HTMLAnchorElement>(".list a[data-slug]")].map(
    (a): Hit => {
      const slug = a.dataset.slug!
      return {
        href: a.href,
        slug,
        title: a.querySelector("b")?.textContent?.trim() ?? "",
        summary: a.querySelector("b + span")?.textContent ?? "",
        text: index[slug]?.content ?? "",
      }
    },
  )
  const notes = Object.entries(index)
    .filter(([slug]) => slug.startsWith("library/notes/") && !slug.endsWith("/index"))
    .map(([slug, { title, content }]): Hit => {
      const href = `${document.body.dataset.basepath ?? ""}/${slug}`
      return { href, slug, title, summary: "", text: content }
    })
  return [...posts, ...notes]
}

/** The words around the match, with the match marked. */
function snippet(text: string, query: string): Node[] | undefined {
  const plain = text.replace(/\s+/g, " ")
  const at = plain.toLowerCase().indexOf(query)
  if (at < 0) return undefined
  const end = at + query.length
  let from = Math.max(0, at - 32)
  if (from > 0) from = Math.min(at, plain.indexOf(" ", from) + 1)
  let to = Math.min(plain.length, end + 38)
  if (to < plain.length) to = Math.max(end, plain.lastIndexOf(" ", to))
  const mark = document.createElement("mark")
  mark.textContent = plain.slice(at, end)
  return [
    document.createTextNode((from > 0 ? "…" : "") + plain.slice(from, at)),
    mark,
    document.createTextNode(plain.slice(end, to) + (to < plain.length ? "…" : "")),
  ]
}

async function search() {
  const input = $<HTMLInputElement>(".files input")
  const list = $(".list")
  const results = $(".results")
  if (!input || !list || !results) return
  const query = input.value.trim().toLowerCase().replace(/\s+/g, " ")
  if (!query) {
    list.hidden = false
    results.hidden = true
    return
  }
  const hits = (await searchable()).filter(({ title, summary, text }) =>
    `${title} ${summary} ${text}`.replace(/\s+/g, " ").toLowerCase().includes(query),
  )
  if (input.value.trim().toLowerCase().replace(/\s+/g, " ") !== query) return // typed on since

  const heading = document.createElement("h2")
  heading.textContent =
    hits.length === 0
      ? "Nothing mentions that"
      : `${hits.length} result${hits.length === 1 ? "" : "s"}`
  const rows = document.createElement("ul")
  for (const hit of hits) {
    const link = document.createElement("a")
    link.href = hit.href
    link.dataset.slug = hit.slug
    if (link.pathname === window.location.pathname) link.setAttribute("aria-current", "page")
    const title = document.createElement("b")
    title.textContent = hit.title
    const line = document.createElement("span")
    line.append(...(snippet(hit.text, query) ?? [hit.summary]))
    link.append(title, line)
    const row = document.createElement("li")
    row.append(link)
    rows.append(row)
  }
  results.replaceChildren(heading, rows)
  results.scrollTop = 0
  results.hidden = false
  list.hidden = true
}

// ---- where the reader was --------------------------------------------------------------------

// The note scrolls inside the window, so the router can't put it back on Back and Forward. (On a
// phone the whole page scrolls, and the router does.)
const positions = new Map<string, number>()
let shownPath = window.location.pathname
let goingBack = false

function placeNote() {
  const note = $(".note")
  if (!note || PHONE.matches) {
    goingBack = false
    return
  }
  const hash = decodeURIComponent(window.location.hash.slice(1))
  const saved = goingBack ? positions.get(window.location.pathname) : undefined
  if (saved !== undefined) note.scrollTop = saved
  else if (hash) document.getElementById(hash)?.scrollIntoView({ behavior: "instant" })
  else note.scrollTop = 0
  goingBack = false
}

function revealCurrent() {
  const list = $(".list")
  const row = list?.querySelector("[aria-current]")
  if (!list || !row || PHONE.matches) return
  const { top, bottom } = row.getBoundingClientRect()
  const box = list.getBoundingClientRect()
  const heading = 34 // the month sticks to the top
  if (top < box.top + heading) list.scrollTop -= box.top + heading - top
  else if (bottom > box.bottom - 8) list.scrollTop += bottom - box.bottom + 8
}

// ---- the map ---------------------------------------------------------------------------------

/** The dot nearest to a tap. They are too close together to each be as big as a fingertip. */
function dotNear({ clientX, clientY }: MouseEvent): SVGAElement | undefined {
  let nearest: SVGAElement | undefined
  let reach = 24
  for (const dot of document.querySelectorAll<SVGAElement>(".map a")) {
    const { x, y, width, height } = dot.getBoundingClientRect()
    const away = Math.hypot(x + width / 2 - clientX, y + height / 2 - clientY)
    if (away < reach) [nearest, reach] = [dot, away]
  }
  return nearest
}

// ---- events ----------------------------------------------------------------------------------

document.addEventListener("prenav", () => {
  const note = $(".note")
  if (note) positions.set(shownPath, note.scrollTop)
})

window.addEventListener("popstate", () => {
  goingBack = true
  if (window.location.pathname === shownPath) placeNote() // between headings of this page
})

document.addEventListener("nav", () => {
  if (!$(".window")) return
  shownPath = window.location.pathname
  if (document.body.dataset.slug === "index") setSize("split")
  else setSize(isFull() ? "full" : "split")
  syncTabs()
  placeNote()
  revealCurrent()
  search()
  // Browsers without the Navigation API keep both arrows on.
  const history = (window as { navigation?: { canGoBack: boolean; canGoForward: boolean } })
    .navigation
  $("[data-do=back]")?.toggleAttribute("disabled", history?.canGoBack === false)
  $("[data-do=forward]")?.toggleAttribute("disabled", history?.canGoForward === false)
})

document.addEventListener("click", (event) => {
  const target = event.target as Element | null
  const button = target?.closest<HTMLButtonElement>(".window button")
  if (button?.dataset.close) return closeTab(Number(button.dataset.close))
  switch (button?.dataset.do) {
    case "list":
      return togglePanel("list")
    case "links":
      return togglePanel("links")
    case "size":
      return setSize(isFull() ? "split" : "full")
    case "back":
      return window.history.back()
    case "forward":
      return window.history.forward()
  }

  const tapped = (event as PointerEvent).pointerType === "touch" && target?.closest(".map")
  const link =
    (tapped && dotNear(event)) ||
    target?.closest<HTMLAnchorElement | SVGAElement>(".window a, .intro a")
  if (!link || event.defaultPrevented || event.shiftKey || event.altKey) return
  const inMap = link instanceof SVGAElement
  const url = new URL(inMap ? link.href.baseVal : link.href, window.location.href)
  const newTab = (event.metaKey || event.ctrlKey) && !PHONE.matches
  const isPage = url.origin === window.location.origin && !/\.[a-z0-9]+$/i.test(url.pathname)
  // ⌘/Ctrl + click opens a tab in the window; the middle button still opens one in the browser.
  // The router doesn't see links inside the map, as they are SVG.
  if (!isPage || !window.spaNavigate || !(newTab || (inMap && !event.metaKey && !event.ctrlKey)))
    return
  event.preventDefault()
  openInNewTab = newTab
  window.spaNavigate(url)
})

document.addEventListener("input", (event) => {
  if ((event.target as Element).matches(".files input")) search()
})

// Pointing at a post anywhere in the window shows where it is on the map.
const pointAt = (event: Event) => {
  const name = $(".map-name")
  if (!name) return
  const slug = (event.target as Element | null)?.closest?.<HTMLElement>(".window [data-slug]")
    ?.dataset.slug
  let label = $(".window")?.dataset.title ?? ""
  for (const dot of document.querySelectorAll<SVGAElement>(".map a")) {
    const hot = dot.dataset.slug === slug
    dot.classList.toggle("hot", hot)
    if (hot) label = dot.getAttribute("aria-label") ?? label
  }
  name.textContent = label
}
document.addEventListener("pointerover", pointAt)
document.addEventListener("focusin", pointAt)

document.addEventListener("keydown", (event) => {
  const input = $<HTMLInputElement>(".files input")
  const target = event.target as HTMLElement
  if (!input || PHONE.matches) return
  const inFind = target === input
  const typing = target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
  const command = event.metaKey || event.ctrlKey

  if ((event.key === "/" && !typing && !command) || (event.key === "k" && command)) {
    event.preventDefault()
    togglePanel("list", true)
    input.focus()
    input.select()
  } else if (event.key === "Escape") {
    if (inFind && input.value) {
      input.value = ""
      search()
    } else if (!typing && isFull()) setSize("split")
  } else if (event.key === "Enter" && inFind) {
    $(".results:not([hidden]) a")?.click()
  } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && target.closest(".files")) {
    const rows = [...document.querySelectorAll<HTMLElement>(".files > :not([hidden]) a")]
    const at = rows.indexOf(target)
    const next = event.key === "ArrowDown" ? rows[at + 1] : at > 0 ? rows[at - 1] : input
    event.preventDefault()
    next?.focus()
  }
})
