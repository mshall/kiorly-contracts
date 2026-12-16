import type { ReviewStatus } from "../i18n/fallback.js";
import { localeDef } from "../i18n/registry.js";
import { type TemplateLocaleReview, templateLocales } from "./locale.js";
import { PhiGuard } from "./phi.js";
import type { Channel, ChannelBodyMap, Locale, Purpose, Reason } from "./types.js";

export interface RenderContext {
  locale: Locale;
  params: Record<string, string | number>;
  /** Substitute `{name}` placeholders from params. Missing keys render as an empty string. */
  t(text: string): string;
}

export type ChannelRenderer<C extends Channel> = (ctx: RenderContext) => ChannelBodyMap[C];
export type ChannelRenderers = { [C in Channel]?: ChannelRenderer<C> };

export interface TemplateDefinition {
  /** Intent code, e.g. APPOINTMENT_REMINDER. */
  type: string;
  purpose: Purpose;
  /** PHI-free guard: the ONLY param keys an intent may carry. Anything else is rejected. */
  allowedParams: readonly string[];
  /** Subset of allowedParams that must be present. Default none. */
  requiredParams?: readonly string[];
  /** Skip quiet hours for this template even when severity is not CRITICAL. */
  quietBypass?: boolean;
  /** Max SMS segments (overrides the service default). */
  smsMaxSegments?: number;
  /**
   * Version of this template's text (integer >= 1, default 1). Stored with every attempt in the audit record so a sent message can be traced to the
   * exact wording. Bump it whenever any language's text changes.
   */
  version?: number;
  /**
   * Review status of each non-source translation (1.91.0). ar and en are always available (SOURCE_APPROVED). A language that is not listed here is NOT
   * available for this template and recipients fall back to the approved source language. Messaging needs HUMAN_REVIEWED or better, so a MACHINE_DRAFT
   * entry is validated but never sent.
   */
  localeReview?: TemplateLocaleReview;
  /** Per-channel renderers; each receives the locale (ar, en, fr or es; only languages the template has) and returns the channel body. */
  channels: ChannelRenderers;
  /** Sample params used by registry.validate() to prove every channel renders in both locales. */
  sampleParams?: Record<string, string | number>;
}

export type RenderResult<C extends Channel> =
  | { ok: true; body: ChannelBodyMap[C] }
  | { ok: false; reason: Reason; detail?: string };

export function interpolate(text: string, params: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? ""));
}

// ── SMS segments ──
const GSM7 = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM7_EXT = "^{}\\[~]|€\f";

export interface SmsSegments { encoding: "GSM-7" | "UCS-2"; length: number; segments: number }

/** Segment count: GSM-7 160 / 153 per part, UCS-2 (Arabic, emoji) 70 / 67 per part. */
export function smsSegments(text: string): SmsSegments {
  let septets = 0; let gsm = true;
  for (const ch of text) {
    if (GSM7.includes(ch)) septets += 1;
    else if (GSM7_EXT.includes(ch)) septets += 2;
    else { gsm = false; break; }
  }
  if (gsm) return { encoding: "GSM-7", length: septets, segments: septets === 0 ? 0 : septets <= 160 ? 1 : Math.ceil(septets / 153) };
  const units = text.length; // UTF-16 code units
  return { encoding: "UCS-2", length: units, segments: units <= 70 ? 1 : Math.ceil(units / 67) };
}

export interface RegistryOptions {
  phiGuard?: PhiGuard;
  /** Default max SMS segments. */
  smsMaxSegments?: number;
}

export class TemplateRegistry {
  private readonly defs = new Map<string, TemplateDefinition>();
  private readonly phi: PhiGuard;
  private readonly smsMax: number;
  constructor(opts: RegistryOptions = {}) {
    this.phi = opts.phiGuard ?? new PhiGuard();
    this.smsMax = opts.smsMaxSegments ?? 4;
  }

