import { tagFallbackChain } from "./bcp47.js";
import { DEFAULT_REGISTRY, localeDef, type LocaleRegistry } from "./registry.js";

/** How a piece of text was produced and checked. Every locale file and bundle carries one. */
export type ReviewStatus =
  | "SOURCE_APPROVED" // authored and approved by Kiorly in a source language (ar, en)
  | "MACHINE_DRAFT" // machine-assisted draft: SOFTWARE-READY, NOT human-reviewed
  | "HUMAN_REVIEWED" // a native-language reviewer read it; not yet signed off for critical copy
  | "NATIVE_CRITICAL_APPROVED"; // native reviewer plus the clinical / legal / finance owner signed it off

export const REVIEW_RANK: Readonly<Record<ReviewStatus, number>> = Object.freeze({ MACHINE_DRAFT: 1, HUMAN_REVIEWED: 2, NATIVE_CRITICAL_APPROVED: 3, SOURCE_APPROVED: 4 });

export type ContentDomain = "ui" | "marketing" | "seo" | "error" | "messaging" | "clinical" | "consent" | "financial" | "legal";

export interface DomainPolicy {
  /** Lowest review status that may be shown to a user. */
  readonly minReview: ReviewStatus;
  /** Lowest review status for a page to be emitted as an hreflang alternate / sitemap entry. */
  readonly minReviewToIndex: ReviewStatus;
  /** True for copy where a wrong or unreviewed word can hurt a patient, a consent or a payment. Such copy is NEVER served from an unreviewed locale. */
  readonly critical: boolean;
}

export const DOMAIN_POLICY: Readonly<Record<ContentDomain, DomainPolicy>> = Object.freeze({
  ui: { minReview: "MACHINE_DRAFT", minReviewToIndex: "HUMAN_REVIEWED", critical: false },
  error: { minReview: "MACHINE_DRAFT", minReviewToIndex: "HUMAN_REVIEWED", critical: false },
  marketing: { minReview: "MACHINE_DRAFT", minReviewToIndex: "HUMAN_REVIEWED", critical: false },
  seo: { minReview: "HUMAN_REVIEWED", minReviewToIndex: "HUMAN_REVIEWED", critical: false },
  messaging: { minReview: "HUMAN_REVIEWED", minReviewToIndex: "HUMAN_REVIEWED", critical: false },
  clinical: { minReview: "NATIVE_CRITICAL_APPROVED", minReviewToIndex: "NATIVE_CRITICAL_APPROVED", critical: true },
  consent: { minReview: "NATIVE_CRITICAL_APPROVED", minReviewToIndex: "NATIVE_CRITICAL_APPROVED", critical: true },
  financial: { minReview: "NATIVE_CRITICAL_APPROVED", minReviewToIndex: "NATIVE_CRITICAL_APPROVED", critical: true },
  legal: { minReview: "NATIVE_CRITICAL_APPROVED", minReviewToIndex: "NATIVE_CRITICAL_APPROVED", critical: true },
});

export const isEligible = (review: ReviewStatus, domain: ContentDomain): boolean => REVIEW_RANK[review] >= REVIEW_RANK[DOMAIN_POLICY[domain].minReview];

/**
 * Candidate languages for a requested tag, in the order they are tried: regional -> base -> approved source languages.
 * `fr-CA` -> [fr-CA, fr, en, ar]; `ar-EG` -> [ar-EG, ar, en]; `es-419` -> [es-419, es, en, ar].
 */
export function fallbackChain(requested: string, registry: LocaleRegistry = DEFAULT_REGISTRY): string[] {
  const own = tagFallbackChain(requested, registry);
  if (own.length === 0) return [registry.defaultLocale, ...localeDef(registry.defaultLocale, registry).approvedFallback];
  const base = own[own.length - 1]!;
  return [...new Set([...own, ...localeDef(base, registry).approvedFallback])];
}

export interface Entry { readonly text: string; readonly review: ReviewStatus }
export type PickResult =
  | { found: true; text: string; tag: string; review: ReviewStatus; /** true when the text is not in the requested language. */ degraded: boolean }
  | { found: false; reason: "MISSING" | "BLOCKED_UNREVIEWED" };

/**
 * Chooses the text to show. `entries` is keyed by tag ("fr", "fr-CA", "ar", "en"). A candidate is used only if its review status meets the
 * domain minimum, so critical copy that exists only as a machine draft in French is skipped and the approved source language is shown instead.
 * When nothing eligible exists the result is a refusal, never an unreviewed critical string.
 */
export function pickText(entries: Readonly<Record<string, Entry | undefined>>, requested: string, domain: ContentDomain, registry: LocaleRegistry = DEFAULT_REGISTRY): PickResult {
  const chain = fallbackChain(requested, registry);
  let sawIneligible = false;
  for (const tag of chain) {
    const e = Object.prototype.hasOwnProperty.call(entries, tag) ? entries[tag] : undefined;
    if (!e) continue;
    if (isEligible(e.review, domain)) return { found: true, text: e.text, tag, review: e.review, degraded: tag.split("-")[0] !== chain[0]!.split("-")[0] };
    sawIneligible = true;
  }
  return { found: false, reason: sawIneligible ? "BLOCKED_UNREVIEWED" : "MISSING" };
}
