import fs from "node:fs/promises"
import path from "node:path"
import { Root } from "hast"
import { toHtml } from "hast-util-to-html"
import { GlobalConfiguration } from "../quartz/cfg"
import { ContentIndexMap, generateRSSFeed } from "../quartz/plugins/builtins/contentIndex"
import { QuartzEmitterPluginInstance } from "../quartz/plugins/types"
import { ProcessedContent } from "../quartz/plugins/vfile"
import { BuildCtx } from "../quartz/util/ctx"
import { escapeHTML } from "../quartz/util/escape"
import { FilePath, FullSlug, joinSegments, simplifySlug } from "../quartz/util/path"
import { isWritingSlug } from "./pageUtils"

const FEED_LIMIT = 10

function generateUpdatesFeed(cfg: GlobalConfiguration, index: ContentIndexMap): string {
  const base = cfg.baseUrl ?? ""
  const items = [...index]
    .filter(([slug]) => slug.startsWith("updates/") && isWritingSlug(slug))
    .sort(([, a], [, b]) => b.date!.getTime() - a.date!.getTime())
    .slice(0, FEED_LIMIT)
    .map(([slug, content]) => {
      const url = `https://${joinSegments(base, encodeURI(simplifySlug(slug)))}`
      return `<item>
    <title>${escapeHTML(content.title)}</title>
    <link>${url}</link>
    <guid>${url}</guid>
    <description><![CDATA[ ${content.richContent} ]]></description>
    <pubDate>${content.date!.toUTCString()}</pubDate>
  </item>`
    })
    .join("")

  return `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0">
    <channel>
      <title>${escapeHTML(cfg.pageTitle)} - Weekly Updates</title>
      <link>https://${joinSegments(base, "updates")}</link>
      <description>Weekly updates from ${escapeHTML(cfg.pageTitle)}</description>
      <generator>Quartz -- quartz.jzhao.xyz</generator>
      ${items}
    </channel>
  </rss>`
}

async function emitFeeds(ctx: BuildCtx, content: ProcessedContent[]): Promise<FilePath[]> {
  const cfg = ctx.cfg.configuration
  const trees = new Map(content.map(([tree, file]) => [file.data.slug as FullSlug, tree as Root]))
  // Quartz's own full-HTML option escapes the markup inside CDATA, which readers show as literal
  // tags, so the feeds carry the raw HTML instead.
  const index: ContentIndexMap = new Map()
  for (const [slug, entry] of ctx.contentIndex as ContentIndexMap) {
    const html = toHtml(trees.get(slug)!, { allowDangerousHtml: true })
    index.set(slug, { ...entry, richContent: html.replaceAll("]]>", "]]]]><![CDATA[>") })
  }

  const feeds = {
    "index.xml": generateRSSFeed(cfg, index, FEED_LIMIT),
    "updates.xml": generateUpdatesFeed(cfg, index),
  }
  return Promise.all(
    Object.entries(feeds).map(async ([name, xml]) => {
      const file = path.join(ctx.argv.output, name) as FilePath
      await fs.writeFile(file, xml)
      return file
    }),
  )
}

/** Emits `/index.xml` (everything) and `/updates.xml` (weekly updates only), with full HTML. */
export const Feeds = (): QuartzEmitterPluginInstance => ({
  name: "SiteFeeds",
  emit: emitFeeds,
  partialEmit: emitFeeds,
  externalResources: (ctx) => ({
    additionalHead: [
      <link
        rel="alternate"
        type="application/rss+xml"
        title="RSS Feed"
        href={`https://${ctx.cfg.configuration.baseUrl}/index.xml`}
      />,
    ],
  }),
})
