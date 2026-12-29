import { Element, ElementContent, Root, RootContent } from "hast"
import { ComponentChildren } from "preact"
import { PageFrame, PageFrameProps } from "./types"
import { QuartzPluginData } from "../../plugins/vfile"
import { htmlToJsx } from "../../util/jsx"
import { FilePath, FullSlug, normalizeHastElement, resolveRelative } from "../../util/path"
import {
  GRAPH_HEIGHT,
  GRAPH_WIDTH,
  Site,
  creatorOf,
  dateOf,
  isList,
  isNote,
  isPost,
  mentionOf,
  openingOf,
  siteOf,
  titleOf,
} from "../../util/site"

type File = QuartzPluginData

const STAR = "M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z"
const Icon = ({ children }: { children: ComponentChildren }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
)

const longDate = (date: Date) =>
  date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
const month = (date: Date) => date.toLocaleDateString("en-US", { year: "numeric", month: "long" })
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`

/**
 * Site-specific frame: a short introduction (`content/index.md`) beside a window onto the notes,
 * after a minimal Obsidian vault. The home page shows the newest post in the window. What goes
 * where comes from util/site.ts; the tabs, search and panel buttons are scripts/window.inline.ts;
 * the look is styles/custom.scss. Registered in quartz.ts.
 */
export const WindowFrame: PageFrame = {
  name: "window",
  slots: ["right", "afterBody", "footer"],
  render({ componentData, pageBody: Content, afterBody, right, footer }: PageFrameProps) {
    const { fileData, allFiles } = componentData
    const slug = fileData.slug!
    const site = siteOf(allFiles)
    const isHome = slug === "index"
    const shown = isHome ? (site.posts[0] ?? fileData) : fileData
    const to = (target: File) => resolveRelative(slug, target.slug!)
    const home = resolveRelative(slug, "index" as FullSlug)

    return (
      <>
        <section class="intro" aria-label="About">
          <Intro site={site} allFiles={allFiles} slug={slug} />
          {footer.map((FooterComponent) => (
            <FooterComponent {...componentData} />
          ))}
        </section>
        <div class="window" data-title={titleOf(shown)}>
          <div class="bar">
            <a class="bar-home" href={home}>
              {componentData.cfg.pageTitle}
            </a>
            <a class="bar-posts" href={`${home}#all-posts`}>
              All posts
            </a>
            <button type="button" data-do="list" aria-label="Toggle post list">
              <Icon>
                <rect x="3" y="4" width="18" height="16" rx="2.5" />
                <path d="M9 4v16" />
              </Icon>
            </button>
            <button type="button" data-do="back" aria-label="Back">
              <Icon>
                <path d="M19 12H5m6-6l-6 6 6 6" />
              </Icon>
            </button>
            <button type="button" data-do="forward" aria-label="Forward">
              <Icon>
                <path d="M5 12h14m-6-6l6 6-6 6" />
              </Icon>
            </button>
            <div class="tabs">
              <div class="tab" data-current>
                <span>{titleOf(shown)}</span>
              </div>
            </div>
            {right.map((BarComponent) => (
              <BarComponent {...componentData} />
            ))}
            <button type="button" data-do="size" aria-label="Expand window">
              <Icon>
                <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
              </Icon>
            </button>
            <button type="button" data-do="links" aria-label="Toggle links">
              <Icon>
                <rect x="3" y="4" width="18" height="16" rx="2.5" />
                <path d="M15 4v16" />
              </Icon>
            </button>
          </div>
          <Files site={site} slug={slug} shown={shown} to={to} />
          <main class="note" tabIndex={-1}>
            <NoteHeader site={site} shown={shown} isHome={isHome} to={to} />
            {slug === "starred" && <Starred site={site} to={to} />}
            <Content {...componentData} />
            {isHome && isPost(shown.slug) && (
              <p class="note-more">
                <a href={to(shown)}>Open this post to leave a comment</a>
              </p>
            )}
            {afterBody.map((BodyComponent) => (
              <BodyComponent {...componentData} />
            ))}
          </main>
          <Links site={site} shown={shown} to={to} />
        </div>
      </>
    )
  },
}

type To = (target: File) => string

