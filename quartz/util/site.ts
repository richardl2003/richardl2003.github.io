import { Element, ElementContent, Root, RootContent } from "hast"
import { QuartzPluginData } from "../plugins/vfile"
import { blockOf } from "../components/transcludeScope"
import { realDate } from "./dates"
import { simplifySlug, SimpleSlug, FullSlug } from "./path"

/**
 * What the window (components/frames/WindowFrame.tsx) shows, worked out from the notes themselves:
 *
 * - posts: everything in `content/writing/`, newest first; `starred: true` puts one under Starred
 * - lists: every file directly in `content/library/` (books, movies, …), by its `order` property
 * - notes: `content/library/notes/`, one per book, episode, … worth writing about
 *
 * How to add to any of them is in WRITING.md.
 */

type File = QuartzPluginData

export const isPost = (slug?: string) => !!slug?.startsWith("writing/") && slug !== "writing/index"
export const isNote = (slug?: string) =>
  !!slug?.startsWith("library/notes/") && !slug.endsWith("/index")
export const isList = (slug?: string) => !!slug && /^library\/(?!index$)[^/]+$/.test(slug)

export const titleOf = (file: File) => file.frontmatter?.title ?? file.slug ?? ""
export const dateOf = (file: File) => realDate(file, file.defaultDateType as string | undefined)
export const longDate = (date: Date) =>
  date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
const time = (file: File) => dateOf(file)?.getTime() ?? 0
const simple = (file: File) => simplifySlug(file.slug as FullSlug)

export interface GraphNode {
  file: File
  x: number
  y: number
  links: number
}

export interface Site {
  posts: File[]
  starred: File[]
  lists: File[]
  /** The pages this one links to, and those linking to it: posts and library notes only. */
  linksTo(file: File): File[]
  linkedFrom(file: File): File[]
  /** The library list a note belongs to: the first one linking to it. */
  listOf(note: File): File | undefined
  graph: { nodes: GraphNode[]; edges: [GraphNode, GraphNode][] }
}

const sites = new WeakMap<File[], Site>()

export function siteOf(allFiles: File[]): Site {
  let site = sites.get(allFiles)
  if (!site) sites.set(allFiles, (site = buildSite(allFiles)))
  return site
}

export function buildSite(allFiles: File[]): Site {
  const files = allFiles.filter((f) => f.slug && f.unlisted !== true)
  const newestFirst = (a: File, b: File) =>
    time(b) - time(a) || titleOf(a).localeCompare(titleOf(b))
  const posts = files.filter((f) => isPost(f.slug)).sort(newestFirst)
  const notes = files.filter((f) => isNote(f.slug)).sort(newestFirst)
  const order = (f: File) => Number(f.frontmatter?.order ?? Infinity)
  const lists = files
    .filter((f) => isList(f.slug))
    .sort((a, b) => order(a) - order(b) || titleOf(a).localeCompare(titleOf(b)))

  const pages = [...posts, ...notes]
  const bySlug = new Map(pages.map((f) => [simple(f), f]))
  const targets = (file: File) => {
    const found = ((file.links ?? []) as SimpleSlug[]).map((slug) => bySlug.get(slug))
    return [...new Set(found)].filter((f): f is File => !!f && f !== file)
  }
  const to = new Map(pages.map((f) => [f, targets(f)]))
  const from = new Map(pages.map((f) => [f, pages.filter((g) => to.get(g)!.includes(f))]))

  const pairs = pages.flatMap((a, i) =>
    pages
      .slice(i + 1)
      .flatMap((b): [File, File][] =>
        to.get(a)!.includes(b) || to.get(b)!.includes(a) ? [[a, b]] : [],
      ),
  )
  const spots = layoutGraph(
    pages.map((f) => f.slug!),
    pairs.map(([a, b]) => [a.slug!, b.slug!]),
  )
  const nodes = new Map(
    pages.map((file) => [
      file,
      {
        file,
        ...spots.get(file.slug!)!,
        links: pairs.filter((pair) => pair.includes(file)).length,
      },
    ]),
  )

  return {
    posts,
    starred: posts.filter((f) => f.frontmatter?.starred === true),
    lists,
    linksTo: (file) => to.get(file) ?? targets(file),
    linkedFrom: (file) => from.get(file) ?? [],
    listOf: (note) => lists.find((list) => targets(list).includes(note)),
    graph: {
      nodes: [...nodes.values()],
      edges: pairs.map(([a, b]) => [nodes.get(a)!, nodes.get(b)!]),
    },
  }
}