  register(def: TemplateDefinition): this {
    if (this.defs.has(def.type)) throw new Error(`template ${def.type} already registered`);
    const missing = (def.requiredParams ?? []).filter((k) => !def.allowedParams.includes(k));
    if (missing.length) throw new Error(`template ${def.type}: requiredParams not in allowedParams: ${missing.join(",")}`);
    this.defs.set(def.type, def);
    return this;
  }
  get(type: string): TemplateDefinition | undefined { return this.defs.get(type); }
  has(type: string): boolean { return this.defs.has(type); }
  types(): string[] { return [...this.defs.keys()]; }
  hasChannel(type: string, channel: Channel): boolean { return !!this.defs.get(type)?.channels[channel]; }

  /** Param guard shared by render() and the service: allow-list and required keys. */
  checkParams(def: TemplateDefinition, params: Record<string, unknown>): { reason: Reason; detail: string } | null {
    const extra = Object.keys(params).filter((k) => !def.allowedParams.includes(k));
    if (extra.length) return { reason: "PARAM_NOT_ALLOWED", detail: extra.join(",") };
    const missing = (def.requiredParams ?? []).filter((k) => params[k] === undefined || params[k] === "");
    if (missing.length) return { reason: "PARAM_MISSING", detail: missing.join(",") };
    return null;
  }

  render<C extends Channel>(type: string, channel: C, locale: Locale, params: Record<string, string | number> = {}): RenderResult<C> {
    const def = this.defs.get(type);
    if (!def) return { ok: false, reason: "UNKNOWN_TYPE", detail: type };
    const bad = this.checkParams(def, params);
    if (bad) return { ok: false, ...bad };
    const renderer = def.channels[channel] as ChannelRenderer<C> | undefined;
    if (!renderer) return { ok: false, reason: "NO_TEMPLATE", detail: channel };
    let body: ChannelBodyMap[C];
    try { body = renderer({ locale, params, t: (s) => interpolate(s, params) }); }
    catch (e) { return { ok: false, reason: "RENDER_ERROR", detail: String(e instanceof Error ? e.message : e).slice(0, 120) }; }
    if (channel === "SMS") {
      const seg = smsSegments((body as { text: string }).text);
      const max = def.smsMaxSegments ?? this.smsMax;
      if (seg.segments > max) return { ok: false, reason: "SMS_TOO_LONG", detail: `${seg.segments}>${max}` };
    }
    const hits = this.phi.scan(channel, body);
    if (hits.length) return { ok: false, reason: "PHI_BLOCKED", detail: hits.join(",") };
    return { ok: true, body };
  }

  /** Version of a registered template (1 when it declares none), or undefined for an unknown type. */
  versionOf(type: string): number | undefined {
    const d = this.defs.get(type);
    return d ? (d.version ?? 1) : undefined;
  }

  /** Dev/CI check: every registered channel renders in every language the template has (ar, en and any in localeReview) with the sample params. Returns problems (empty = ok). */
  validate(): string[] {
    const problems: string[] = [];
    for (const def of this.defs.values()) {
      const v = def.version ?? 1;
      if (!Number.isInteger(v) || v < 1) problems.push(`${def.type}: version must be an integer >= 1`);
      const locales = templateLocales(def.localeReview);
      const params = def.sampleParams ?? Object.fromEntries(def.allowedParams.map((k) => [k, "x"]));
      for (const channel of Object.keys(def.channels) as Channel[]) {
        const rendered = new Map<string, string>();
        for (const locale of locales) {
          const r = this.render(def.type, channel, locale, params);
          if (!r.ok) problems.push(`${def.type}/${channel}/${locale}: ${r.reason}${r.detail ? ` (${r.detail})` : ""}`);
          else rendered.set(locale, JSON.stringify(r.body));
        }
        const en = rendered.get("en");
        for (const [locale, body] of rendered) if (locale !== "en" && body === en) problems.push(`${def.type}/${channel}: ${locale} and en render identically`);
      }
    }
    return problems;
  }
}

