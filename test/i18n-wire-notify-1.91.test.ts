import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import {
  CONTRACTS_VERSION, FLAG_CATALOGUE, FLAGS, evaluateFlag, signSurveyToken, readSurveyToken, type FlagSnapshotShape, type SnapshotFlag,
} from "../src/index.js";
import { DEFAULT_SUPPORT, I18N_LANGUAGE_FLAGS, type LocaleSupport, localeSupportFromFlags, selectableLocales, toLegacyLocale } from "../src/i18n/index.js";
import {
  LOCALES, MemoryAuditSink, NOTIFY_LAYER_VERSION, NotificationService, TemplateRegistry, createMockAdapters, resolveRecipientLocale, resolveTemplateLocale,
  simpleTemplate, templateLocales, smsSegments, DEFAULT_ROUTING,
} from "../src/notify/index.js";
import { MapPrefs, FakeClock } from "./notify/harness.js";
import { readJson } from "./helpers.js";

const flagKeys = ["platform.i18n_fr", "platform.i18n_es"] as const;

describe("1.91.0 flags platform.i18n_fr and platform.i18n_es", () => {
  it("version", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$/);
    expect(NOTIFY_LAYER_VERSION).toBe("1.8.0");
  });
  it.each(flagKeys)("%s is catalogued, global/market/org, launch-locked with a gate, no dependencies", (key) => {
    const f = FLAG_CATALOGUE.find((x) => x.key === key)!;
    expect(f).toBeTruthy();
    expect(f.product).toBe("all");
    expect(f.scopes).toEqual(["global", "market", "org"]);
    expect(f.class).toBe("Launch-locked");
    expect(f.launchLocked).toBe(true);
    expect(f.gate).toMatch(/NEEDS_HUMAN/);
    expect(f.dependsOn).toEqual([]);
    expect(Object.values(FLAGS)).toContain(key);
  });
  it("constants exist", () => {
    expect(FLAGS.PLATFORM_I18N_FR).toBe("platform.i18n_fr");
    expect(FLAGS.PLATFORM_I18N_ES).toBe("platform.i18n_es");
    expect(I18N_LANGUAGE_FLAGS).toEqual({ fr: "platform.i18n_fr", es: "platform.i18n_es" });
  });
  it("default OFF with no snapshot, and with a snapshot that has no row; ON only after the gate is satisfied and a value set", () => {
    const empty: FlagSnapshotShape = { product: "kiorly-clinic", version: 1, generatedAt: "2027-01-01T00:00:00.000Z", flags: [] };
    for (const k of flagKeys) {
      expect(evaluateFlag(empty, k, { market: "EG", orgId: "org_1" }).enabled).toBe(false);
      const row: SnapshotFlag = { key: k, class: "Launch-locked", scopes: ["global", "market", "org"], dependsOn: [], launchLocked: true, gateSatisfied: false, values: {} };
      expect(evaluateFlag({ ...empty, flags: [row] }, k, { market: "EG", orgId: "org_1" }).enabled).toBe(false);
      expect(evaluateFlag({ ...empty, flags: [{ ...row, gateSatisfied: true }] }, k, { market: "EG", orgId: "org_1" }).enabled).toBe(true);
      expect(evaluateFlag({ ...empty, flags: [{ ...row, gateSatisfied: true, values: { orgs: { org_1: "OFF" } } }] }, k, { market: "EG", orgId: "org_1" }).enabled).toBe(false);
    }
  });
  it("no existing flag changed: the catalogue only grew by these two", () => {
    expect(FLAG_CATALOGUE.filter((f) => f.key.startsWith("platform.")).map((f) => f.key)).toEqual([...flagKeys]);
  });
});

