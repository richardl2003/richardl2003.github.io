import { CustomOgImages } from "@quartz-community/og-image"
import { ElementContent } from "hast"
import { ComponentChildren, JSX } from "preact"
import { QuartzEmitterPlugin, QuartzEmitterPluginInstance } from "../types"
import { ProcessedContent, QuartzPluginData } from "../vfile"
import { GlobalConfiguration } from "../../cfg"
import { blockOf } from "../../components/transcludeScope"
import {
  GRAPH_HEIGHT,
  GRAPH_WIDTH,
  Site,
  dateOf,
  isNote,
  isPost,
  longDate,
  siteOf,
  textOf,
  titleOf,
} from "../../util/site"

type File = QuartzPluginData
type Card = { cfg: GlobalConfiguration; site: Site; page: File; description: string }

// --page, --box and --dot in styles/custom.scss; the other colours are in quartz.config.yaml
const PAGE = "#dfe3dd"
const BOX = "#f3f5f1"
const DOT = "#a9aea6"

const GAP = 20
const BAR = 68

/**
 * The image shown when a link to the site is shared: a small version of the site itself. The home
 * page's has the introduction beside the window, any other page's is the window with that page in
 * it. Drawn by the og-image plugin; quartz.ts puts this in its place.
 *
 * Its images are drawn with Satori, which knows only part of CSS (flexbox, no classes), and are
 * cached only if they contain no components. So the parts below are called as functions.
 */
export const LinkPreviews: QuartzEmitterPlugin = () => {
  let site: Site
  const plugin = CustomOgImages({
    // sharper than the plugin's WebP, and read by more apps
    imageFormat: "jpeg",
    defaultDescription: "",
    imageStructure: ({ cfg, description, fileData }) => {
      const page = fileData as File
      const card = { cfg: cfg as GlobalConfiguration, site, page, description }
      return page.slug === "index" ? homeCard(card) : pageCard(card)
    },
  }) as unknown as QuartzEmitterPluginInstance

  const readSite = (content: ProcessedContent[]) => {
    site = siteOf(content.map(([, file]) => file.data))
  }
  return {
    ...plugin,
    emit(ctx, content, resources) {
      readSite(content)
      return plugin.emit(ctx, content, resources)
    },
    partialEmit(ctx, content, resources, changes) {
      readSite(content)
      return plugin.partialEmit!(ctx, content, resources, changes)
    },
    // Pages without a note, such as tags, have an image too, but the plugin gives them (and "page
    // not found") the Quartz logo.
    externalResources(ctx) {
      const resources = plugin.externalResources?.(ctx)
      return {
        ...resources,
        additionalHead: resources?.additionalHead?.map((tags) =>
          typeof tags !== "function"
            ? tags
            : ({ slug, filePath, relativePath, frontmatter }: File) =>
                tags(
                  slug === "404"
                    ? ({ slug: "index", filePath: "index.md" } as File)
                    : ({ slug, filePath: filePath ?? slug, relativePath, frontmatter } as File),
                ),
        ),
      }
    },
  }
}

function homeCard({ cfg, site, page, description }: Card): JSX.Element {
  const colors = cfg.theme.colors.lightMode
  const greeting = page.htmlAst?.children
    .map((node) => blockOf(node as ElementContent))
    .find((node) => node.type === "element" && /^h[1-6]$/.test(node.tagName))
  return frame(cfg, [
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: 500,
        padding: "46px 44px 44px 48px",
        borderRadius: 28,
        backgroundColor: BOX,
      }}
    >
      {heading(cfg, greeting ? textOf(greeting).trim() : titleOf(page), 72)}
      {paragraph(description, colors.darkgray)}
      <div style={{ display: "flex", marginTop: "auto", fontSize: 30, color: colors.secondary }}>
        {cfg.baseUrl}
      </div>
    </div>,
    windowBox(
      cfg,
      site.posts[0] ? titleOf(site.posts[0]) : cfg.pageTitle,
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center" }}>
        {map(cfg, site, site.posts[0], 580)}
      </div>,
    ),
  ])
}