export const GRAPH_WIDTH = 240
export const GRAPH_HEIGHT = 160
const GRAPH_MARGIN = 14

/** A repeatable stand-in for Math.random, so the graph looks the same on every page. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Spot = { x: number; y: number }
const layouts = new Map<string, Map<string, Spot>>()

/**
 * Where each dot of the graph goes: linked ones pull together, all others push apart. Tries a few
 * starting points and keeps the one whose closest two dots are furthest apart.
 */
export function layoutGraph(ids: string[], edges: [string, string][]): Map<string, Spot> {
  const key = JSON.stringify([ids, edges])
  const known = layouts.get(key)
  if (known) return known

  const index = new Map(ids.map((id, i) => [id, i]))
  const links = edges.map(([a, b]) => [index.get(a)!, index.get(b)!])
  const attempts = ids.length > 80 ? 2 : 12
  let best: { gap: number; spots: Spot[] } | undefined
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const random = seeded(attempt)
    const dots = ids.map(() => ({ x: random() * 2 - 1, y: random() * 2 - 1 }))
    const steps = 700
    for (let step = 0; step < steps; step++) {
      const force = dots.map((d) => ({ x: -0.035 * d.x, y: -0.06 * d.y }))
      const push = (a: number, b: number, strength: (r2: number) => number) => {
        const dx = dots[a].x - dots[b].x
        const dy = dots[a].y - dots[b].y
        const s = strength(dx * dx + dy * dy + 0.002)
        force[a].x += s * dx
        force[a].y += s * dy
        force[b].x -= s * dx
        force[b].y -= s * dy
      }
      for (let a = 0; a < dots.length; a++) {
        for (let b = a + 1; b < dots.length; b++) push(a, b, (r2) => 0.022 / r2)
      }
      for (const [a, b] of links) push(a, b, () => -0.11)
      const speed = 0.35 * (1 - step / (steps + 100))
      dots.forEach((d, i) => {
        d.x += speed * force[i].x
        d.y += speed * force[i].y
      })
    }
    const fit = (axis: "x" | "y", size: number) => {
      const values = dots.map((d) => d[axis])
      const min = Math.min(...values)
      const range = Math.max(...values) - min
      return (d: Spot) =>
        range === 0
          ? size / 2
          : Math.round(GRAPH_MARGIN + ((d[axis] - min) / range) * (size - 2 * GRAPH_MARGIN))
    }
    const [x, y] = [fit("x", GRAPH_WIDTH), fit("y", GRAPH_HEIGHT)]
    const spots = dots.map((d) => ({ x: x(d), y: y(d) }))
    let gap = Infinity
    spots.forEach((a, i) =>
      spots.slice(i + 1).forEach((b) => (gap = Math.min(gap, Math.hypot(a.x - b.x, a.y - b.y)))),
    )
    if (!best || gap > best.gap) best = { gap, spots }
  }

  const result = new Map(ids.map((id, i) => [id, best!.spots[i]]))
  layouts.set(key, result)
  return result
}

export const textOf = (node: Root | RootContent | ElementContent): string =>
  node.type === "text" ? node.value : "children" in node ? node.children.map(textOf).join("") : ""

const isElement = (node: RootContent | ElementContent | undefined): node is Element =>
  node?.type === "element"
const isInternalLink = (node: ElementContent | undefined): node is Element =>
  isElement(node) &&
  node.tagName === "a" &&
  ((node.properties.className ?? []) as string[]).includes("internal")

/** A text's sentences, each with the space after it. "Dr. Kennedy" doesn't end one. */
export function sentencesOf(text: string): string[] {
  const sentences: string[] = []
  for (const { segment } of new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)) {
    const last = sentences.at(-1)
    if (last && /\b(Dr|Mr|Mrs|Ms|St|vs|e\.g|i\.e)\.\s*$/.test(last)) {
      sentences[sentences.length - 1] = last + segment
    } else sentences.push(segment)
  }
  return sentences
}

/** The start of a post: its first paragraph, up to about 200 characters. */
export function openingOf(file: File): string {
  const paragraph = (nodes: (RootContent | ElementContent)[]): Element | undefined => {
    for (const node of nodes) {
      if (!isElement(node)) continue
      const found = node.tagName === "p" ? node : paragraph(node.children)
      if (found) return found
    }
  }
  const first = paragraph(file.htmlAst?.children ?? [])
  let start = ""
  for (const sentence of sentencesOf(first ? textOf(first) : "")) {
    if (start && start.length + sentence.length > 220) break
    start += sentence
  }
  return start.trim()
}