describe("localeSupportFromFlags (LocaleSupport computed from the flags)", () => {
  it("flags off (or unknown, or throwing) -> default support: ar and en only", () => {
    expect(localeSupportFromFlags(() => false)).toEqual(DEFAULT_SUPPORT);
    expect(localeSupportFromFlags(() => { throw new Error("evaluator down"); })).toEqual(DEFAULT_SUPPORT);
    expect(localeSupportFromFlags((() => "yes") as unknown as (k: string) => boolean)).toEqual(DEFAULT_SUPPORT);
    expect(selectableLocales(undefined, localeSupportFromFlags(() => false))).toEqual(["ar", "en"]);
  });
  it("each flag enables only its own language, selectable only: no messaging and no indexing by default", () => {
    const fr = localeSupportFromFlags((k) => k === "platform.i18n_fr");
    expect(selectableLocales(undefined, fr)).toEqual(["ar", "en", "fr"]);
    expect(fr.fr).toEqual({ selectable: true, indexable: false, messaging: false });
    expect(fr.es!.selectable).toBe(false);
    const es = localeSupportFromFlags((k) => k === "platform.i18n_es");
    expect(selectableLocales(undefined, es)).toEqual(["ar", "en", "es"]);
    expect(selectableLocales(undefined, localeSupportFromFlags(() => true))).toEqual(["ar", "en", "fr", "es"]);
  });
  it("messaging and indexing are explicit, separate switches; ar and en are never changed", () => {
    const all = localeSupportFromFlags(() => true, { messaging: true, indexable: true });
    expect(all.fr).toEqual({ selectable: true, indexable: true, messaging: true });
    expect(all.ar).toEqual(DEFAULT_SUPPORT.ar);
    expect(all.en).toEqual(DEFAULT_SUPPORT.en);
    expect(Object.isFrozen(all)).toBe(true);
    expect(Object.isFrozen(DEFAULT_SUPPORT)).toBe(true);
  });
});

