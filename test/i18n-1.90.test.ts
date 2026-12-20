import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, i18n as nsI18n } from "../src/index.js";
import {
  BUNDLE_MANIFEST_SCHEMA, DEFAULT_REGISTRY, DEFAULT_SUPPORT, DOMAIN_POLICY, LOCALE_IDS, buildCoverageRows, compareSemver, contentFingerprint, dirOf, explicitLocaleChoice,
  extendRegistry, fallbackChain, flattenCatalogue, formatDate, formatMinorUnits, intlLocale, isEligible, isStale, localeDef, minorToDecimalString, negotiateLocale,
  normalizeLocaleTag, parseAcceptLanguage, parseFormattedMinorUnits, parseLocaleTag, pickText, placeholdersOf, pluralCategory, pseudoLocalize, pseudoLocalizeTree,
  renderCoverageMarkdown, resolveLocale, selectBundle, selectPlural, selectableLocales, tagFallbackChain, toLegacyLocale, toLocaleId, validateBundleManifest,
  type BundleManifest, type LocaleDef, type LocaleSupport,
} from "../src/i18n/index.js";

const ALL_ON: LocaleSupport = { ar: { selectable: true, indexable: true, messaging: true }, en: { selectable: true, indexable: true, messaging: true }, fr: { selectable: true, indexable: false, messaging: false }, es: { selectable: true, indexable: false, messaging: false } };

describe("1.90.0 language registry", () => {
  it("version and namespace export", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(9\d|\d{3})\.\d+$/);
    expect(nsI18n.LOCALE_IDS).toEqual(["ar", "en", "fr", "es"]);
  });
  it("four languages with autonyms, no flags, directions and Arabic first", () => {
    expect(LOCALE_IDS).toEqual(["ar", "en", "fr", "es"]);
    expect(LOCALE_IDS.map((id) => localeDef(id).autonym)).toEqual(["العربية", "English", "Français", "Español"]);
    for (const id of LOCALE_IDS) expect(localeDef(id).autonym).not.toMatch(/\p{Regional_Indicator}|\p{Emoji_Presentation}/u);
    expect(LOCALE_IDS.map((id) => dirOf(id))).toEqual(["rtl", "ltr", "ltr", "ltr"]);
    expect(DEFAULT_REGISTRY.defaultLocale).toBe("ar");
    expect(localeDef("fr").addressForm).toBe("vous");
    expect(localeDef("es").addressForm).toBe("usted");
  });
  it("declared plural categories equal what Intl.PluralRules reports (so the data cannot drift from CLDR)", () => {
    for (const id of LOCALE_IDS) {
      const d = localeDef(id);
      const reported = new Set<string>(new Intl.PluralRules(d.intl).resolvedOptions().pluralCategories as string[]);
      // CLDR lists `many` for fr/es from large numbers (1e6) which resolvedOptions includes on modern ICU; the declared set must be a superset of the always-present ones
      for (const c of reported) expect(d.pluralCategories).toContain(c);
      for (const c of d.pluralCategories) expect(reported.has(c)).toBe(true);
    }
  });
  it("plural selection: Arabic six forms, English two, French and Spanish treat 0 and 1 as singular only per CLDR", () => {
    expect([0, 1, 2, 5, 11, 100].map((n) => pluralCategory("ar", n))).toEqual(["zero", "one", "two", "few", "many", "other"]);
    expect([1, 2].map((n) => pluralCategory("en", n))).toEqual(["one", "other"]);
    expect([0, 1, 1.5, 2].map((n) => pluralCategory("fr", n))).toEqual(["one", "one", "one", "other"]);
    expect([1, 2, 1000000].map((n) => pluralCategory("es", n))).toEqual(["one", "other", "many"]);
    expect(selectPlural("fr", 1, { one: "{n} rendez-vous", other: "{n} rendez-vous" })).toBe("1 rendez-vous");
    expect(selectPlural("es", 3, { one: "{n} cita", other: "{n} citas" })).toBe("3 citas");
  });
  it("default support keeps production behaviour: only ar and en selectable; fr and es are off until enabled", () => {
    expect(selectableLocales()).toEqual(["ar", "en"]);
    expect(selectableLocales(DEFAULT_REGISTRY, ALL_ON)).toEqual(["ar", "en", "fr", "es"]);
  });
  it("older ar/en-only clients are served ar or en, never fr or es", () => {
    expect(["ar", "en", "fr", "es", "zz"].map((l) => toLegacyLocale(l))).toEqual(["ar", "en", "en", "en", "en"]);
  });
});