/** `content/index.md`, plus a line for the library once it has something in it. */
function Intro({ site, allFiles, slug }: { site: Site; allFiles: File[]; slug: FullSlug }) {
  const home = allFiles.find((f) => f.slug === "index")
  if (!home?.htmlAst) return null
  const tree: Root = {
    type: "root",
    children: home.htmlAst.children.map(
      (node) => normalizeHastElement(node as Element, slug, "index" as FullSlug) as RootContent,
    ),
  }
  withoutPreviews(tree)
  if (site.lists.length > 0) lastList(tree)?.children.push(libraryLine(site.lists, slug))
  return <div class="intro-text">{htmlToJsx("index.md" as FilePath, tree)}</div>
}

/** The introduction's links open right beside it, so they don't need a preview on hover. */
function withoutPreviews(node: Root | Element): void {
  for (const child of node.children) {
    if (child.type !== "element") continue
    if (child.tagName === "a") child.properties["data-no-popover"] = "true"
    withoutPreviews(child)
  }
}

function lastList(node: Root | Element): Element | undefined {
  for (const child of [...node.children].reverse()) {
    if (child.type !== "element") continue
    const found = child.tagName === "ul" ? child : lastList(child)
    if (found) return found
  }
}

/** "My library of books, podcasts and movies", each word a link to its list. */
function libraryLine(lists: File[], slug: FullSlug): Element {
  const children: ElementContent[] = [{ type: "text", value: "My library of " }]
  lists.forEach((list, i) => {
    if (i > 0) children.push({ type: "text", value: i === lists.length - 1 ? " and " : ", " })
    children.push({
      type: "element",
      tagName: "a",
      properties: { href: resolveRelative(slug, list.slug!) },
      children: [{ type: "text", value: titleOf(list).toLowerCase() }],
    })
  })
  return { type: "element", tagName: "li", properties: {}, children }
}

