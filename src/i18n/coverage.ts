import { missingPluralForms } from "./format.js";
import { placeholdersOf } from "./pseudo.js";
import { DEFAULT_REGISTRY, localeDef, type LocaleRegistry, type PluralCategory } from "./registry.js";
import type { ReviewStatus } from "./fallback.js";

/**
 * L01 coverage matrix: one row per surface x language. Pure function over already-loaded catalogues, so every repo can call it from its own CI
 * with its own file loading. The workspace aggregates the JSON rows into the programme matrix (`_docs/i18n-fr-es/COVERAGE_MATRIX.md`).
 */
export interface SurfaceInput {
  id: string;
  repo: string;
  /** Language the keys were authored in. */
  sourceLocale: string;
  /** Catalogues keyed by language id; each is a JSON tree (nested objects of strings) as loaded from the locale files. */
  catalogues: Readonly<Record<string, unknown>>;
  /** Review status of each language's catalogue (from its sidecar manifest). Missing = MACHINE_DRAFT for non-source, SOURCE_APPROVED for the source. */
  review?: Readonly<Record<string, ReviewStatus>>;
  /** Exact values that are the same in every language on purpose (brand names, units, codes). */
  doNotTranslate?: readonly string[];
}

export interface CoverageRow {
  surface: string;
  repo: string;
  locale: string;
  review: ReviewStatus;
  sourceKeys: number;
  present: number;
  missing: number;
  extra: number;
  /** Present but empty. */
  empty: number;
  /** Identical to the source text and not on the do-not-translate list: probably left untranslated. */
  sameAsSource: number;
  placeholderMismatch: number;
  pluralIncomplete: number;
  /** present minus empty minus sameAsSource, as a percentage of sourceKeys. */
  translatedPct: number;
  /** True when missing, empty, placeholderMismatch and pluralIncomplete are all zero. sameAsSource is reported, not gating. */
  complete: boolean;
}

const PLURAL_SUFFIX = /^(.*)_(zero|one|two|few|many|other)$/;

/** Flattens a nested catalogue to dotted keys; arrays become `key.0`, `key.1`. Non-string leaves (numbers, booleans) are stringified. */
export function flattenCatalogue(tree: unknown, prefix = "", out: Record<string, string> = {}): Record<string, string> {
  if (typeof tree === "string") { out[prefix] = tree; return out; }
  if (typeof tree === "number" || typeof tree === "boolean") { out[prefix] = String(tree); return out; }
  if (Array.isArray(tree)) { tree.forEach((v, i) => flattenCatalogue(v, prefix ? `${prefix}.${i}` : String(i), out)); return out; }
  if (tree && typeof tree === "object") for (const [k, v] of Object.entries(tree as Record<string, unknown>)) flattenCatalogue(v, prefix ? `${prefix}.${k}` : k, out);
  return out;
}

export function buildCoverageRows(surfaces: readonly SurfaceInput[], registry: LocaleRegistry = DEFAULT_REGISTRY): CoverageRow[] {
  const rows: CoverageRow[] = [];
  for (const s of surfaces) {
    const source = flattenCatalogue(s.catalogues[s.sourceLocale]);
    const dnt = new Set(s.doNotTranslate ?? []);
    // placeholders a plural group may use: the union over the source's forms of that group (a "one" form may omit the count, never add a new variable)
    const groupPh = new Map<string, Set<string>>();
    for (const [k, v] of Object.entries(source)) { const m = PLURAL_SUFFIX.exec(k); if (m) { const set = groupPh.get(m[1]!) ?? new Set<string>(); placeholdersOf(v).forEach((p) => set.add(p)); groupPh.set(m[1]!, set); } }
    for (const locale of registry.order) {
      if (locale === s.sourceLocale) continue;
      const cat = s.catalogues[locale];
      const flat = cat === undefined ? {} : flattenCatalogue(cat);
      let missing = 0, empty = 0, same = 0, ph = 0, present = 0;
      for (const [k, src] of Object.entries(source)) {
        const v = flat[k];
        if (v === undefined) { missing++; continue; }
        present++;
        if (v.trim() === "") { empty++; continue; }
        if (v === src && !dnt.has(src) && /\p{L}{3,}/u.test(src)) same++;
        const pm = PLURAL_SUFFIX.exec(k);
        if (pm && groupPh.has(pm[1]!)) { if (placeholdersOf(v).some((p) => !groupPh.get(pm[1]!)!.has(p))) ph++; continue; }
        if (placeholdersOf(src).join("\u0000") !== placeholdersOf(v).join("\u0000")) ph++;
      }
      let extra = 0;
      for (const k of Object.keys(flat)) { if (k in source) continue; const pm = PLURAL_SUFFIX.exec(k); if (!(pm && groupPh.has(pm[1]!))) extra++; }
      // plural completeness: every base that has any suffix key must carry every category of the language
      const groups = new Map<string, Partial<Record<PluralCategory, string>>>();
      for (const [k, v] of Object.entries(flat)) { const m = PLURAL_SUFFIX.exec(k); if (m) { const g = groups.get(m[1]!) ?? {}; g[m[2] as PluralCategory] = v; groups.set(m[1]!, g); } }
      let pluralIncomplete = 0;
      for (const forms of groups.values()) if (missingPluralForms(locale, forms, registry).length > 0) pluralIncomplete++;
      const total = Object.keys(source).length;
      const review = s.review?.[locale] ?? (localeDef(locale, registry).sourceLocale ? "SOURCE_APPROVED" : "MACHINE_DRAFT");
      const translated = Math.max(0, present - empty - same);
      rows.push({
        surface: s.id, repo: s.repo, locale, review, sourceKeys: total, present, missing, extra, empty, sameAsSource: same, placeholderMismatch: ph, pluralIncomplete,
        translatedPct: total === 0 ? 100 : Math.round((translated / total) * 1000) / 10,
        complete: missing === 0 && empty === 0 && ph === 0 && pluralIncomplete === 0,
      });
    }
  }
  return rows;
}

export function renderCoverageMarkdown(rows: readonly CoverageRow[]): string {
  const head = "| Surface | Repo | Lang | Review | Source keys | Missing | Empty | Same as source | Placeholder | Plural | Translated % | L01 |\n|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|";
  const body = rows.map((r) => `| ${r.surface} | ${r.repo} | ${r.locale} | ${r.review} | ${r.sourceKeys} | ${r.missing} | ${r.empty} | ${r.sameAsSource} | ${r.placeholderMismatch} | ${r.pluralIncomplete} | ${r.translatedPct} | ${r.complete ? "PASS" : "OPEN"} |`);
  return `${head}\n${body.join("\n")}\n`;
}
