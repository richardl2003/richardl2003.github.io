import { QuartzComponent } from "../quartz/components/types"
import { concatenateResources } from "../quartz/util/resources"

/** Quartz only emits CSS, scripts and icons of top-level components, so wrappers pass on their children's. */
export function withResourcesOf(
  wrapper: QuartzComponent,
  ...children: QuartzComponent[]
): QuartzComponent {
  wrapper.css = concatenateResources(...children.map((c) => c.css))
  wrapper.beforeDOMLoaded = concatenateResources(...children.map((c) => c.beforeDOMLoaded))
  wrapper.afterDOMLoaded = concatenateResources(...children.map((c) => c.afterDOMLoaded))
  wrapper.icons = Object.assign({}, ...children.map((c) => c.icons))
  return wrapper
}
