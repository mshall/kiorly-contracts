import { DEFAULT_REGISTRY, localeDef, type LocaleRegistry, type NumberingSystem, type PluralCategory } from "./registry.js";

/** Egypt market defaults (unchanged by the four-language programme). */
export const MARKET_TIME_ZONE = "Africa/Cairo";
export const MARKET_CURRENCY = "EGP";

/** Intl locale string for a language, with an explicit numbering system: `ar` -> `ar-EG-u-nu-latn`, `fr` -> `fr-u-nu-latn`. */
export function intlLocale(id: string, numbering?: NumberingSystem, registry: LocaleRegistry = DEFAULT_REGISTRY): string {
  const d = localeDef(id, registry);
  return `${d.intl}-u-nu-${numbering ?? d.numbering}`;
}

export function pluralCategory(id: string, n: number, registry: LocaleRegistry = DEFAULT_REGISTRY): PluralCategory {
  return new Intl.PluralRules(localeDef(id, registry).intl).select(n) as PluralCategory;
}

export type PluralForms = Partial<Record<PluralCategory, string>> & { other: string };

/** Picks the form for `n`; `other` is the required fallback. `{n}` is replaced by the number formatted for the language. */
export function selectPlural(id: string, n: number, forms: PluralForms, registry: LocaleRegistry = DEFAULT_REGISTRY): string {
  const form = forms[pluralCategory(id, n, registry)] ?? forms.other;
  return form.replace(/\{n\}/g, new Intl.NumberFormat(intlLocale(id, undefined, registry), { useGrouping: true }).format(n));
}

/** Categories a language needs that a forms object does not provide (the L01 matrix reports these). */
export function missingPluralForms(id: string, forms: Partial<Record<PluralCategory, string>>, registry: LocaleRegistry = DEFAULT_REGISTRY): PluralCategory[] {
  return localeDef(id, registry).pluralCategories.filter((c) => !forms[c]);
}

export interface MinorUnits { minor: bigint | number; currency?: string }

/**
 * Formats an amount held in minor units (piastres for EGP) for a language. The stored integer is never changed by display: the decimal string is
 * built with integer arithmetic (no floating point) and handed to Intl. Currency exponent comes from Intl, so EGP is 2 and JPY is 0.
 */
export function formatMinorUnits(id: string, amount: MinorUnits, opts: { numbering?: NumberingSystem; display?: "code" | "symbol" | "narrowSymbol" | "name"; registry?: LocaleRegistry } = {}): string {
  const currency = amount.currency ?? MARKET_CURRENCY;
  const registry = opts.registry ?? DEFAULT_REGISTRY;
  const nf = new Intl.NumberFormat(intlLocale(id, opts.numbering, registry), { style: "currency", currency, currencyDisplay: opts.display ?? "code" });
  return nf.format(minorToDecimalString(amount.minor, nf.resolvedOptions().maximumFractionDigits ?? 2) as unknown as number);
}

/** 69900 + 2 digits -> "699.00"; -5 + 2 -> "-0.05". Rejects fractions and non-safe numbers. */
export function minorToDecimalString(minor: bigint | number, exponent: number): string {
  if (typeof minor === "number" && (!Number.isSafeInteger(minor))) throw new Error("minor units must be a safe integer (use bigint above 2^53)");
  const v = BigInt(minor);
  const neg = v < 0n;
  const abs = (neg ? -v : v).toString().padStart(exponent + 1, "0");
  const whole = abs.slice(0, abs.length - exponent);
  const frac = exponent > 0 ? abs.slice(abs.length - exponent) : "";
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""}`;
}

/**
 * Reads a formatted amount back into minor units using the language's own separators (via formatToParts of a probe), so tests can prove that
 * display in any language round-trips to the same integer. Throws on text that is not a plain amount.
 */
export function parseFormattedMinorUnits(id: string, text: string, currency: string = MARKET_CURRENCY, opts: { numbering?: NumberingSystem; registry?: LocaleRegistry } = {}): bigint {
  const registry = opts.registry ?? DEFAULT_REGISTRY;
  const nf = new Intl.NumberFormat(intlLocale(id, opts.numbering, registry), { style: "currency", currency, currencyDisplay: "code" });
  const exponent = nf.resolvedOptions().maximumFractionDigits ?? 2;
  const parts = nf.formatToParts(-12345.6);
  const group = parts.find((p) => p.type === "group")?.value ?? ",";
  const decimal = parts.find((p) => p.type === "decimal")?.value ?? ".";
  const digitsProbe = new Intl.NumberFormat(intlLocale(id, opts.numbering, registry), { useGrouping: false }).format(1234567890);
  const digitMap = new Map<string, string>([...digitsProbe].map((ch, i) => [ch, String((i + 1) % 10)]));
  let s = "";
  let neg = false;
  for (const ch of text) {
    if (digitMap.has(ch)) s += digitMap.get(ch)!;
    else if (ch === decimal) s += ".";
    else if (ch === group || /[\s  ,.]/.test(ch)) continue;
    else if (ch === "-" || ch === "−" || ch === "؜" || ch === "‏" || ch === "‎") { if (ch === "-" || ch === "−") neg = true; }
    else if (/[A-Za-z]/.test(ch)) continue; // currency code
    else throw new Error(`unexpected character in amount: ${JSON.stringify(ch)}`);
  }
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(`not an amount: ${JSON.stringify(text)}`);
  const [w, f = ""] = s.split(".");
  const minor = BigInt(w! + f.padEnd(exponent, "0").slice(0, exponent));
  return neg ? -minor : minor;
}

export function formatNumber(id: string, n: number, opts: Intl.NumberFormatOptions & { numbering?: NumberingSystem; registry?: LocaleRegistry } = {}): string {
  const { numbering, registry, ...rest } = opts;
  return new Intl.NumberFormat(intlLocale(id, numbering, registry), rest).format(n);
}

/** Dates are shown in the market time zone unless told otherwise (Egypt: Africa/Cairo). The calendar is Gregorian in every language. */
export function formatDate(id: string, d: Date | number, opts: Intl.DateTimeFormatOptions & { numbering?: NumberingSystem; registry?: LocaleRegistry } = {}): string {
  const { numbering, registry, ...rest } = opts;
  return new Intl.DateTimeFormat(intlLocale(id, numbering, registry), { timeZone: MARKET_TIME_ZONE, calendar: "gregory", dateStyle: "medium", ...rest }).format(d);
}

const FSI = "⁨", PDI = "⁩";
/** Wraps text that may run the other way (a Latin product name or phone number inside Arabic, an Arabic name inside French) in a bidi isolate. */
export const bidiIsolate = (text: string): string => `${FSI}${text}${PDI}`;
