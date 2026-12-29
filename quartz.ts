import CommentsThemeSync from "./quartz/components/CommentsThemeSync"
import WindowScript from "./quartz/components/WindowScript"
import { WindowFrame } from "./quartz/components/frames/WindowFrame"
import { frameRegistry } from "./quartz/components/frames/registry"
import { registerCondition } from "./quartz/plugins/loader/conditions"
import { LinkPreviews } from "./quartz/plugins/emitters/linkPreviews"
import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import { Element, RootContent } from "hast"
import { visit } from "unist-util-visit"
import { FullSlug, normalizeHastElement } from "./quartz/util/path"
import { dressList, hasEntries, isList, isPost, siteOf } from "./quartz/util/site"

// Before the config loads, so `template: window` in quartz.config.yaml resolves.
frameRegistry.register(WindowFrame.name, WindowFrame, "quartz.ts")
registerCondition("is-post", ({ fileData }) => isPost(fileData.slug))

const config = await loadQuartzConfig()

// A library list goes live with its first entry.
config.plugins.filters.push({
  name: "EmptyLibraryLists",
  shouldPublish: (_ctx, [tree, file]) => !isList(file.data.slug) || hasEntries(tree),
})

config.plugins.transformers.push({
  name: "WindowContent",
  renderTransforms: () => ({
    before: [
      // The home page shows the newest post; its own text is the introduction beside the window.
      (root, slug, { allFiles }) => {
        const newest = siteOf(allFiles).posts[0]
        if (slug !== "index" || !newest?.htmlAst) return
        root.children = newest.htmlAst.children.map(
          (node) =>
            normalizeHastElement(node as Element, slug as FullSlug, newest.slug!) as RootContent,
        )
      },
      (root, slug) => {
        if (isList(slug)) dressList(root)
      },
      // Videos load when scrolled to, not with the page: each YouTube embed is over 1 MB.
      (root) =>
        visit(root, "element", (node) => {
          if (node.tagName === "iframe") node.properties.loading = "lazy"
        }),
    ],
  }),
})

// The image shown when a link to the site is shared, in the site's own look.
config.plugins.emitters = config.plugins.emitters.map((emitter) =>
  emitter.name === "CustomOgImages" ? LinkPreviews() : emitter,
)
export default config

const base = await loadQuartzLayout()
export const layout = await loadQuartzLayout({
  defaults: {
    afterBody: [...(base.defaults.afterBody ?? []), CommentsThemeSync(), WindowScript()],
  },
})
