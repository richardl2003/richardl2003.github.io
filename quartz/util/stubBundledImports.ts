import path from "node:path"
import { registerHooks } from "node:module"

/**
 * For tests: stubs the SCSS and inline browser scripts (`*.inline.ts`) that esbuild bundles into
 * strings in a real build and that tsx can't import. Call it before importing the code under test
 * with `await import(...)`.
 *
 * This is a `resolve` hook, not a `load` hook: with tsx's own loader active, Node 22 and 23 pass
 * every CommonJS package through a `load` hook without its source and then reject it
 * (ERR_INVALID_RETURN_PROPERTY_VALUE).
 *
 * @param stub the string a file exports; `name` is its file name without `.scss` or `.inline.ts`
 */
export function stubBundledImports(stub: (name: string, type: "scss" | "script") => string) {
  registerHooks({
    resolve(specifier, context, next) {
      const resolved = next(specifier, context)
      const match = /^(.*)\.(scss|inline\.ts)$/.exec(path.posix.basename(resolved.url))
      if (!match) return resolved
      const contents = stub(match[1], match[2] === "scss" ? "scss" : "script")
      const source = `export default ${JSON.stringify(contents)}`
      return {
        url: `data:text/javascript,${encodeURIComponent(source)}`,
        format: "module",
        shortCircuit: true,
      }
    },
  })
}