function pageCard({ cfg, site, page, description }: Card): JSX.Element {
  const colors = cfg.theme.colors.lightMode
  const title = titleOf(page)
  const date = isPost(page.slug) ? dateOf(page) : undefined
  return frame(cfg, [
    windowBox(
      cfg,
      cfg.pageTitle,
      <div style={{ display: "flex", flex: 1 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            padding: "42px 40px 44px 52px",
          }}
        >
          {heading(cfg, title, title.length > 40 ? 52 : 60)}
          {paragraph(description, colors.darkgray)}
          <div style={{ display: "flex", marginTop: "auto", fontSize: 30, color: colors.gray }}>
            {date ? longDate(date) : cfg.baseUrl}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 440,
            borderLeft: `2px solid ${colors.lightgray}`,
          }}
        >
          {map(cfg, site, page, 400)}
        </div>
      </div>,
    ),
  ])
}

function frame(cfg: GlobalConfiguration, children: ComponentChildren): JSX.Element {
  return (
    <div
      style={{
        display: "flex",
        gap: GAP,
        width: "100%",
        height: "100%",
        padding: GAP,
        backgroundColor: PAGE,
        fontFamily: fontName(cfg.theme.typography.body),
      }}
    >
      {children}
    </div>
  )
}

function windowBox(cfg: GlobalConfiguration, tab: string, content: JSX.Element): JSX.Element {
  const colors = cfg.theme.colors.lightMode
  const icon = (path: string) => (
    <svg
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke={colors.gray}
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={path} />
    </svg>
  )
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        borderRadius: 28,
        overflow: "hidden",
        backgroundColor: colors.light,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          height: BAR,
          padding: "0 24px",
          borderBottom: `2px solid ${colors.lightgray}`,
          backgroundColor: BOX,
        }}
      >
        <div style={{ display: "flex", gap: 16, height: BAR, alignItems: "center" }}>
          {icon(
            "M5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11A2.5 2.5 0 0 1 5.5 4zM9 4v16",
          )}
          {icon("M19 12H5m6-6l-6 6 6 6")}
          {icon("M5 12h14m-6-6l6 6-6 6")}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: BAR - 12,
            marginLeft: 24,
            marginBottom: -2,
            padding: "0 28px",
            border: `2px solid ${colors.lightgray}`,
            borderBottom: `2px solid ${colors.light}`,
            borderRadius: "12px 12px 0 0",
            backgroundColor: colors.light,
            fontSize: 26,
            color: colors.darkgray,
          }}
        >
          {tab}
        </div>
      </div>
      {content}
    </div>
  )
}

/** The map from the links panel, with `page` and what it links to picked out. */
function map(cfg: GlobalConfiguration, site: Site, page: File | undefined, width: number) {
  const colors = cfg.theme.colors.lightMode
  const { nodes, edges } = site.graph
  const here = page && (isPost(page.slug) || isNote(page.slug)) ? page : undefined
  const near = new Set(here ? [...site.linkedFrom(here), ...site.linksTo(here)] : [])
  return (
    <svg
      width={width}
      height={(width * GRAPH_HEIGHT) / GRAPH_WIDTH}
      viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
    >
      {edges.map(([a, b]) => {
        const lit = a.file === here || b.file === here
        return (
          <line
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={lit ? colors.secondary : colors.lightgray}
            stroke-width={lit ? 1.6 : 1.2}
          />
        )
      })}
      {nodes.map(({ file, x, y, links }) => (
        <circle
          cx={x}
          cy={y}
          r={4 + Math.min(3, links / 2)}
          fill={file === here ? colors.dark : near.has(file) ? colors.secondary : DOT}
        />
      ))}
    </svg>
  )
}

function heading(cfg: GlobalConfiguration, text: string, size: number): JSX.Element {
  return (
    <div
      style={{
        ...clamp(3),
        fontFamily: fontName(cfg.theme.typography.header),
        fontSize: size,
        fontWeight: 700,
        lineHeight: 1.25, // any less cuts off the tail of a "y"
        letterSpacing: "-0.025em",
        color: cfg.theme.colors.lightMode.dark,
      }}
    >
      {text}
    </div>
  )
}

function paragraph(text: string, color: string): JSX.Element | null {
  if (!text) return null
  return (
    <div style={{ ...clamp(4), marginTop: 18, fontSize: 36, lineHeight: 1.36, color }}>{text}</div>
  )
}

const clamp = (lines: number) =>
  ({
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: lines,
    overflow: "hidden",
    textOverflow: "ellipsis",
  }) as const

const fontName = (font: string | { name: string }) => (typeof font === "string" ? font : font.name)