describe("BCP 47 normalisation and allowlist", () => {
  it.each([
    ["fr-FR", "fr-FR", "fr"], ["fr_fr", "fr-FR", "fr"], ["fr-CA", "fr-CA", "fr"], ["es-ES", "es-ES", "es"], ["es-MX", "es-MX", "es"], ["ES-mx", "es-MX", "es"],
    ["es-419", "es-419", "es"], ["ar-EG", "ar-EG", "ar"], ["ar-eg", "ar-EG", "ar"], ["en-GB", "en-GB", "en"], ["EN", "en", "en"], ["fr-CH-u-nu-latn", "fr-CH", "fr"],
    ["zh-hant-tw", "zh-Hant-TW", null], ["de", "de", null], ["iw", "he", null],
  ])("%s -> %s -> language %s", (input, canonical, id) => {
    expect(normalizeLocaleTag(input)).toBe(canonical);
    expect(toLocaleId(input)).toBe(id);
  });
  it.each(["", " ", "x", "toolongtoolongtoolongtoolongtoolongtoolong", "fr--FR", "fr-", "../etc/passwd", "<script>", "fr FR", "__proto__", "constructor", "f1", "12", "fr-x", "fr-u"])("rejects %j", (bad) => {
    expect(toLocaleId(bad)).toBeNull();
  });
  it("non-strings never throw", () => {
    for (const v of [null, undefined, 5, {}, [], Symbol.iterator.toString()]) expect(() => toLocaleId(v)).not.toThrow();
    expect(toLocaleId(null)).toBeNull();
  });
  it("carries the numbering extension and drops other extensions and private use", () => {
    expect(parseLocaleTag("ar-EG-u-nu-arab")?.numbering).toBe("arab");
    expect(normalizeLocaleTag("fr-CA-x-private")).toBe("fr-CA");
    expect(normalizeLocaleTag("en-t-fr")).toBe("en");
  });
  it("tag fallback chains go regional to base and never cross languages", () => {
    expect(tagFallbackChain("fr-CA")).toEqual(["fr-CA", "fr"]);
    expect(tagFallbackChain("es-419")).toEqual(["es-419", "es"]);
    expect(tagFallbackChain("fr")).toEqual(["fr"]);
    expect(tagFallbackChain("de-DE")).toEqual([]);
  });
});

