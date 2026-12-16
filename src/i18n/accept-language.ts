import { normalizeLocaleTag, toLocaleId } from "./bcp47.js";
import { DEFAULT_REGISTRY, DEFAULT_SUPPORT, type LocaleRegistry, type LocaleSupport } from "./registry.js";

export interface LanguageRange {
  /** Canonical tag, or "*" for the wildcard. */
  tag: string;
  /** 0 < q <= 1. Entries with q=0 ("not acceptable") are dropped. */
  q: number;
  /** Position in the header, used to keep the sort stable. */
  index: number;
}

export interface AcceptLanguageLimits { maxLength: number; maxEntries: number }
export const DEFAULT_ACCEPT_LANGUAGE_LIMITS: AcceptLanguageLimits = Object.freeze({ maxLength: 1024, maxEntries: 32 });

const QVALUE = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/;

/**
 * Parses an Accept-Language header (RFC 9110 section 12.5.4) into language ranges ordered by q, then by header position.
 * Hostile or malformed input never throws: over-long headers are cut at the last comma inside the limit, invalid ranges and invalid q-values
 * are dropped, q=0 is dropped, duplicates keep their highest q, and at most `maxEntries` ranges are returned.
 */
export function parseAcceptLanguage(header: string | null | undefined, limits: AcceptLanguageLimits = DEFAULT_ACCEPT_LANGUAGE_LIMITS): LanguageRange[] {
  if (typeof header !== "string" || header.length === 0) return [];
  let h = header;
  if (h.length > limits.maxLength) { const cut = h.lastIndexOf(",", limits.maxLength); h = cut > 0 ? h.slice(0, cut) : h.slice(0, limits.maxLength); }
  const best = new Map<string, LanguageRange>();
  let index = 0;
  for (const item of h.split(",")) {
    const [rangeRaw, ...params] = item.split(";");
    const range = (rangeRaw ?? "").trim();
    if (!range) continue;
    let q = 1;
    let bad = false;
    for (const p of params) {
      const m = /^\s*q\s*=\s*(.*?)\s*$/i.exec(p);
      if (!m) continue; // other parameters are ignored
      if (!QVALUE.test(m[1]!)) { bad = true; break; }
      q = Number(m[1]);
    }
    if (bad || q <= 0) continue;
    const tag = range === "*" ? "*" : normalizeLocaleTag(range);
    if (!tag) continue;
    const prev = best.get(tag);
    if (!prev || q > prev.q) best.set(tag, { tag, q, index: prev?.index ?? index });
    index++;
  }
  return [...best.values()].sort((a, b) => b.q - a.q || a.index - b.index).slice(0, limits.maxEntries);
}

export interface Negotiation {
  /** The chosen language id, or null when no range names a supported language. */
  locale: string | null;
  /** The range that matched (for logs and tests). */
  matched?: LanguageRange;
}

/**
 * Picks the best supported language for a header or a list of system languages (navigator.languages, OS locale list, in preference order).
 * Only languages that are `selectable` under `support` can win. A bare wildcard names no preference, so it returns null and the caller falls
 * through to the market default.
 */
export function negotiateLocale(
  source: string | null | undefined | readonly string[],
  registry: LocaleRegistry = DEFAULT_REGISTRY,
  support: LocaleSupport = DEFAULT_SUPPORT,
): Negotiation {
  const ranges: LanguageRange[] = Array.isArray(source)
    ? (source as readonly string[]).slice(0, DEFAULT_ACCEPT_LANGUAGE_LIMITS.maxEntries).map((t, index) => ({ tag: String(t), q: 1, index }))
    : parseAcceptLanguage(source as string | null | undefined);
  for (const r of ranges) {
    if (r.tag === "*") continue;
    const id = toLocaleId(r.tag, registry);
    if (id && support[id]?.selectable === true) return { locale: id, matched: r };
  }
  return { locale: null };
}
