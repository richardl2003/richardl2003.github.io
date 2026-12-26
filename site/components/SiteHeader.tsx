import { Darkmode as DarkmodeConstructor } from "@quartz-community/darkmode/components"
import { Search as SearchConstructor } from "@quartz-community/search/components"
import {
  QuartzComponent,
  QuartzComponentConstructor,
  QuartzComponentProps,
} from "../../quartz/components/types"
import { joinSegments, pathToRoot } from "../../quartz/util/path"
import { withResourcesOf } from "../resources"

interface SiteHeaderOptions {
  links: { label: string; href: string }[]
}

export default ((opts: SiteHeaderOptions) => {
  const Search = SearchConstructor() as QuartzComponent
  const Darkmode = DarkmodeConstructor() as QuartzComponent

  const SiteHeader: QuartzComponent = (props: QuartzComponentProps) => {
    const baseDir = pathToRoot(props.fileData.slug!)

    return (
      <div class="site-header">
        <a class="site-header__wordmark" href={baseDir}>
          {props.cfg.pageTitle}
        </a>
        <div class="site-header__main">
          <nav class="site-header__nav" aria-label="Primary">
            {opts.links.map((link) => (
              <a href={joinSegments(baseDir, link.href)} class="site-header__nav-link">
                {link.label}
              </a>
            ))}
          </nav>
          <div class="site-header__utilities">
            <Search {...props} />
            <Darkmode {...props} />
          </div>
        </div>
      </div>
    )
  }

  return withResourcesOf(SiteHeader, Search, Darkmode)
}) satisfies QuartzComponentConstructor<SiteHeaderOptions>