describe("Accept-Language parsing with q-values", () => {
  it("orders by q then position and drops q=0, duplicates keep the best q", () => {
    const r = parseAcceptLanguage("fr-CA;q=0.7, en;q=0.9, ar-EG, es;q=0, fr;q=0.2, fr-CA;q=0.95");
    expect(r.map((x) => [x.tag, x.q])).toEqual([["ar-EG", 1], ["fr-CA", 0.95], ["en", 0.9], ["fr", 0.2]]);
  });
  it("tolerates spacing, case, underscores, extra parameters and a wildcard", () => {
    const r = parseAcceptLanguage(" FR_ca ; level=1 ; Q = 0.5 , * ; q=0.1 ");
    expect(r).toEqual([{ tag: "fr-CA", q: 0.5, index: 0 }, { tag: "*", q: 0.1, index: 1 }]);
  });
  it("drops malformed q-values and malformed tags instead of throwing", () => {
    expect(parseAcceptLanguage("fr;q=2, en;q=abc, es;q=1.0001, ar;q=0.123, de;q=.5, !!!, ,,")).toEqual([{ tag: "ar", q: 0.123, index: 0 }]);
  });
  it("caps header length and entry count", () => {
    const long = Array.from({ length: 400 }, (_, i) => `x${String.fromCharCode(97 + (i % 26))}-${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + ((i * 7) % 26))};q=0.5`).join(",");
    expect(parseAcceptLanguage(long).length).toBeLessThanOrEqual(32);
    expect(parseAcceptLanguage("a".repeat(100000))).toEqual([]);
    expect(parseAcceptLanguage(null)).toEqual([]);
    expect(parseAcceptLanguage(undefined)).toEqual([]);
  });
  it("negotiates only among selectable languages and treats a lone wildcard as no preference", () => {
    expect(negotiateLocale("fr-CA,fr;q=0.9,en;q=0.5", DEFAULT_REGISTRY, ALL_ON).locale).toBe("fr");
    expect(negotiateLocale("fr-CA,fr;q=0.9,en;q=0.5").locale).toBe("en"); // fr not selectable by default: next best
    expect(negotiateLocale("de,zh;q=0.8").locale).toBeNull();
    expect(negotiateLocale("*").locale).toBeNull();
    expect(negotiateLocale(["es-MX", "en-US"], DEFAULT_REGISTRY, ALL_ON).locale).toBe("es");
    expect(negotiateLocale(["de-DE"], DEFAULT_REGISTRY, ALL_ON).locale).toBeNull();
  });
});

describe("preference resolution order", () => {
  it("1: a valid URL language wins for the view and is never persisted", () => {
    const r = resolveLocale({ url: "fr-FR", account: "ar", device: "en", acceptLanguage: "es", market: "ar" }, DEFAULT_REGISTRY, ALL_ON);
    expect(r).toMatchObject({ locale: "fr", source: "url", persist: false, dir: "ltr" });
  });
  it("shared link rule: /fr/ link for a signed-in Arabic user shows French and leaves the saved preference alone (persist is false, only explicitLocaleChoice persists)", () => {
    const r = resolveLocale({ url: "fr", account: "ar" }, DEFAULT_REGISTRY, ALL_ON);
    expect(r.locale).toBe("fr");
    expect(r.persist).toBe(false);
    expect(explicitLocaleChoice("fr", DEFAULT_REGISTRY, ALL_ON)).toEqual({ ok: true, locale: "fr", persist: true });
  });
  it("2-3: saved account, then device", () => {
    expect(resolveLocale({ account: "es", device: "en" }, DEFAULT_REGISTRY, ALL_ON).source).toBe("account");
    expect(resolveLocale({ device: "en", acceptLanguage: "fr" }, DEFAULT_REGISTRY, ALL_ON)).toMatchObject({ locale: "en", source: "device" });
  });
  it("4: Accept-Language by q, then the system list", () => {
    expect(resolveLocale({ acceptLanguage: "de,fr-CA;q=0.8,en;q=0.4" }, DEFAULT_REGISTRY, ALL_ON)).toMatchObject({ locale: "fr", source: "browser" });
    expect(resolveLocale({ system: ["de-DE", "es-419"] }, DEFAULT_REGISTRY, ALL_ON)).toMatchObject({ locale: "es", source: "system" });
  });
  it("5-6: market default Arabic for Egypt, platform default Arabic", () => {
    expect(resolveLocale({ market: "ar" })).toMatchObject({ locale: "ar", source: "market", dir: "rtl" });
    expect(resolveLocale({})).toMatchObject({ locale: "ar", source: "platform" });
    expect(resolveLocale({ acceptLanguage: "de", system: ["ja"] })).toMatchObject({ locale: "ar", source: "platform" });
  });
  it("skips invalid, unsupported and not-yet-enabled values and records why", () => {
    const r = resolveLocale({ url: "fr", account: "<x>", device: "de", acceptLanguage: null });
    expect(r.locale).toBe("ar");
    expect(r.rejected).toEqual([{ source: "url", value: "fr", reason: "disabled" }, { source: "account", value: "<x>", reason: "invalid" }, { source: "device", value: "de", reason: "unsupported" }]);
  });
  it("explicit choice validates", () => {
    expect(explicitLocaleChoice("zz-ZZ")).toEqual({ ok: false, reason: "unsupported" });
    expect(explicitLocaleChoice("fr")).toEqual({ ok: false, reason: "disabled" });
    expect(explicitLocaleChoice(5)).toEqual({ ok: false, reason: "invalid" });
    expect(explicitLocaleChoice("en-GB")).toEqual({ ok: true, locale: "en", persist: true });
  });
});

