/**
 * Shared language registry (programme KIORLY_I18N_FR_ES, contracts 1.90.0).
 *
 * One definition of what a Kiorly language is: stable id, autonym, direction, plural categories, numbering, formality and the approved fallback order.
 * Data, not code: a fifth language is one more LocaleDef (see Docs "ADDING_A_LANGUAGE" in the workspace `_docs/i18n-fr-es/` and test/i18n-1.90.test.ts).
 * This module is isomorphic on purpose (no Node-only imports or globals): web, Expo/React Native, edge and Node all import it.
 */

export type Direction = "ltr" | "rtl";
export type PluralCategory = "zero" | "one" | "two" | "few" | "many" | "other";
export type NumberingSystem = "latn" | "arab";

export interface LocaleDef {
  /** Stable language id. Never reused, never renamed. Equals the BCP 47 primary language subtag. */
  readonly id: string;
  /** Canonical content tag for the bundle (the neutral one: regional variants fall back to it). */
  readonly bcp47: string;
  /** The language's own name, shown in language switchers. No flags, ever (a flag is a country, not a language). */
  readonly autonym: string;
  readonly englishName: string;
  readonly dir: Direction;
  readonly script: string;
  /** CLDR plural categories this language uses (cardinal). The synthetic tests compare this with Intl.PluralRules. */
  readonly pluralCategories: readonly PluralCategory[];
  /** Locale passed to Intl for dates, lists and plural rules. */
  readonly intl: string;
  /** Default numbering system. Western digits are the platform default for staff apps (founder decision 28 Nov 2026); Arabic-Indic digits are a user setting. */
  readonly numbering: NumberingSystem;
  /** 0 = Sunday ... 6 = Saturday. */
  readonly firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Register of the second person in product copy. */
  readonly formality: "formal" | "neutral";
  readonly addressForm: "vous" | "usted" | "n/a";
  /** True when Kiorly authors and approves this language itself (a translation source, and a safe fallback for critical copy). */
  readonly sourceLocale: boolean;
  /** Order of approved languages used when a critical string is missing or not yet reviewed in this language. */
  readonly approvedFallback: readonly string[];
}

export interface LocaleRegistry {
  readonly locales: Readonly<Record<string, LocaleDef>>;
  /** Display order of the language switcher. */
  readonly order: readonly string[];
  /** Platform default when nothing else resolves: Egypt-first, Arabic. */
  readonly defaultLocale: string;
}

const L = (d: LocaleDef): LocaleDef => Object.freeze({ ...d, pluralCategories: Object.freeze([...d.pluralCategories]), approvedFallback: Object.freeze([...d.approvedFallback]) });

export const DEFAULT_LOCALE_DEFS = Object.freeze({
  ar: L({ id: "ar", bcp47: "ar", autonym: "العربية", englishName: "Arabic", dir: "rtl", script: "Arab", pluralCategories: ["zero", "one", "two", "few", "many", "other"], intl: "ar-EG", numbering: "latn", firstDayOfWeek: 6, formality: "formal", addressForm: "n/a", sourceLocale: true, approvedFallback: ["en"] }),
  en: L({ id: "en", bcp47: "en", autonym: "English", englishName: "English", dir: "ltr", script: "Latn", pluralCategories: ["one", "other"], intl: "en", numbering: "latn", firstDayOfWeek: 1, formality: "neutral", addressForm: "n/a", sourceLocale: true, approvedFallback: ["ar"] }),
  fr: L({ id: "fr", bcp47: "fr", autonym: "Français", englishName: "French", dir: "ltr", script: "Latn", pluralCategories: ["one", "many", "other"], intl: "fr", numbering: "latn", firstDayOfWeek: 1, formality: "formal", addressForm: "vous", sourceLocale: false, approvedFallback: ["en", "ar"] }),
  es: L({ id: "es", bcp47: "es", autonym: "Español", englishName: "Spanish", dir: "ltr", script: "Latn", pluralCategories: ["one", "many", "other"], intl: "es", numbering: "latn", firstDayOfWeek: 1, formality: "formal", addressForm: "usted", sourceLocale: false, approvedFallback: ["en", "ar"] }),
} as const);

