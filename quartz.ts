import { RecentNotes } from "@quartz-community/recent-notes/components"
import CommentsThemeSync from "./quartz/components/CommentsThemeSync"
import ConditionalRender from "./quartz/components/ConditionalRender"
import GraphHint from "./quartz/components/GraphHint"
import { ReadingFrame } from "./quartz/components/frames/ReadingFrame"
import { frameRegistry } from "./quartz/components/frames/registry"
import { QuartzComponent } from "./quartz/components/types"
import { registerCondition } from "./quartz/plugins/loader/conditions"
import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"

// Before the config loads, so `template: reading` in quartz.config.yaml resolves.
frameRegistry.register(ReadingFrame.name, ReadingFrame, "quartz.ts")

const isPost = (slug?: string) => !!slug?.startsWith("writing/") && slug !== "writing/index"
registerCondition("is-post", ({ fileData }) => isPost(fileData.slug))

const config = await loadQuartzConfig()
export default config

// Here rather than in quartz.config.yaml because `filter` is a function.
const recentWriting = RecentNotes({
  title: "Recent Writing",
  limit: 5,
  showTags: false,
  linkToMore: "writing/",
  filter: (f) => isPost(f.slug),
}) as QuartzComponent

const base = await loadQuartzLayout()
export const layout = await loadQuartzLayout({
  defaults: {
    afterBody: [
      ConditionalRender({
        component: recentWriting,
        condition: ({ fileData }) => fileData.slug === "index",
      }),
      ...(base.defaults.afterBody ?? []),
      CommentsThemeSync(),
      ConditionalRender({
        component: GraphHint(),
        condition: ({ fileData }) => fileData.slug === "index",
      }),
    ],
  },
})
