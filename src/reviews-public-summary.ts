// Reviews public summary (contracts 2.2.0, additive; provider handle-reads wave 2). The Marketplace OWNS the patient feedback (Review) rows; the Provider must not read that table.
// One contract replaces its two direct reads:
//   reviews.public-summary.v1  versioned reads `publicSummary` (practitioner profile: per-provider count and rating sum plus the newest public comments)
//                              and `orgFeedback` (dental site: the newest public feedback rows of one product organisation)
// Both are reads served by the Marketplace over the signed `service-handle-marketplace` port (handle key `reviewsPublic`), fail closed (typed 503 when the owner is unreachable)
// and carry only what the public profile already shows. Wire shapes: openapi/kiorly-reviews-public.v1.openapi.json. Narrative and consumer steps: docs/REVIEWS_PUBLIC_SUMMARY.md.

export const REVIEWS_PUBLIC_SUMMARY_CONTRACT = { id: "reviews.public-summary.v1", version: "1.0.0", since: "2.2.0" } as const;

/** The owner-side handle both read methods are exposed on (signed Marketplace service-handle port). */
export const REVIEWS_PUBLIC_HANDLE = { port: "service-handle-marketplace", key: "reviewsPublic", read: ["publicSummary", "orgFeedback"] } as const;

export const REVIEWS_PROVIDER_TYPES = ["CLINIC_DOCTOR", "NURSE", "PHYSIO", "PHARMACY", "LAB", "RADIOLOGY", "DENTAL"] as const;
export type ReviewsProviderType = (typeof REVIEWS_PROVIDER_TYPES)[number];
export const REVIEWS_PUBLIC_LIMITS = { providerIdsMax: 50, recentDefault: 20, recentMax: 20, orgFeedbackDefault: 100, orgFeedbackMax: 100 } as const;
/** Comment states whose text is shown in `recent` (no comment, published, masked). A held, hidden or reported comment never leaves the owner. */
export const REVIEWS_RECENT_TEXT_STATES = ["NONE", "PUBLISHED", "MASKED"] as const;
/** The only sources an organisation feedback row may come from (a real booking, a real order, or a signed product invitation after a visit). */
export const REVIEWS_ORG_FEEDBACK_SOURCES = ["KIORLY_BOOKING", "KIORLY_ORDER", "PRODUCT_INVITATION"] as const;

export interface ReviewsPublicSummaryInput { providerIds: string[]; excludeSub?: string; recentLimit?: number }
export interface ReviewRatingSummary { providerId: string; count: number; ratingSum: number; /** ratingSum / count rounded to one decimal */ average: number }
export interface ReviewRecentPublic { providerId: string; rating: number; text: string; authorLabel: string | null; createdAt: string; reply: string | null }
export interface ReviewsPublicSummaryAnswer { items: ReviewRatingSummary[]; recent: ReviewRecentPublic[]; asOf: string }

export interface ReviewsOrgFeedbackInput { providerType: ReviewsProviderType; orgRef: string; limit?: number }
export interface ReviewsOrgFeedbackRow { feedbackId: string; rating: number; text: string | null; authorLabel: string | null; createdAt: string }
export interface ReviewsOrgFeedbackAnswer { items: ReviewsOrgFeedbackRow[]; asOf: string }

/** One decimal, half away from zero on the positive side: the rule the public profile has always used (`Math.round(x * 10) / 10`). */
export const roundReviewAverage = (sum: number, count: number): number | null => (count > 0 ? Math.round((sum / count) * 10) / 10 : null);

/**
 * Merges per-provider summaries into one total (the practitioner roll-up across their places). Exact: it adds the counts and the rating sums and rounds once, so the result equals
 * averaging every counted review, not an average of averages. `sources` keeps each provider's own count and average (a provider with no counted review is not listed).
 */
export function mergeReviewSummaries(items: readonly ReviewRatingSummary[]): { count: number; average: number | null; sources: ReviewRatingSummary[] } {
  let count = 0, sum = 0;
  const sources: ReviewRatingSummary[] = [];
  for (const i of items) { if (i.count < 1) continue; count += i.count; sum += i.ratingSum; sources.push(i); }
  return { count, average: roundReviewAverage(sum, count), sources };
}
