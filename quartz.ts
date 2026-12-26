import { RecentNotes } from "@quartz-community/recent-notes/components"
import DesktopOnly from "./quartz/components/DesktopOnly"
import MobileOnly from "./quartz/components/MobileOnly"
import { QuartzComponent } from "./quartz/components/types"
import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"

const config = await loadQuartzConfig()
export default config

// Here rather than in quartz.config.yaml because `filter` is a function.
const recentWriting = RecentNotes({
  title: "Recent Writing",
  limit: 5,
  showTags: false,
  linkToMore: "writing/",
  filter: (f) => !!f.slug?.startsWith("writing/") && f.slug !== "writing/index",
}) as QuartzComponent

const base = await loadQuartzLayout()
export const layout = await loadQuartzLayout({
  defaults: {
    left: [...(base.defaults.left ?? []), DesktopOnly(recentWriting)],
    afterBody: [...(base.defaults.afterBody ?? []), MobileOnly(recentWriting)],
  },
})
