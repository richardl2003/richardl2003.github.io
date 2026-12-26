import { Backlinks as BacklinksConstructor } from "@quartz-community/backlinks/components"
import { Graph as GraphConstructor } from "@quartz-community/graph/components"
import {
  QuartzComponent,
  QuartzComponentConstructor,
  QuartzComponentProps,
} from "../../quartz/components/types"
import { simplifySlug } from "../../quartz/util/path"
import { isWritingSlug } from "../pageUtils"
import { withResourcesOf } from "../resources"

export default (() => {
  const Backlinks = BacklinksConstructor({ hideWhenEmpty: true }) as QuartzComponent
  const Graph = GraphConstructor({
    localGraph: {
      depth: 1,
      scale: 0.9,
      linkDistance: 26,
      fontSize: 0.55,
      showTags: false,
      focusOnHover: true,
    },
  }) as QuartzComponent

  const ConnectionsPanel: QuartzComponent = (props: QuartzComponentProps) => {
    const slug = props.fileData.slug
    if (!slug || !isWritingSlug(slug)) {
      return null
    }

    const hasBacklinks = props.allFiles.some((file) => file.links?.includes(simplifySlug(slug)))

    return (
      <section class="connections-panel">
        <div class="connections-panel__header">
          <p class="section-label">Connections</p>
        </div>
        {hasBacklinks && (
          <div class="connections-panel__backlinks">
            <Backlinks {...props} />
          </div>
        )}
        <details class="connections-panel__graph" open>
          <summary>Local graph</summary>
          <Graph {...props} />
        </details>
      </section>
    )
  }

  return withResourcesOf(ConnectionsPanel, Backlinks, Graph)
}) satisfies QuartzComponentConstructor
