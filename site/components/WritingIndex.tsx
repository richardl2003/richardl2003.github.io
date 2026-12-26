import { Root } from "hast"
import { Date, getDate } from "../../quartz/components/Date"
import { QuartzComponent, QuartzComponentProps } from "../../quartz/components/types"
import { i18n } from "../../quartz/i18n"
import { htmlToJsx } from "../../quartz/util/jsx"
import { FullSlug, resolveRelative } from "../../quartz/util/path"
import { getEntriesByPrefix, getExcerpt, isPostsIndexSlug, isWritingIndexSlug } from "../pageUtils"

/** Folder page body that lists posts and updates with excerpts; other folders keep the stock body. */
export function withWritingIndex(FolderContent: QuartzComponent): QuartzComponent {
  const WritingIndex: QuartzComponent = (props: QuartzComponentProps) => {
    const { cfg, fileData, allFiles, tree } = props
    const slug = fileData.slug!
    if (!isWritingIndexSlug(slug)) {
      return <FolderContent {...props} />
    }

    const isPosts = isPostsIndexSlug(slug)
    const variant = isPosts ? "posts" : "updates"
    const entries = getEntriesByPrefix(allFiles, `${variant}/`)

    return (
      <div class="popover-hint">
        <article>{htmlToJsx(fileData.filePath!, tree as Root)}</article>
        <div class="page-listing">
          <p>{i18n(cfg.locale).pages.folderContent.itemsUnderFolder({ count: entries.length })}</p>
          <ul class={`section-ul section-ul--${variant}`}>
            {entries.map((page) => (
              <li class="section-li">
                <div class="section">
                  <p class="meta">
                    {page.dates && <Date date={getDate(page)!} locale={cfg.locale} />}
                  </p>
                  <div class="desc">
                    <h2>
                      <a href={resolveRelative(slug, page.slug!)} class="internal">
                        {page.frontmatter?.title}
                      </a>
                    </h2>
                    <p class="section__excerpt">
                      {getExcerpt(page, {
                        maxLength: isPosts ? 220 : 140,
                        sentences: isPosts ? 2 : 1,
                      })}
                    </p>
                  </div>
                  {isPosts && (
                    <ul class="tags">
                      {(page.frontmatter?.tags ?? []).map((tag) => (
                        <li>
                          <a
                            class="internal tag-link"
                            href={resolveRelative(slug, `tags/${tag}` as FullSlug)}
                          >
                            {tag}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    )
  }

  WritingIndex.css = FolderContent.css
  return WritingIndex
}
