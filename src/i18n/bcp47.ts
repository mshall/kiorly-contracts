import { DEFAULT_REGISTRY, isLocaleId, type LocaleRegistry } from "./registry.js";

/** A parsed BCP 47 language tag, in canonical case. Only what Kiorly needs: language, script, region, variants and the unicode numbering key. */
export interface ParsedTag {
  language: string;
  script?: string;
  region?: string;
  variants: string[];
  /** `-u-nu-xxxx` numbering system, when present. Other extensions are dropped. */
  numbering?: string;
}

const MAX_TAG_LENGTH = 35;
/** Deprecated primary subtags that still arrive from older browsers and devices. */
const LANGUAGE_ALIASES: Readonly<Record<string, string>> = Object.freeze({ iw: "he", in: "id", ji: "yi", mo: "ro" });
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Parses a language tag leniently and canonicalises case: `fr_fr` -> fr-FR, `ES-mx` -> es-MX, `ar-eg` -> ar-EG, `es-419`, `zh-hant-tw` -> zh-Hant-TW.
 * Returns null for anything that is not a well-formed tag (empty, too long, bad characters, prototype names). Never throws.
 */
export function parseLocaleTag(input: unknown): ParsedTag | null {
  if (typeof input !== "string") return null;
  const raw = input.trim();
  if (raw.length < 2 || raw.length > MAX_TAG_LENGTH) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  const parts = raw.replace(/_/g, "-").split("-");
  if (parts.some((p) => p === "")) return null;
  let i = 0;
  const first = parts[i++]!.toLowerCase();
  if (!/^[a-z]{2,3}$/.test(first) || FORBIDDEN_KEYS.has(first)) return null;
  const out: ParsedTag = { language: LANGUAGE_ALIASES[first] ?? first, variants: [] };
  if (parts[i] && /^[A-Za-z]{4}$/.test(parts[i]!)) { const s = parts[i++]!; out.script = s[0]!.toUpperCase() + s.slice(1).toLowerCase(); }
  if (parts[i] && (/^[A-Za-z]{2}$/.test(parts[i]!) || /^\d{3}$/.test(parts[i]!))) out.region = parts[i++]!.toUpperCase();
  while (parts[i] && (/^[A-Za-z0-9]{5,8}$/.test(parts[i]!) || /^\d[A-Za-z0-9]{3}$/.test(parts[i]!))) out.variants.push(parts[i++]!.toLowerCase());
  while (i < parts.length) {
    const singleton = parts[i]!.toLowerCase();
    if (singleton === "x") { if (!parts.slice(i + 1).length || parts.slice(i + 1).some((q) => !/^[A-Za-z0-9]{1,8}$/.test(q))) return null; break; } // private use needs subtags; then ignored
    if (!/^[0-9a-wyz]$/.test(singleton)) return null;
    i++;
    const start = i;
    while (i < parts.length && /^[A-Za-z0-9]{2,8}$/.test(parts[i]!)) i++;
    if (i === start) return null;
    if (singleton === "u") {
      const sub = parts.slice(start, i).map((s) => s.toLowerCase());
      const k = sub.indexOf("nu");
      if (k >= 0 && sub[k + 1] && /^[a-z0-9]{3,8}$/.test(sub[k + 1]!)) out.numbering = sub[k + 1]!;
    }
  }
  return out;
}

/** Canonical string of a tag, or null: `normalizeLocaleTag("fr_ca") === "fr-CA"`. Extensions other than numbering are dropped. */
export function normalizeLocaleTag(input: unknown): string | null {
  const p = parseLocaleTag(input);
  if (!p) return null;
  return [p.language, p.script, p.region, ...p.variants].filter(Boolean).join("-");
}

/**
 * Allowlist match: the language id when the tag's primary language is registered, else null. Regions never select a different language, so
 * fr-FR, fr-CA, fr-BE -> "fr"; es-ES, es-MX, es-419 -> "es"; ar-EG, ar-SA -> "ar"; en-GB, en-US -> "en". Anything else (de, zh, "../etc") -> null.
 */
export function toLocaleId(input: unknown, registry: LocaleRegistry = DEFAULT_REGISTRY): string | null {
  const p = parseLocaleTag(input);
  if (!p) return null;
  return isLocaleId(p.language, registry) ? p.language : null;
}

/** Lookup chain for a tag, most specific first: `fr-CA` -> [`fr-CA`, `fr`]; `es-419` -> [`es-419`, `es`]; `fr` -> [`fr`]. Empty for a tag outside the registry. */
export function tagFallbackChain(input: unknown, registry: LocaleRegistry = DEFAULT_REGISTRY): string[] {
  const p = parseLocaleTag(input);
  if (!p || !isLocaleId(p.language, registry)) return [];
  const chain: string[] = [];
  const full = [p.language, p.script, p.region].filter(Boolean).join("-");
  if (p.script && p.region) chain.push(full);
  if (p.script) chain.push(`${p.language}-${p.script}`);
  if (p.region) chain.push(`${p.language}-${p.region}`);
  chain.push(p.language);
  return [...new Set(chain)];
}