describe("fallback policy: regional, base, approved source; never unreviewed critical copy", () => {
  it("chains", () => {
    expect(fallbackChain("fr-CA")).toEqual(["fr-CA", "fr", "en", "ar"]);
    expect(fallbackChain("ar-EG")).toEqual(["ar-EG", "ar", "en"]);
    expect(fallbackChain("es-419")).toEqual(["es-419", "es", "en", "ar"]);
    expect(fallbackChain("de")).toEqual(["ar", "en"]);
  });
  it("UI copy may show a machine draft; critical copy may not", () => {
    const e = { fr: { text: "Prendre rendez-vous", review: "MACHINE_DRAFT" as const }, en: { text: "Book an appointment", review: "SOURCE_APPROVED" as const } };
    expect(pickText(e, "fr", "ui")).toMatchObject({ found: true, tag: "fr", degraded: false });
    expect(pickText(e, "fr-CA", "ui")).toMatchObject({ found: true, tag: "fr", degraded: false });
    for (const d of ["clinical", "consent", "financial", "legal"] as const) {
      expect(DOMAIN_POLICY[d].critical).toBe(true);
      expect(pickText(e, "fr", d)).toMatchObject({ found: true, tag: "en", degraded: true });
    }
  });
  it("critical copy with only unreviewed text refuses instead of showing it", () => {
    expect(pickText({ fr: { text: "x", review: "MACHINE_DRAFT" } }, "fr", "consent")).toEqual({ found: false, reason: "BLOCKED_UNREVIEWED" });
    expect(pickText({}, "fr", "consent")).toEqual({ found: false, reason: "MISSING" });
    expect(pickText({ fr: { text: "x", review: "HUMAN_REVIEWED" } }, "fr", "messaging")).toMatchObject({ found: true });
    expect(pickText({ fr: { text: "x", review: "HUMAN_REVIEWED" } }, "fr", "financial")).toMatchObject({ found: false });
    expect(isEligible("NATIVE_CRITICAL_APPROVED", "financial")).toBe(true);
  });
  it("a prototype name as a tag finds nothing", () => {
    expect(pickText({}, "__proto__", "ui")).toEqual({ found: false, reason: "MISSING" });
  });
});

