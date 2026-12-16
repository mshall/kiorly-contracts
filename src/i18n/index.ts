/**
 * `@kiorly/contracts/i18n`: the shared four-language contract (ar, en, fr, es) of the Kiorly platform. Additive since 1.90.0; older ar/en-only
 * clients are served through toLegacyLocale. Isomorphic (no node: imports). Documentation: workspace `_docs/i18n-fr-es/CONTRACT.md`.
 */
export * from "./registry.js";
export * from "./bcp47.js";
export * from "./accept-language.js";
export * from "./resolve.js";
export * from "./fallback.js";
export * from "./bundles.js";
export * from "./format.js";
export * from "./pseudo.js";
export * from "./coverage.js";
export * from "./support.js";

/** Version of the language contract itself (distinct from the package version). Bump the major only for a breaking change to ids or resolution order. */
export const I18N_CONTRACT_VERSION = 1;
