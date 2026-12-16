/**
 * Recipient language for outbound messages (1.91.0, programme KIORLY_I18N_FR_ES). Pure, isomorphic.
 *
 * Two separate decisions:
 *  1. resolveRecipientLocale: which language the RECIPIENT wants (their saved preference, device, header, market). The language of the staff member who
 *     triggered the message is not an input and cannot be one.
 *  2. resolveTemplateLocale: which language a given template can actually be rendered in, after the rollout switches (`LocaleSupport.messaging`) and the
 *     review status of each translation (messaging needs HUMAN_REVIEWED). Falls back along the contract chain (fr -> en -> ar).
 */
import { fallbackChain, isEligible, type ReviewStatus } from "../i18n/fallback.js";
import { resolveLocale } from "../i18n/resolve.js";
import { DEFAULT_REGISTRY, DEFAULT_SUPPORT, isLocaleId, type LocaleRegistry, type LocaleSupport } from "../i18n/registry.js";
import type { Locale } from "./types.js";

export interface RecipientLocaleInput {
  /** The recipient's saved account preference (Passport profile or the product's user record). */
  account?: string | null;
  /** Preference stored on the recipient's device (push token record, cookie). */
  device?: string | null;
  /** Raw Accept-Language of the recipient's own request, when the message is sent in-session. */
  acceptLanguage?: string | null;
  /** The market default language (Egypt: ar). */
  market?: string | null;
}

/**
 * Which language the recipient wants. Order: saved account, device, Accept-Language, market default, platform default (ar). A language that is not
 * selectable under `support` is skipped. There is deliberately no `initiator` / `staff` / `url` input.
 */
export function resolveRecipientLocale(input: RecipientLocaleInput, support: LocaleSupport = DEFAULT_SUPPORT, registry: LocaleRegistry = DEFAULT_REGISTRY): Locale {
  const r = resolveLocale({ account: input.account, device: input.device, acceptLanguage: input.acceptLanguage, market: input.market }, registry, support);
  return r.locale as Locale;
}

export interface TemplateLocaleResolution {
  /** The language to render in. */
  locale: Locale;
  /** What was asked for. */
  requested: Locale;
  /** True when `locale` differs from `requested` (the recipient gets an approved source language instead). */
  degraded: boolean;
}

/** Review status of a template translation per language. ar and en are SOURCE_APPROVED unless listed otherwise. */
export type TemplateLocaleReview = Partial<Record<Locale, ReviewStatus>>;

const SOURCE: readonly Locale[] = ["ar", "en"];

/** Languages a template is written in: ar and en always, plus every language listed in `review`. */
export function templateLocales(review: TemplateLocaleReview | undefined): Locale[] {
  const out = new Set<Locale>(SOURCE);
  for (const k of Object.keys(review ?? {})) if (isLocaleId(k)) out.add(k as Locale);
  return [...out];
}

/**
 * Pick the language a template renders in for a recipient. A candidate is used only when the template has it, `support[id].messaging` is on, and its
 * review status is eligible for the `messaging` domain (HUMAN_REVIEWED or better; a MACHINE_DRAFT is never sent). Chain: requested, then its approved
 * source languages (fr and es: en, ar). When nothing qualifies the first source language the template has is used, so a message is never dropped
 * because of a language setting.
 */
export function resolveTemplateLocale(
  review: TemplateLocaleReview | undefined, requested: Locale, support: LocaleSupport = DEFAULT_SUPPORT, registry: LocaleRegistry = DEFAULT_REGISTRY,
): TemplateLocaleResolution {
  const has = new Set<string>(templateLocales(review));
  for (const id of fallbackChain(requested, registry)) {
    if (!has.has(id) || support[id]?.messaging !== true) continue;
    const status: ReviewStatus = SOURCE.includes(id as Locale) && !review?.[id as Locale] ? "SOURCE_APPROVED" : (review?.[id as Locale] ?? "MACHINE_DRAFT");
    if (!isEligible(status, "messaging")) continue;
    return { locale: id as Locale, requested, degraded: id !== requested };
  }
  const last: Locale = (SOURCE.find((s) => has.has(s)) ?? "en");
  return { locale: last, requested, degraded: last !== requested };
}
