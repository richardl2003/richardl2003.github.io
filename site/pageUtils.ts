import { getDate } from "../quartz/components/Date"
import { QuartzPluginData } from "../quartz/plugins/vfile"

export function isHomeSlug(slug?: string): boolean {
  return slug === "index"
}

export function isPostsIndexSlug(slug?: string): boolean {
  return slug === "posts/index"
}

export function isWritingIndexSlug(slug?: string): boolean {
  return isPostsIndexSlug(slug) || slug === "updates/index"
}

/** A single post or weekly update (not their index pages). */
export function isWritingSlug(slug?: string): boolean {
  return !!slug && /^(posts|updates)\//.test(slug) && !slug.endsWith("index")
}

function compareByDateDesc(a: QuartzPluginData, b: QuartzPluginData): number {
  const aDate = getDate(a)
  const bDate = getDate(b)

  if (aDate && bDate) {
    return bDate.getTime() - aDate.getTime()
  }

  if (aDate) return -1
  if (bDate) return 1

  return (a.frontmatter?.title ?? "").localeCompare(b.frontmatter?.title ?? "")
}

export function getEntriesByPrefix(allFiles: QuartzPluginData[], prefix: string) {
  return allFiles
    .filter((file) => file.slug?.startsWith(prefix) && isWritingSlug(file.slug))
    .sort(compareByDateDesc)
}

export function getExcerpt(
  file: QuartzPluginData,
  opts?: {
    maxLength?: number
    sentences?: number
  },
): string {
  const maxLength = opts?.maxLength ?? 180
  const sentenceLimit = opts?.sentences ?? 2
  const source = (file.description ?? file.text ?? "").replace(/\s+/g, " ").trim()
  if (source.length === 0) {
    return ""
  }

  const sentences = source.split(/(?<=[.!?])\s+/).filter(Boolean)
  const excerpt = sentences.slice(0, sentenceLimit).join(" ").trim()
  const normalized = excerpt.length > 0 ? excerpt : source

  if (normalized.length <= maxLength) {
    return normalized
  }

  return normalized.slice(0, maxLength).trimEnd() + "..."
}
