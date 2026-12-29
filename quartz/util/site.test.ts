import test, { describe } from "node:test"
import assert from "node:assert"
import { Root } from "hast"
import { fromHtml } from "hast-util-from-html"
import { toHtml } from "hast-util-to-html"
import { QuartzPluginData } from "../plugins/vfile"
import {
  buildSite,
  creatorOf,
  dressList,
  hasEntries,
  layoutGraph,
  mentionOf,
  openingOf,
} from "./site"

const html = (value: string): Root => fromHtml(value, { fragment: true })

function page(slug: string, options: Record<string, unknown> = {}): QuartzPluginData {
  const { date, links = [], body = "", ...frontmatter } = options
  return {
    slug,
    links,
    htmlAst: html(body as string),
    defaultDateType: "modified",
    dates: date ? { modified: new Date(`${date}T00:00:00`) } : undefined,
    frontmatter: { title: slug, tags: [], ...frontmatter },
  } as unknown as QuartzPluginData
}

describe("buildSite", () => {
  const older = page("writing/older", { date: "2026-01-01", starred: true })
  const newer = page("writing/newer", { date: "2026-02-01", links: ["writing/older", "ideas"] })
  const note = page("library/notes/a-book", { date: "2026-03-01", links: ["writing/older"] })
  const books = page("library/books", { order: 2, links: ["library/notes/a-book"] })
  const movies = page("library/movies", { order: 1 })
  const site = buildSite([page("index"), page("writing/index"), older, newer, note, books, movies])

  test("sorts posts newest first and leaves other pages out", () => {
    assert.deepStrictEqual(site.posts, [newer, older])
    assert.deepStrictEqual(site.starred, [older])
  })

  test("sorts library lists by their order, and finds a note's list", () => {
    assert.deepStrictEqual(site.lists, [movies, books])
    assert.strictEqual(site.listOf(note), books)
  })

  test("follows links both ways, between posts and notes only", () => {
    assert.deepStrictEqual(site.linksTo(newer), [older])
    assert.deepStrictEqual(site.linkedFrom(older), [newer, note])
    assert.strictEqual(site.graph.nodes.length, 3)
    assert.strictEqual(site.graph.edges.length, 2)
  })

  test("leaves out unlisted pages", () => {
    const hidden = { ...page("writing/hidden"), unlisted: true } as QuartzPluginData
    assert.deepStrictEqual(buildSite([hidden]).posts, [])
  })
})

test("layoutGraph gives the same spots every time, inside the map", () => {
  const ids = ["a", "b", "c", "d"]
  const spots = layoutGraph(ids, [["a", "b"]])
  assert.deepStrictEqual([...layoutGraph([...ids], [["a", "b"]])], [...spots])
  for (const { x, y } of spots.values()) assert.ok(x >= 14 && x <= 226 && y >= 14 && y <= 146)
  assert.deepStrictEqual(layoutGraph(["only"], []).get("only"), { x: 120, y: 80 })
  assert.strictEqual(layoutGraph([], []).size, 0)
})

test("mentionOf finds the sentence around a link", () => {
  const target = page("writing/older")
  const link = `<a class="internal" data-slug="writing/older">that post</a>`
  const source = page("writing/newer", {
    body: `<p>First sentence. I said this in <em>${link}</em> before. Last one.</p>`,
  })
  assert.strictEqual(mentionOf(source, target), "I said this in that post before.")
  assert.strictEqual(mentionOf(target, source), undefined)
})

test("openingOf stops at the end of a sentence, not at Dr.", () => {
  const long = "word ".repeat(45).trim()
  const post = page("writing/post", { body: `<p>I read a book. As Dr. Someone says, ${long}.</p>` })
  assert.strictEqual(openingOf(post), "I read a book.")
  assert.strictEqual(openingOf(page("writing/empty")), "")
})

describe("library lists", () => {
  test("are empty until they have an entry", () => {
    assert.strictEqual(hasEntries(html("<h2>2027</h2>")), false)
    assert.strictEqual(hasEntries(html("<h2>2027</h2><ul><li> </li></ul>")), false)
    assert.strictEqual(hasEntries(html("<div><ul><li>A book</li></ul></div>")), true)
  })

  const dressed = (value: string) => {
    const root = html(value)
    dressList(root)
    return toHtml(root)
  }

  test("drop headings with nothing under them", () => {
    assert.strictEqual(
      dressed("<h2>Want to read</h2>\n<h2>2027</h2>\n<ul><li>A</li></ul>\n<h2>2026</h2>"),
      "<h2>2027</h2><ul><li>A</li></ul>",
    )
    assert.strictEqual(
      dressed("<h2>Read</h2><h3>2027</h3><ul><li>A</li></ul>"),
      "<h2>Read</h2><h3>2027</h3><ul><li>A</li></ul>",
    )
  })

  test("grey the author, after the last by, and mark a note at the end", () => {
    assert.strictEqual(
      dressed(`<ul><li>Stand by Me by Someone <a class="internal" href="n">My note</a></li></ul>`),
      `<ul><li>Stand by Me <span class="entry-by">by Someone </span>` +
        `<a class="internal entry-note" href="n">My note</a></li></ul>`,
    )
    assert.strictEqual(
      dressed(`<ul><li><a class="internal" href="n">Linked title</a> by Someone</li></ul>`),
      `<ul><li><a class="internal" href="n">Linked title</a> ` +
        `<span class="entry-by">by Someone</span></li></ul>`,
    )
  })
})

test("creatorOf reads the properties the vault's templates use", () => {
  assert.strictEqual(creatorOf(page("n", { author: ["[[Ann Author]]", "Bo"] })), "Ann Author, Bo")
  assert.strictEqual(creatorOf(page("n", { author: [], show: "[[pod|The Show]]" })), "The Show")
  assert.strictEqual(creatorOf(page("n", { author: null })), undefined)
})