export interface SimpleTemplateInput {
  type: string;
  purpose: Purpose;
  en: string;
  ar: string;
  /** French text (formal register). Optional; when given it is available only after `review.fr` reaches HUMAN_REVIEWED (default MACHINE_DRAFT). */
  fr?: string;
  /** Spanish text (usted). Same rules as `fr`. */
  es?: string;
  /** Review status of the optional translations. Default MACHINE_DRAFT for a language that has text. */
  review?: { fr?: ReviewStatus; es?: ReviewStatus };
  /** Template text version, default 1. */
  version?: number;
  /** Default: the `{placeholders}` found in every language given. */
  allowedParams?: readonly string[];
  requiredParams?: readonly string[];
  quietBypass?: boolean;
  smsMaxSegments?: number;
  /** Channels to enable. Default SMS, PUSH, INAPP. */
  channels?: readonly Channel[];
  /** Email subject (ar/en). Default: the first 60 characters of the text. */
  subject?: { en: string; ar: string; fr?: string; es?: string };
  /** WhatsApp template name (enables the template form; otherwise free text only). */
  whatsappTemplate?: string;
  /** Push / in-app title. */
  title?: { en: string; ar: string; fr?: string; es?: string };
  /** Deep link for push / in-app (placeholders allowed). */
  deepLink?: string;
  sampleParams?: Record<string, string | number>;
}

const placeholders = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
/** Brand name shown as the default push / in-app title. The Arabic form is the transliteration used across the platform. */
export const DEFAULT_TITLE: Readonly<Record<Locale, string>> = Object.freeze({ ar: "كيورلي", en: "Kiorly", fr: "Kiorly", es: "Kiorly" });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Build a TemplateDefinition from one ar/en text pair; the shape most reminders and receipts need. */
export function simpleTemplate(i: SimpleTemplateInput): TemplateDefinition {
  const texts: Partial<Record<Locale, string>> = { en: i.en, ar: i.ar, ...(i.fr !== undefined ? { fr: i.fr } : {}), ...(i.es !== undefined ? { es: i.es } : {}) };
  const allowed = i.allowedParams ?? [...new Set(Object.values(texts).flatMap((t) => placeholders(t!)))];
  const channels = i.channels ?? ["SMS", "PUSH", "INAPP"];
  const text = (c: RenderContext) => c.t(texts[c.locale] ?? i.en);
  const title = (c: RenderContext) => (i.title ? c.t(i.title[c.locale] ?? i.title.en) : DEFAULT_TITLE[c.locale]);
  const pick = (m: { en: string; ar: string; fr?: string; es?: string }, c: RenderContext) => c.t(m[c.locale] ?? m.en);
  const link = (c: RenderContext) => (i.deepLink ? c.t(i.deepLink) : undefined);
  const r: ChannelRenderers = {};
  if (channels.includes("SMS")) r.SMS = (c) => ({ text: text(c) });
  if (channels.includes("EMAIL")) r.EMAIL = (c) => ({ subject: i.subject ? pick(i.subject, c) : text(c).slice(0, 60), text: text(c), html: `<p dir="${localeDef(c.locale).dir}">${esc(text(c))}</p>` });
  if (channels.includes("WHATSAPP")) {
    r.WHATSAPP = (c) => i.whatsappTemplate
      ? { template: { name: i.whatsappTemplate, language: c.locale, vars: Object.fromEntries(allowed.map((k) => [k, String(c.params[k] ?? "")])) } }
      : { text: text(c) };
  }
  if (channels.includes("PUSH")) r.PUSH = (c) => ({ title: title(c), body: text(c), ...(link(c) ? { data: { deepLink: link(c)! } } : {}) });
  if (channels.includes("INAPP")) r.INAPP = (c) => ({ title: title(c), body: text(c), ...(link(c) ? { deepLink: link(c)! } : {}) });
  return {
    type: i.type, purpose: i.purpose, allowedParams: allowed, requiredParams: i.requiredParams, quietBypass: i.quietBypass,
    smsMaxSegments: i.smsMaxSegments, channels: r, sampleParams: i.sampleParams,
    ...(i.version !== undefined ? { version: i.version } : {}),
    ...(i.fr !== undefined || i.es !== undefined ? { localeReview: { ...(i.fr !== undefined ? { fr: i.review?.fr ?? "MACHINE_DRAFT" } : {}), ...(i.es !== undefined ? { es: i.review?.es ?? "MACHINE_DRAFT" } : {}) } } : {}),
  };
}