describe("versioned bundles", () => {
  const base: BundleManifest = { schema: BUNDLE_MANIFEST_SCHEMA, surface: "marketplace-web", namespace: "booking", locale: "fr", version: "1.2.0", sourceLocale: "en", sourceFingerprint: "00112233aabbccdd", fingerprint: "ffeeddcc99887766", keyCount: 42, review: "MACHINE_DRAFT", clearedDomains: ["ui", "marketing"], minClientContract: 2 };
  it("validates a good manifest and names every problem in a bad one", () => {
    expect(validateBundleManifest(base).ok).toBe(true);
    const bad = validateBundleManifest({ ...base, locale: "fr_FR", version: "1", fingerprint: "xyz", review: "NOPE", clearedDomains: ["ui", "pharma"], minClientContract: 0 });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.problems.length).toBeGreaterThanOrEqual(5);
    expect(validateBundleManifest(null).ok).toBe(false);
  });
  it("a machine draft cannot be cleared for a critical domain", () => {
    const r = validateBundleManifest({ ...base, clearedDomains: ["ui", "consent"] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join()).toMatch(/cannot be cleared for consent/);
    expect(validateBundleManifest({ ...base, review: "NATIVE_CRITICAL_APPROVED", clearedDomains: ["ui", "consent"] }).ok).toBe(true);
  });
  it("selects the newest servable version and respects the client contract (old clients get nothing)", () => {
    const v2 = { ...base, version: "1.10.0" };
    expect(selectBundle([base, v2], { surface: "marketplace-web", namespace: "booking", locale: "fr", domain: "ui", clientContract: 2 })?.version).toBe("1.10.0");
    expect(selectBundle([base, v2], { surface: "marketplace-web", namespace: "booking", locale: "fr", domain: "ui", clientContract: 1 })).toBeNull();
    expect(selectBundle([base], { surface: "marketplace-web", namespace: "booking", locale: "fr", domain: "consent", clientContract: 2 })).toBeNull();
    expect(compareSemver("1.10.0", "1.9.9")).toBeGreaterThan(0);
  });
  it("fingerprints are stable, order independent and change with the text; staleness follows the source", () => {
    const a = contentFingerprint({ b: "2", a: "1" });
    expect(a).toBe(contentFingerprint({ a: "1", b: "2" }));
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(contentFingerprint({ a: "1", b: "3" })).not.toBe(a);
    expect(isStale(base, "0000000000000000")).toBe(true);
    expect(isStale(base, base.sourceFingerprint)).toBe(false);
  });
});

describe("number, date and money formatting; EGP minor-unit invariance", () => {
  const FIXTURES: Array<[string, bigint]> = [["699", 69_900n], ["6,990", 699_000n], ["29,990", 2_999_000n]];
  it.each(FIXTURES)("price fixture %s EGP (minor %s) round-trips in every language and numbering", (_label, minor) => {
    for (const id of LOCALE_IDS) {
      for (const numbering of ["latn", "arab"] as const) {
        const text = formatMinorUnits(id, { minor, currency: "EGP" }, { numbering });
        expect(parseFormattedMinorUnits(id, text, "EGP", { numbering })).toBe(minor);
      }
    }
  });
  it("display never alters the stored integer and builds decimals without floating point", () => {
    expect(minorToDecimalString(69_900, 2)).toBe("699.00");
    expect(minorToDecimalString(5, 2)).toBe("0.05");
    expect(minorToDecimalString(-5, 2)).toBe("-0.05");
    expect(minorToDecimalString(9_007_199_254_740_993n, 2)).toBe("90071992547409.93");
    expect(() => minorToDecimalString(1.5, 2)).toThrow();
    expect(formatMinorUnits("fr", { minor: 2_999_000n })).toMatch(/29\s?990,00/);
    expect(formatMinorUnits("en", { minor: 2_999_000n })).toBe("EGP 29,990.00".replace(" ", " "));
  });
  it("Western digits by default in every language including Arabic; Arabic-Indic only when asked", () => {
    expect(formatMinorUnits("ar", { minor: 69_900n })).toMatch(/699/);
    expect(formatMinorUnits("ar", { minor: 69_900n }, { numbering: "arab" })).toMatch(/٦٩٩/);
    expect(intlLocale("fr")).toBe("fr-u-nu-latn");
    expect(intlLocale("ar")).toBe("ar-EG-u-nu-latn");
  });
  it("dates default to the Egypt market zone and the Gregorian calendar in every language", () => {
    const d = new Date("2026-12-31T22:30:00Z"); // 00:30 on 1 Jan 2027 in Cairo (UTC+2)
    for (const id of LOCALE_IDS) expect(formatDate(id, d, { dateStyle: "short" })).toMatch(/2027|27/);
    expect(formatDate("fr", d, { dateStyle: "long" })).toMatch(/janvier/);
    expect(formatDate("es", d, { dateStyle: "long" })).toMatch(/enero/);
  });
});

