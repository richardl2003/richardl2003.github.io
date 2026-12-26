import { PageFrame, PageFrameProps } from "./types"
import { FullSlug, resolveRelative } from "../../util/path"

const NAV_LINKS = [
  { title: "Writing", slug: "writing/index" },
  { title: "Ideas", slug: "ideas" },
]

const isCurrent = (slug: FullSlug, target: string) =>
  slug === target || (target.endsWith("/index") && slug.startsWith(target.slice(0, -5)))

/**
 * Site-specific frame: a top bar above a single reading column. The `left` slot is the start of
 * the bar (site title), `right` is the end (search, dark mode). Registered in quartz.ts, styled in
 * styles/custom.scss.
 */
export const ReadingFrame: PageFrame = {
  name: "reading",
  slots: ["left", "right", "beforeBody", "afterBody", "footer"],
  render({
    componentData,
    beforeBody,
    pageBody: Content,
    afterBody,
    left,
    right,
    footer,
  }: PageFrameProps) {
    const slug = componentData.fileData.slug!
    return (
      <>
        <header class="topbar">
          {left.map((BarComponent) => (
            <BarComponent {...componentData} />
          ))}
          <nav aria-label="Main">
            {NAV_LINKS.map(({ title, slug: target }) => (
              <a
                href={resolveRelative(slug, target as FullSlug)}
                aria-current={
                  slug === target ? "page" : isCurrent(slug, target) ? "true" : undefined
                }
              >
                {title}
              </a>
            ))}
          </nav>
          {right.map((BarComponent) => (
            <BarComponent {...componentData} />
          ))}
        </header>
        <main class="center">
          <div class="page-header">
            <div class="popover-hint">
              {beforeBody.map((BodyComponent) => (
                <BodyComponent {...componentData} />
              ))}
            </div>
          </div>
          <Content {...componentData} />
          <div class="page-footer">
            {afterBody.map((BodyComponent) => (
              <BodyComponent {...componentData} />
            ))}
          </div>
        </main>
        {footer.map((FooterComponent) => (
          <FooterComponent {...componentData} />
        ))}
      </>
    )
  },
}
