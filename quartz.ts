import { TagList } from "@quartz-community/tag-list/components"
import ConditionalRender from "./quartz/components/ConditionalRender"
import { QuartzComponent } from "./quartz/components/types"
import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import ConnectionsPanel from "./site/components/ConnectionsPanel"
import NewsletterPanel from "./site/components/NewsletterPanel"
import PersonalFooter from "./site/components/PersonalFooter"
import SiteHeader from "./site/components/SiteHeader"
import { withWritingIndex } from "./site/components/WritingIndex"
import WritingSection from "./site/components/WritingSection"
import { Feeds } from "./site/feeds"
import { isWritingSlug } from "./site/pageUtils"

// Settings and stock plugins live in quartz.config.yaml; this file adds what is specific to this
// site (see site/).
const config = await loadQuartzConfig()
config.plugins.emitters.push(Feeds())

const folderPage = config.plugins.pageTypes?.find((p) => p.name === "FolderPage")
if (!folderPage) throw new Error("The folder-page plugin is required for /posts and /updates")
const stockFolderBody = folderPage.body
folderPage.body = (opts) => withWritingIndex(stockFolderBody(opts) as QuartzComponent)

export default config

const base = await loadQuartzLayout()
export const layout = await loadQuartzLayout({
  defaults: {
    header: [
      SiteHeader({
        links: [
          { label: "About", href: "about" },
          { label: "Ideas", href: "ideas" },
        ],
      }),
    ],
    beforeBody: [
      WritingSection({
        title: "Latest Updates",
        prefix: "updates/",
        limit: 4,
        variant: "chronological",
        showExcerpt: true,
        moreLink: "updates/",
      }),
      WritingSection({
        title: "Recent Posts",
        prefix: "posts/",
        limit: 3,
        variant: "editorial",
        showTags: true,
        showExcerpt: true,
        moreLink: "posts/",
      }),
      NewsletterPanel({
        title: "Newsletter",
        description: "Weekly reflections and occasional essays.",
        action: "https://buttondown.com/api/emails/embed-subscribe/richardliy03",
      }),
      ...(base.defaults.beforeBody ?? []),
    ],
    afterBody: [
      ConditionalRender({
        component: TagList() as QuartzComponent,
        condition: (page) => isWritingSlug(page.fileData.slug),
      }),
      ConnectionsPanel(),
    ],
    footer: [
      PersonalFooter({
        links: {
          GitHub: "https://github.com/richardl2003",
          LinkedIn: "https://www.linkedin.com/in/richardli2003/",
        },
      }),
    ],
  },
})
