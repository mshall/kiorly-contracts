// Preload (node --import) for the OpenAPI type generator only.
// TypeScript 7 ships only the native compiler; the JavaScript compiler API that openapi-typescript needs lives in the 6.x line.
// Inside openapi-typescript the bare specifier "typescript" is redirected to the devDependency alias "typescript-js-api" (npm:typescript@6.0.3).
// Nothing that is published uses it: the build and the declaration emit use the native TypeScript 7 compiler.
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "typescript" && context.parentURL && context.parentURL.includes("/node_modules/openapi-typescript/")) {
    return nextResolve("typescript-js-api", context);
  }
  return nextResolve(specifier, context);
}
`), import.meta.url);