describe("pseudo-expansion", () => {
  it("expands, accents and brackets while keeping placeholders and markup exactly", () => {
    const src = "Hello {{name}}, you have {count} new <b>messages</b> &amp; %s items";
    const p = pseudoLocalize(src);
    expect(p.startsWith("[")).toBe(true);
    expect(p.endsWith("]")).toBe(true);
    expect(placeholdersOf(p)).toEqual(placeholdersOf(src));
    for (const token of ["{{name}}", "{count}", "<b>", "</b>", "&amp;", "%s"]) expect(p).toContain(token);
    expect(p).not.toContain("Hello");
    expect(p.length).toBeGreaterThan(src.length * 1.2);
  });
  it("tree mode keeps keys and structure; rtl mode wraps in a bidi override", () => {
    const t = pseudoLocalizeTree({ a: { b: "Save" }, list: ["One", "Two"], n: 3 });
    expect(Object.keys(t)).toEqual(["a", "list", "n"]);
    expect(t.n).toBe(3);
    expect(t.a.b).toMatch(/^\[.*\]$/);
    expect(t.a.b).not.toContain("Save");
    expect(pseudoLocalize("Save", { mode: "rtl" })).toBe("‏‮Save‬");
    expect(pseudoLocalize("Save", { expansion: 0, brackets: false })).toBe("Šàṽé");
  });
});

describe("L01 coverage matrix", () => {
  const surface = {
    id: "demo-web", repo: "kiorly-demo", sourceLocale: "en",
    catalogues: {
      en: { book: "Book an appointment", hello: "Hello {{name}}", brand: "Kiorly", items_one: "{{count}} item", items_other: "{{count}} items", nested: { ok: "OK" } },
      ar: { book: "احجز موعدًا", hello: "مرحبًا {{name}}", brand: "Kiorly", items_zero: "لا عناصر", items_one: "عنصر", items_two: "عنصران", items_few: "{{count}} عناصر", items_many: "{{count}} عنصرًا", items_other: "{{count}} عنصر", nested: { ok: "حسنًا" } },
      fr: { book: "Prendre rendez-vous", hello: "Bonjour {{nom}}", brand: "Kiorly", items_one: "{{count}} élément", nested: { ok: "OK" }, extra: "x" },
    },
    review: { fr: "MACHINE_DRAFT" as const }, doNotTranslate: ["Kiorly", "OK"],
  };
  const rows = buildCoverageRows([surface]);
  const by = (l: string) => rows.find((r) => r.locale === l)!;
  it("counts missing, extra, placeholder drift and incomplete plural sets per language", () => {
    expect(by("ar")).toMatchObject({ missing: 0, placeholderMismatch: 0, pluralIncomplete: 0, sameAsSource: 0 });
    expect(by("fr")).toMatchObject({ review: "MACHINE_DRAFT", placeholderMismatch: 1, pluralIncomplete: 1, extra: 1 });
    expect(by("fr").missing).toBe(1); // items_other
    expect(by("es")).toMatchObject({ present: 0, missing: Object.keys(flattenCatalogue(surface.catalogues.en)).length });
  });
  it("L01 gate: complete only when nothing is missing, empty, drifted or plural-incomplete; same-as-source is reported not gating", () => {
    expect(by("ar").complete).toBe(true);
    expect(by("fr").complete).toBe(false);
    expect(by("es").complete).toBe(false);
    const md = renderCoverageMarkdown(rows);
    expect(md).toContain("| demo-web | kiorly-demo | fr | MACHINE_DRAFT |");
    expect(md).toMatch(/PASS/);
    expect(md).toMatch(/OPEN/);
  });
});