function Files({ site, slug, shown, to }: { site: Site; slug: FullSlug; shown: File; to: To }) {
  const places = [
    site.starred.length > 0 && {
      title: "Starred writing",
      href: resolveRelative(slug, "starred" as FullSlug),
      current: slug === "starred",
      count: site.starred.length,
      icon: <path d={STAR} />,
    },
    site.lists.length > 0 && {
      title: "Library",
      href: to(site.lists[0]),
      current: isList(slug) || isNote(slug),
      count: undefined,
      icon: <path d="M5 4v16M9.5 4v16M14 4.6l4.6 15" />,
    },
    {
      title: "Ideas",
      href: resolveRelative(slug, "ideas" as FullSlug),
      current: slug === "ideas",
      count: undefined,
      icon: <path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.5 10.9V15h7v-1.1A6 6 0 0 0 12 3z" />,
    },
  ].filter((place) => !!place)

  const months = Map.groupBy(site.posts, (post) => {
    const date = dateOf(post)
    return date ? month(date) : "Undated"
  })

  return (
    <nav class="files" id="all-posts" aria-label="Posts">
      <input
        type="search"
        placeholder="Search"
        aria-label="Search all posts"
        autocomplete="off"
        spellcheck={false}
      />
      <div class="results" hidden />
      <div class="list">
        <ul class="places">
          {places.map((place) => (
            <li>
              <a href={place.href} aria-current={place.current ? "page" : undefined}>
                <Icon>{place.icon}</Icon>
                {place.title}
                {place.count && <span>{place.count}</span>}
              </a>
            </li>
          ))}
        </ul>
        {[...months].map(([name, posts]) => (
          <>
            <h2>{name}</h2>
            <ul>
              {posts.map((post) => (
                <li>
                  <a
                    href={to(post)}
                    data-slug={post.slug}
                    aria-current={
                      post.slug === slug ? "page" : post.slug === shown.slug ? "true" : undefined
                    }
                  >
                    <b>
                      {titleOf(post)}
                      {site.starred.includes(post) && (
                        <svg viewBox="0 0 24 24" role="img" aria-label="Starred">
                          <path d={STAR} />
                        </svg>
                      )}
                    </b>
                    <span>{post.frontmatter?.description ?? openingOf(post)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        ))}
      </div>
    </nav>
  )
}

function NoteHeader(props: { site: Site; shown: File; isHome: boolean; to: To }) {
  const { site, shown, isHome, to } = props
  const list = isList(shown.slug) ? shown : isNote(shown.slug) ? site.listOf(shown) : undefined
  const title = titleOf(shown)
  const date = dateOf(shown)
  const url = shown.frontmatter?.url

  let meta: ComponentChildren
  if (isPost(shown.slug) && date) {
    meta = <time datetime={date.toISOString()}>{longDate(date)}</time>
  } else if (isNote(shown.slug)) {
    const finished = finishedOn(shown)
    const about = [creatorOf(shown), finished && month(finished)].filter(Boolean).join(", ")
    meta = (
      <>
        {about}
        {typeof url === "string" && url && (
          <>
            {about && ". "}
            <a href={url}>Go to the original</a>
          </>
        )}
      </>
    )
  } else if (shown.slug === "starred") {
    meta = count(site.starred.length, "post")
  }

  return (
    <>
      {(list || isNote(shown.slug)) && (
        <nav class="lists" aria-label="Library">
          {site.lists.map((other) => (
            <a href={to(other)} aria-current={other === list ? "page" : undefined}>
              {titleOf(other)}
            </a>
          ))}
        </nav>
      )}
      <header class="note-header popover-hint">
        <h1>{isHome ? <a href={to(shown)}>{title}</a> : title}</h1>
        {meta && <p class="note-meta">{meta}</p>}
      </header>
    </>
  )
}

/** A library note's `last` (when it was last read, watched, …), else its `date`. */
function finishedOn(note: File): Date | undefined {
  const last = note.frontmatter?.last
  if (typeof last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(last)) return new Date(`${last}T00:00`)
  return note.frontmatter?.date ? dateOf(note) : undefined
}

function Starred({ site, to }: { site: Site; to: To }) {
  return (
    <ul class="rows">
      {site.starred.map((post) => {
        const date = dateOf(post)
        return (
          <li data-slug={post.slug}>
            <h2>
              <a href={to(post)}>{titleOf(post)}</a>
            </h2>
            <p>{openingOf(post)}</p>
            {date && (
              <p class="note-meta">
                <time datetime={date.toISOString()}>{longDate(date)}</time>
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** The right panel: a map of the posts and notes with this one on it, then its links as a list. */
function Links({ site, shown, to }: { site: Site; shown: File; to: To }) {
  const unique = (files: File[]) => [...new Set(files)]
  let from: File[] = []
  let targets: File[]
  let heading = "Links to"
  if (shown.slug === "starred") {
    targets = site.starred
    heading = "Posts here"
  } else if (isList(shown.slug)) {
    // the posts its notes link to
    targets = unique(site.linksTo(shown).flatMap((note) => site.linksTo(note))).filter((f) =>
      isPost(f.slug),
    )
    heading = "Linked from these notes"
  } else {
    from = site.linkedFrom(shown)
    targets = site.linksTo(shown)
  }
  const near = new Set([...from, ...targets])
  const inGraph = isPost(shown.slug) || isNote(shown.slug)

  const row = (file: File, mention?: string) => (
    <li>
      <a href={to(file)} data-slug={file.slug}>
        <b>{titleOf(file)}</b>
        {mention && <span>{mention}</span>}
      </a>
    </li>
  )

  return (
    <aside class="links" aria-label="Links">
      <svg
        class="map"
        viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
        role="group"
        aria-label="How the posts link together"
      >
        {site.graph.edges.map(([a, b]) => (
          <line
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            class={a.file === shown || b.file === shown ? "near" : undefined}
          />
        ))}
        {site.graph.nodes.map(({ file, x, y, links }) => (
          <a
            href={to(file)}
            data-slug={file.slug}
            aria-label={titleOf(file)}
            class={file === shown ? "here" : near.has(file) ? "near" : undefined}
          >
            <circle cx={x} cy={y} r="11" fill="transparent" />
            <circle class="dot" cx={x} cy={y} r={4 + Math.min(3, links / 2)} />
          </a>
        ))}
      </svg>
      <p class="map-name">{titleOf(shown)}</p>
      {from.length > 0 && (
        <>
          <h2>Linked from</h2>
          <ul>{from.map((file) => row(file, mentionOf(file, shown)))}</ul>
        </>
      )}
      {targets.length > 0 && (
        <>
          <h2>{heading}</h2>
          <ul>{targets.map((file) => row(file))}</ul>
        </>
      )}
      {inGraph && near.size === 0 && <p class="links-none">No links to or from this post yet.</p>}
    </aside>
  )
}