/** The sentence in which `file` links to `target`. */
export function mentionOf(file: File, target: File): string | undefined {
  const slug = simple(target)
  let sentence: string | undefined
  const visit = (node: RootContent | ElementContent, block?: Element) => {
    if (sentence !== undefined || !isElement(node)) return
    const linked = (node.properties["data-slug"] ?? node.properties.dataSlug) as string | undefined
    if (block && node.tagName === "a" && linked && simplifySlug(linked as FullSlug) === slug) {
      sentence = sentenceAround(block, node)
      return
    }
    const inner = /^(p|li|td|h[1-6])$/.test(node.tagName) ? node : block
    node.children.forEach((child) => visit(child, inner))
  }
  file.htmlAst?.children.forEach((child) => visit(child))
  return sentence
}

function sentenceAround(block: Element, link: Element): string {
  let text = ""
  let start = 0
  const read = (node: ElementContent) => {
    if (node === link) start = text.length
    if (node.type === "text") text += node.value
    else if (node.type === "element") node.children.forEach(read)
  }
  block.children.forEach(read)
  let end = 0
  const around = sentencesOf(text).find((sentence) => (end += sentence.length) > start)
  return (around ?? text).trim()
}

/** Whether a library list has anything in it yet; the site leaves out those that don't. */
export function hasEntries(node: Root | Element): boolean {
  return node.children.some(
    (child) =>
      isElement(child) &&
      (child.tagName === "li" ? textOf(child).trim() !== "" : hasEntries(child)),
  )
}

/**
 * Tidies a library list for display: drops headings with nothing under them, greys the "by …" or
 * "from …" of each entry, and marks a link to a note at the end of an entry (shown on the right).
 */
export function dressList(root: Root): void {
  const headingLevel = (node: RootContent) => {
    const block = blockOf(node as ElementContent)
    return isElement(block) && /^h[1-6]$/.test(block.tagName) ? Number(block.tagName[1]) : undefined
  }
  const isEmpty = (node: RootContent) =>
    headingLevel(node) === undefined && textOf(node).trim() === ""

  const kept: RootContent[] = []
  for (const node of [...root.children].reverse()) {
    if (isEmpty(node)) continue
    const level = headingLevel(node)
    const next = kept.at(-1)
    if (level !== undefined && (!next || (headingLevel(next) ?? Infinity) <= level)) continue
    kept.push(node)
  }
  root.children = kept.reverse()

  const visit = (node: RootContent | ElementContent) => {
    if (!isElement(node)) return
    if (node.tagName === "li") dressEntry(node)
    node.children.forEach(visit)
  }
  root.children.forEach(visit)
}

function dressEntry(entry: Element): void {
  const isBlank = (node: ElementContent) => node.type === "text" && node.value.trim() === ""
  // a list with blank lines between its entries wraps each in a paragraph
  const blocks = entry.children.filter((child) => !isBlank(child))
  const line = isElement(blocks[0]) && blocks[0].tagName === "p" ? blocks[0] : entry

  const parts = line.children.filter((child) => !isBlank(child))
  const last = parts.at(-1)
  if (parts.length > 1 && isInternalLink(last)) {
    last.properties.className = [...(last.properties.className as string[]), "entry-note"]
  }

  for (let i = line.children.length - 1; i >= 0; i--) {
    const child = line.children[i]
    if (child.type !== "text") continue
    const match = /^(.*)(\b(?:by|from) .*)$/s.exec(child.value)
    if (!match) continue
    const [, title, by] = match
    line.children.splice(
      i,
      1,
      { type: "text", value: title },
      {
        type: "element",
        tagName: "span",
        properties: { className: ["entry-by"] },
        children: [{ type: "text", value: by }],
      },
    )
    return
  }
}

/** Who made it: whichever of these properties a note has. Links and lists both work. */
const CREATORS = ["author", "show", "director", "channel", "by"]

export function creatorOf(note: File): string | undefined {
  const properties = (note.frontmatter ?? {}) as Record<string, unknown>
  for (const key of CREATORS) {
    const names = [properties[key]]
      .flat()
      .filter((name) => typeof name === "string")
      .map((name) => name.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").trim())
      .filter(Boolean)
    if (names.length > 0) return names.join(", ")
  }
}