/** The four launch languages in switcher order. Arabic stays first and the default (Egypt-first). */
export const LOCALE_IDS = ["ar", "en", "fr", "es"] as const;
export type LocaleId = (typeof LOCALE_IDS)[number];

export const DEFAULT_REGISTRY: LocaleRegistry = Object.freeze({ locales: DEFAULT_LOCALE_DEFS, order: Object.freeze([...LOCALE_IDS]), defaultLocale: "ar" });

/** The two languages older clients understand. Responses for an old client are mapped with toLegacyLocale. */
export const LEGACY_LOCALE_IDS = ["ar", "en"] as const;
export type LegacyLocale = (typeof LEGACY_LOCALE_IDS)[number];

/** Returns a NEW registry with extra languages appended (the "add a fifth language" step). Throws on a duplicate id or an unknown fallback id. */
export function extendRegistry(base: LocaleRegistry, defs: readonly LocaleDef[]): LocaleRegistry {
  const locales: Record<string, LocaleDef> = { ...base.locales };
  const order = [...base.order];
  for (const d of defs) {
    if (!/^[a-z]{2,3}$/.test(d.id)) throw new Error(`locale id must be a lowercase 2-3 letter language subtag: ${d.id}`);
    if (locales[d.id]) throw new Error(`locale id already registered: ${d.id}`);
    locales[d.id] = L(d);
    order.push(d.id);
  }
  for (const id of order) for (const f of locales[id]!.approvedFallback) if (!locales[f]) throw new Error(`locale ${id} names an unknown fallback ${f}`);
  return Object.freeze({ locales: Object.freeze(locales), order: Object.freeze(order), defaultLocale: base.defaultLocale });
}

export function isLocaleId(v: unknown, registry: LocaleRegistry = DEFAULT_REGISTRY): v is string {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(registry.locales, v);
}

export function localeDef(id: string, registry: LocaleRegistry = DEFAULT_REGISTRY): LocaleDef {
  const d = Object.prototype.hasOwnProperty.call(registry.locales, id) ? registry.locales[id] : undefined;
  if (!d) throw new Error(`unknown locale: ${id}`);
  return d;
}

export const dirOf = (id: string, registry: LocaleRegistry = DEFAULT_REGISTRY): Direction => localeDef(id, registry).dir;

/**
 * Per-language rollout switches. A language can exist in the registry and in bundles long before it is shown. Defaults keep the current production
 * behaviour: ar and en fully on; fr and es off until the founder-approved enablement for the environment (the flag wiring lands in Wave 1).
 */
export interface LocaleSupportEntry {
  /** Offered in language switchers and accepted from a URL, a saved preference and negotiation. */
  readonly selectable: boolean;
  /** Emitted as an hreflang alternate and listed in sitemaps. Requires a human-reviewed public bundle (policy, not enforced here). */
  readonly indexable: boolean;
  /** May be used for outbound messages (templates need human review first; no outbound message is sent by this programme). */
  readonly messaging: boolean;
}
export type LocaleSupport = Readonly<Record<string, LocaleSupportEntry>>;

export const DEFAULT_SUPPORT: LocaleSupport = Object.freeze({
  ar: Object.freeze({ selectable: true, indexable: true, messaging: true }),
  en: Object.freeze({ selectable: true, indexable: true, messaging: true }),
  fr: Object.freeze({ selectable: false, indexable: false, messaging: false }),
  es: Object.freeze({ selectable: false, indexable: false, messaging: false }),
});

/** Language ids that are selectable under a support map, in registry order. A language missing from the map is not selectable. */
export function selectableLocales(registry: LocaleRegistry = DEFAULT_REGISTRY, support: LocaleSupport = DEFAULT_SUPPORT): string[] {
  return registry.order.filter((id) => support[id]?.selectable === true);
}

/** Maps any language to what a pre-1.90 client (ar/en only) can render. fr and es go to the first approved fallback that older clients know. */
export function toLegacyLocale(id: string, registry: LocaleRegistry = DEFAULT_REGISTRY): LegacyLocale {
  if (id === "ar" || id === "en") return id;
  const d = isLocaleId(id, registry) ? localeDef(id, registry) : undefined;
  for (const f of d?.approvedFallback ?? []) if (f === "ar" || f === "en") return f;
  return "en";
}