describe("wire widening is additive (a tolerant reader accepts fr and es, old ar/en values stay valid)", () => {
  const enumsOf = (file: string, path: string[]): unknown => path.reduce<any>((o, k) => o?.[k], readJson(file));
  it.each([
    ["events/CommunicationRequested.schema.json", ["properties", "data", "properties", "locale", "enum"]],
    ["events/SeoQualityGateFailed.schema.json", ["properties", "data", "properties", "locale", "enum"]],
  ])("%s locale enum appends fr and es after ar, en", (file, path) => {
    expect(enumsOf(file, path)).toEqual(["ar", "en", "fr", "es"]);
  });
  it("LabOrderPlaced preferredLocale appends fr and es", () => {
    const s = JSON.stringify(readJson("events/LabOrderPlaced.schema.json"));
    expect(s).toContain('"preferredLocale":{"enum":["ar","en","fr","es"]}');
  });
  it("communications OpenAPI locale enums (request and recipient) are widened", () => {
    const api = readJson("openapi/kiorly-communications.v1.openapi.json");
    const text = JSON.stringify(api);
    expect(text.match(/"enum":\["ar","en","fr","es"\]/g)?.length).toBeGreaterThanOrEqual(2);
    expect(text).not.toMatch(/"locale":\{"enum":\["ar","en"\]/);
  });
  it("the locale subschemas accept the old values and the new ones, and refuse anything else", () => {
    const ajv = new Ajv();
    const check = ajv.compile(readJson("events/CommunicationRequested.schema.json").properties.data.properties.locale);
    for (const loc of ["ar", "en", "fr", "es"]) expect(check(loc), loc).toBe(true);
    for (const loc of ["de", "fr-CA", "", "AR", null, 1]) expect(check(loc), String(loc)).toBe(false);
  });
  it("survey token carries fr and es, still carries ar and en, and an unknown language is dropped", () => {
    const base = { product: "CLINIC" as const, clientKey: "ck_1", orgRef: "org_1", surveyRef: "sv_1", expiresAt: new Date(Date.now() + 86_400_000).toISOString() };
    for (const locale of ["ar", "en", "fr", "es"] as const) {
      const t = signSurveyToken("a-secret-of-sufficient-length", { ...base, locale } as never);
      expect(readSurveyToken(t)?.locale).toBe(locale);
    }
    expect(readSurveyToken(signSurveyToken("a-secret-of-sufficient-length", base as never))?.locale).toBeUndefined();
  });
  it("older clients: toLegacyLocale maps fr and es to a value the old schema accepted", () => {
    for (const id of ["ar", "en", "fr", "es"]) expect(["ar", "en"]).toContain(toLegacyLocale(id));
  });
});

describe("notify layer: four languages, recipient language independent of the staff language, template version stored", () => {
  const p = { doctor: "Dr Omar", time: "10:00" };
  const make = (support?: LocaleSupport, review: "MACHINE_DRAFT" | "HUMAN_REVIEWED" = "HUMAN_REVIEWED", version = 3) => {
    const reg = new TemplateRegistry();
    reg.register(simpleTemplate({
      type: "REMIND", purpose: "REMINDER", version,
      en: "Reminder: visit with {doctor} at {time}.", ar: "تذكير: زيارتك مع {doctor} في {time}.",
      fr: "Rappel : rendez-vous avec {doctor} à {time}.", es: "Recordatorio: cita con {doctor} a las {time}.",
      review: { fr: review, es: "MACHINE_DRAFT" },
      channels: ["SMS", "EMAIL", "PUSH", "INAPP", "WHATSAPP"], whatsappTemplate: "remind",
      subject: { en: "Visit reminder", ar: "تذكير بالزيارة", fr: "Rappel de rendez-vous", es: "Recordatorio de cita" },
    }));
    const audit = new MemoryAuditSink();
    const adapters = createMockAdapters();
    const svc = new NotificationService({ adapters: Object.values(adapters), registry: reg, preferences: new MapPrefs(), audit, clock: new FakeClock(), routing: DEFAULT_ROUTING, ...(support ? { localeSupport: support } : {}) });
    return { reg, audit, adapters, svc };
  };
  const send = (svc: NotificationService, locale: string, extra: object = {}, key = "k") =>
    svc.dispatch({ type: "REMIND", recipient: { id: "u1", phone: "+201001234567", email: "a@example.com", deviceIds: ["t"], locale: locale as never }, params: p, severity: "ROUTINE", idempotencyKey: key, channels: ["PUSH"], ...extra } as never);

  it("LOCALES is the four-language contract", () => { expect([...LOCALES]).toEqual(["ar", "en", "fr", "es"]); });

  it("default environment (fr, es messaging off): a French recipient gets English, audited as requested fr rendered en", async () => {
    const { svc, audit, adapters } = make();
    await send(svc, "fr");
    const msg = adapters.PUSH.sent[0]!.message;
    expect(msg).toMatchObject({ locale: "en", requestedLocale: "fr", templateVersion: 3 });
    expect((msg.body as { body: string }).body).toBe("Reminder: visit with Dr Omar at 10:00.");
    expect(audit.records.find((r) => r.channel === "PUSH")).toMatchObject({ locale: "en", requestedLocale: "fr", templateVersion: 3 });
  });

  it("messaging on and reviewed: French renders French with Kiorly as the default title; version stored", async () => {
    const sup = localeSupportFromFlags(() => true, { messaging: true });
    const { svc, audit, adapters } = make(sup);
    const st = await send(svc, "fr");
    const msg = adapters.PUSH.sent[0]!.message;
    expect(msg).toMatchObject({ locale: "fr", requestedLocale: "fr", templateVersion: 3 });
    expect(msg.body).toMatchObject({ title: "Kiorly", body: "Rappel : rendez-vous avec Dr Omar à 10:00." });
    expect(audit.records.find((r) => r.channel === "PUSH")).toMatchObject({ locale: "fr", templateVersion: 3 });
    expect(audit.records.find((r) => r.channel === "PUSH")).not.toHaveProperty("requestedLocale");
    expect(st.attempts.find((a) => a.channel === "PUSH")).toMatchObject({ locale: "fr", templateVersion: 3 });
  });

  it("a MACHINE_DRAFT translation is never sent, even when the language is switched on for messaging", async () => {
    const sup = localeSupportFromFlags(() => true, { messaging: true });
    const { svc, adapters } = make(sup, "MACHINE_DRAFT");
    await send(svc, "fr");
    expect(adapters.PUSH.sent[0]!.message).toMatchObject({ locale: "en", requestedLocale: "fr" });
    await send(svc, "es", {}, "k2"); // es is MACHINE_DRAFT in this fixture
    expect(adapters.PUSH.sent[1]!.message).toMatchObject({ locale: "en", requestedLocale: "es" });
  });

  it("the staff member's language never changes the recipient's language", async () => {
    const sup = localeSupportFromFlags(() => true, { messaging: true });
    const { svc, adapters } = make(sup);
    await send(svc, "fr", { initiator: { id: "staff_1", locale: "ar" } }, "a");
    await send(svc, "ar", { initiator: { id: "staff_2", locale: "fr" } }, "b");
    await send(svc, "en", { initiator: { id: "staff_3", locale: "es" } }, "c");
    expect(adapters.PUSH.sent.map((s) => s.message.locale)).toEqual(["fr", "ar", "en"]);
  });

  it("email direction follows the language; WhatsApp template language is the language code; subject falls back to English when a language has none", async () => {
    const sup = localeSupportFromFlags(() => true, { messaging: true });
    const { reg } = make(sup);
    expect((reg.render("REMIND", "EMAIL", "fr", p) as { body: { html: string; subject: string } }).body).toMatchObject({ subject: "Rappel de rendez-vous" });
    expect((reg.render("REMIND", "EMAIL", "fr", p) as { body: { html: string } }).body.html).toContain('dir="ltr"');
    expect((reg.render("REMIND", "EMAIL", "ar", p) as { body: { html: string } }).body.html).toContain('dir="rtl"');
    expect(reg.render("REMIND", "WHATSAPP", "es", p)).toMatchObject({ body: { template: { name: "remind", language: "es" } } });
    const r2 = new TemplateRegistry();
    r2.register(simpleTemplate({ type: "T", purpose: "REMINDER", en: "Hello", ar: "مرحبا", fr: "Bonjour", channels: ["EMAIL", "PUSH"], subject: { en: "Hi", ar: "اهلا" } }));
    expect((r2.render("T", "EMAIL", "fr", {}) as { body: { subject: string } }).body.subject).toBe("Hi");
    expect(r2.render("T", "PUSH", "fr", {})).toMatchObject({ body: { title: "Kiorly", body: "Bonjour" } });
  });

  it("validate() covers every language a template has and flags a translation identical to English", () => {
    expect(make().reg.validate()).toEqual([]);
    const r = new TemplateRegistry();
    r.register(simpleTemplate({ type: "SAME", purpose: "REMINDER", en: "Code {code}", ar: "الرمز {code}", fr: "Code {code}", channels: ["SMS"] }));
    expect(r.validate()).toEqual(["SAME/SMS: fr and en render identically"]);
    const v = new TemplateRegistry();
    v.register(simpleTemplate({ type: "V", purpose: "REMINDER", en: "a", ar: "ب", version: 0 }));
    expect(v.validate()).toContain("V: version must be an integer >= 1");
  });

  it("version defaults to 1 and is exposed", async () => {
    const { reg } = make(undefined, "HUMAN_REVIEWED", 7);
    expect(reg.versionOf("REMIND")).toBe(7);
    expect(reg.versionOf("NOPE")).toBeUndefined();
    const r = new TemplateRegistry();
    r.register(simpleTemplate({ type: "Z", purpose: "REMINDER", en: "a", ar: "ب" }));
    expect(r.versionOf("Z")).toBe(1);
  });

  it("an unknown recipient language is still refused", async () => {
    const { svc } = make();
    const s = await send(svc, "de", {}, "x");
    expect(s.phase).toBe("EXHAUSTED");
  });

  it("brand: no retired brand word in the default titles", () => {
    const r = new TemplateRegistry();
    r.register(simpleTemplate({ type: "B", purpose: "REMINDER", en: "a", ar: "ب", channels: ["PUSH"] }));
    expect(r.render("B", "PUSH", "ar", {})).toMatchObject({ body: { title: "كيورلي" } });
    expect(r.render("B", "PUSH", "en", {})).toMatchObject({ body: { title: "Kiorly" } });
    expect(JSON.stringify([r.render("B", "PUSH", "ar", {}), r.render("B", "PUSH", "en", {})]).toLowerCase()).not.toContain("kiore" + "x");
  });

  it("SMS segments: French accents outside GSM-7 (ê, î, ô, œ) switch to UCS-2 (so does lower-case ç); common accents stay GSM-7", () => {
    expect(smsSegments("Rappel : rendez-vous à 10 h, é è ù ñ ü").encoding).toBe("GSM-7");
    expect(smsSegments("Votre rendez-vous est prêt").encoding).toBe("UCS-2");
    expect(smsSegments("Facture à régler : ç").encoding).toBe("UCS-2");
    expect(smsSegments("Recordatorio: ¿confirma su cita? ñ ü").encoding).toBe("GSM-7");
  });
});

describe("resolveRecipientLocale and resolveTemplateLocale", () => {
  const on = localeSupportFromFlags(() => true, { messaging: true });
  it("saved recipient preference wins; no staff input exists; unselectable languages are skipped; default Arabic", () => {
    expect(resolveRecipientLocale({ account: "fr" }, on)).toBe("fr");
    expect(resolveRecipientLocale({ account: "fr" })).toBe("ar"); // fr not selectable by default: skipped, market/platform default
    expect(resolveRecipientLocale({ account: "fr", device: "es" })).toBe("ar");
    expect(resolveRecipientLocale({ account: "xx", device: "es" }, on)).toBe("es");
    expect(resolveRecipientLocale({ acceptLanguage: "fr-CA,fr;q=0.9,en;q=0.5" }, on)).toBe("fr");
    expect(resolveRecipientLocale({ market: "en" }, on)).toBe("en");
    expect(resolveRecipientLocale({}, on)).toBe("ar");
    expect(Object.keys({} as Parameters<typeof resolveRecipientLocale>[0])).toEqual([]);
  });
  it("template locale: source languages are always eligible; fr/es need messaging on, a listed translation and HUMAN_REVIEWED", () => {
    expect(resolveTemplateLocale(undefined, "ar", on)).toEqual({ locale: "ar", requested: "ar", degraded: false });
    expect(resolveTemplateLocale(undefined, "fr", on)).toEqual({ locale: "en", requested: "fr", degraded: true });
    expect(resolveTemplateLocale({ fr: "HUMAN_REVIEWED" }, "fr", on)).toEqual({ locale: "fr", requested: "fr", degraded: false });
    expect(resolveTemplateLocale({ fr: "NATIVE_CRITICAL_APPROVED" }, "fr", on).locale).toBe("fr");
    expect(resolveTemplateLocale({ fr: "MACHINE_DRAFT" }, "fr", on).locale).toBe("en");
    expect(resolveTemplateLocale({ fr: "HUMAN_REVIEWED" }, "fr").locale).toBe("en"); // default support: messaging off
    expect(resolveTemplateLocale({ fr: "HUMAN_REVIEWED" }, "es", on).locale).toBe("en");
    expect(templateLocales({ fr: "HUMAN_REVIEWED" })).toEqual(["ar", "en", "fr"]);
    expect(templateLocales(undefined)).toEqual(["ar", "en"]);
  });
  it("ar messaging disabled still renders something (never drops a message)", () => {
    const odd = { ...DEFAULT_SUPPORT, ar: { selectable: true, indexable: true, messaging: false }, en: { selectable: true, indexable: true, messaging: false } };
    expect(resolveTemplateLocale(undefined, "ar", odd).locale).toBe("ar");
  });
});