describe("adding a fifth language needs data only (synthetic test)", () => {
  const pt: LocaleDef = { id: "pt", bcp47: "pt", autonym: "Português", englishName: "Portuguese", dir: "ltr", script: "Latn", pluralCategories: ["one", "many", "other"], intl: "pt", numbering: "latn", firstDayOfWeek: 0, formality: "formal", addressForm: "n/a", sourceLocale: false, approvedFallback: ["en"] };
  const he: LocaleDef = { id: "he", bcp47: "he", autonym: "עברית", englishName: "Hebrew", dir: "rtl", script: "Hebr", pluralCategories: ["one", "two", "other"], intl: "he", numbering: "latn", firstDayOfWeek: 0, formality: "neutral", addressForm: "n/a", sourceLocale: false, approvedFallback: ["en", "ar"] };
  const reg = extendRegistry(DEFAULT_REGISTRY, [pt, he]);
  const support: LocaleSupport = { ...ALL_ON, pt: { selectable: true, indexable: false, messaging: false }, he: { selectable: false, indexable: false, messaging: false } };
  it("registers without touching any source file, and the original registry is unchanged", () => {
    expect(reg.order).toEqual(["ar", "en", "fr", "es", "pt", "he"]);
    expect(DEFAULT_REGISTRY.order).toEqual(["ar", "en", "fr", "es"]);
    expect(dirOf("he", reg)).toBe("rtl");
    expect(() => extendRegistry(reg, [pt])).toThrow(/already registered/);
    expect(() => extendRegistry(DEFAULT_REGISTRY, [{ ...pt, id: "xx", approvedFallback: ["nope"] }])).toThrow(/unknown fallback/);
  });
  it("normalisation, negotiation, resolution, fallback, plural and formatting all work for the new language", () => {
    expect(toLocaleId("pt-BR", reg)).toBe("pt");
    expect(toLocaleId("pt-BR")).toBeNull();
    expect(negotiateLocale("pt-PT,fr;q=0.5", reg, support).locale).toBe("pt");
    expect(resolveLocale({ url: "pt-BR" }, reg, support)).toMatchObject({ locale: "pt", source: "url", dir: "ltr" });
    expect(resolveLocale({ url: "he" }, reg, support).rejected[0]).toMatchObject({ reason: "disabled" });
    expect(fallbackChain("pt-BR", reg)).toEqual(["pt-BR", "pt", "en"]);
    expect(pluralCategory("pt", 1, reg)).toBe("one");
    expect(formatMinorUnits("pt", { minor: 69_900n }, { registry: reg })).toMatch(/699/);
    expect(parseFormattedMinorUnits("pt", formatMinorUnits("pt", { minor: 2_999_000n }, { registry: reg }), "EGP", { registry: reg })).toBe(2_999_000n);
    expect(pickText({ pt: { text: "Marcar consulta", review: "MACHINE_DRAFT" } }, "pt-BR", "ui", reg)).toMatchObject({ found: true, tag: "pt" });
    expect(pickText({ pt: { text: "x", review: "MACHINE_DRAFT" } }, "pt", "consent", reg)).toMatchObject({ found: false });
  });
  it("the coverage matrix gains the row automatically", () => {
    const rows = buildCoverageRows([{ id: "s", repo: "r", sourceLocale: "en", catalogues: { en: { a: "Hello" }, pt: { a: "Olá" } } }], reg);
    expect(rows.map((r) => r.locale)).toEqual(["ar", "fr", "es", "pt", "he"]);
    expect(rows.find((r) => r.locale === "pt")?.complete).toBe(true);
  });
});

describe("module hygiene", () => {
  const dir = new URL("../src/i18n/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));
  it("is isomorphic: no node: imports, Buffer or process in the shared module (browser, Expo and edge import it)", () => {
    for (const f of files) {
      const src = readFileSync(new URL(f, dir), "utf8");
      expect(src, f).not.toMatch(/from\s+["']node:/);
      expect(src, f).not.toMatch(/\bBuffer\b|\bprocess\./);
    }
  });
  it("uses no legacy brand word", () => {
    for (const f of files) expect(readFileSync(new URL(f, dir), "utf8").toLowerCase(), f).not.toContain(["kio", "rex"].join(""));
  });
  it("DEFAULT_SUPPORT is frozen data covering every default language", () => {
    for (const id of LOCALE_IDS) expect(DEFAULT_SUPPORT[id]).toBeDefined();
    expect(Object.isFrozen(DEFAULT_SUPPORT)).toBe(true);
  });
});
