import { toLocaleId } from "./bcp47.js";
import { negotiateLocale } from "./accept-language.js";
import { DEFAULT_REGISTRY, DEFAULT_SUPPORT, localeDef, type Direction, type LocaleRegistry, type LocaleSupport } from "./registry.js";

export type ResolutionSource = "url" | "account" | "device" | "browser" | "system" | "market" | "platform";

export interface ResolveInput {
  /** Language named by the URL (path prefix or query) of THIS view, raw as received. */
  url?: string | null;
  /** Preference saved on the signed-in account (Passport profile or the product's user record). Only pass it for an authenticated session. */
  account?: string | null;
  /** Preference saved on this device (localStorage, cookie, AsyncStorage). */
  device?: string | null;
  /** Raw Accept-Language header (server side and edge). */
  acceptLanguage?: string | null;
  /** navigator.languages or the OS locale list, in preference order (web client and native apps). */
  system?: readonly string[] | null;
  /** The market's default language. Egypt: "ar". */
  market?: string | null;
}

export interface Resolution {
  locale: string;
  dir: Direction;
  source: ResolutionSource;
  /**
   * Whether the caller may write this language back as the user's preference. Always false: a language that came from a link, a header or a
   * default is a view choice. Only an explicit user action (see explicitLocaleChoice) is persisted. A shared /fr/... link therefore never rewrites
   * a signed-in user's saved language.
   */
  persist: false;
  /** Inputs that were present but not usable, with the reason (for logs and tests). */
  rejected: ReadonlyArray<{ source: ResolutionSource; value: string; reason: "invalid" | "unsupported" | "disabled" }>;
}

/**
 * Preference resolution order (founder mandate, programme KIORLY_I18N_FR_ES):
 *   1. an explicit valid URL language (this view only),
 *   2. the saved authenticated account preference,
 *   3. the device preference,
 *   4. a supported browser / OS language (Accept-Language by q-value, then the system list),
 *   5. the market default (Egypt: Arabic),
 *   6. the platform default (Arabic).
 * A value that is malformed, outside the allowlist, or not yet selectable is skipped (and reported in `rejected`), never fatal.
 */
export function resolveLocale(input: ResolveInput, registry: LocaleRegistry = DEFAULT_REGISTRY, support: LocaleSupport = DEFAULT_SUPPORT): Resolution {
  const rejected: Array<{ source: ResolutionSource; value: string; reason: "invalid" | "unsupported" | "disabled" }> = [];
  const pick = (source: ResolutionSource, value: string | null | undefined): string | null => {
    if (value === undefined || value === null || value === "") return null;
    const id = toLocaleId(value, registry);
    if (!id) { rejected.push({ source, value: String(value).slice(0, 40), reason: typeof value === "string" && /^[A-Za-z]{2,3}([-_][A-Za-z0-9]+)*$/.test(value.trim()) ? "unsupported" : "invalid" }); return null; }
    if (support[id]?.selectable !== true) { rejected.push({ source, value: String(value).slice(0, 40), reason: "disabled" }); return null; }
    return id;
  };
  const done = (source: ResolutionSource, locale: string): Resolution => ({ locale, dir: localeDef(locale, registry).dir, source, persist: false, rejected });

  for (const [source, value] of [["url", input.url], ["account", input.account], ["device", input.device]] as const) {
    const id = pick(source, value);
    if (id) return done(source, id);
  }
  const header = negotiateLocale(input.acceptLanguage, registry, support);
  if (header.locale) return done("browser", header.locale);
  if (input.system && input.system.length) {
    const sys = negotiateLocale(input.system, registry, support);
    if (sys.locale) return done("system", sys.locale);
  }
  const market = pick("market", input.market);
  if (market) return done("market", market);
  return done("platform", registry.defaultLocale);
}

export type ExplicitChoice = { ok: true; locale: string; persist: true } | { ok: false; reason: "invalid" | "unsupported" | "disabled" };

/** The only path that may write a preference: the user picked a language in a switcher or settings screen. */
export function explicitLocaleChoice(value: unknown, registry: LocaleRegistry = DEFAULT_REGISTRY, support: LocaleSupport = DEFAULT_SUPPORT): ExplicitChoice {
  if (typeof value !== "string") return { ok: false, reason: "invalid" };
  const id = toLocaleId(value, registry);
  if (!id) return { ok: false, reason: /^[A-Za-z]{2,3}([-_][A-Za-z0-9]+)*$/.test(value.trim()) ? "unsupported" : "invalid" };
  if (support[id]?.selectable !== true) return { ok: false, reason: "disabled" };
  return { ok: true, locale: id, persist: true };
}
