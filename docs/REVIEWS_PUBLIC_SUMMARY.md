# Reviews public reads: `reviews.public-summary.v1` (contracts 2.2.0)

Status: additive minor, provider handle-reads wave 2. Replaces two direct reads the Provider makes of the Marketplace-owned `Review` table. Public repo: no data, no ids, no findings.

## What the Marketplace owns and what the Provider gets

| Read method | Wire | Replaces |
|---|---|---|
| `publicSummary` | `GET /reviews/public-summary` | `review.findMany` in the practitioner profile reputation roll-up (per-provider count and average, newest public comments) |
| `orgFeedback` | `GET /reviews/org-feedback` | `review.findMany` in the dental site feedback list |

Both are methods of the Marketplace's signed service-handle port: port `service-handle-marketplace`, handle key `reviewsPublic` (`REVIEWS_PUBLIC_HANDLE`). Shapes: `openapi/kiorly-reviews-public.v1.openapi.json` (generated types `ReviewsPublicApi`). Fixtures: `fixtures/reviews-public-summary-v1/*.json`. There is no event and no projection: both reads are made at request time and are cheap (an aggregate and a bounded list).

## Semantics (binding for producer and consumer)

`publicSummary({ providerIds, excludeSub?, recentLimit? })`
- Counted reviews are those with status not `HIDDEN` and `countsInRating`, written by an account other than `excludeSub`. A provider with no counted review is omitted from `items`.
- Per provider: `count`, `ratingSum`, `average` (`ratingSum / count`, one decimal, `roundReviewAverage`). Consumers merge providers with `mergeReviewSummaries` (adds counts and sums, rounds once). It is exact, not an average of averages.
- `recent`: newest first, at most `recentLimit` (default and maximum 20), only reviews with status `VISIBLE` that have a text whose comment state is `NONE`, `PUBLISHED` or `MASKED` (`REVIEWS_RECENT_TEXT_STATES`), across the requested providers. Each row carries `providerId`, `rating`, `text`, `authorLabel` (first name and initial, or null), `createdAt`, `reply` (the provider's public reply, or null).
- `excludeSub` is an input only and is never echoed. `providerIds` is 1 to 50 values.

`orgFeedback({ providerType, orgRef, limit? })`
- Reviews of that product type and organisation reference with status `VISIBLE` and source `KIORLY_BOOKING`, `KIORLY_ORDER` or `PRODUCT_INVITATION` (`REVIEWS_ORG_FEEDBACK_SOURCES`), newest first, at most `limit` (default and maximum 100).
- `text` is the comment only when its state is `PUBLISHED`, else null (stars only). `authorLabel` null is shown by the consumer as "Verified patient". `feedbackId` is the opaque review id. `orgRef` is a lookup key supplied by the caller and is never returned.

Never returned by either read: the reviewer's account, booking or appointment references, moderation flags, report counts, survey references, NPS or dimension answers, the organisation reference.

Failure behaviour (both): owner unreachable is a typed 503 from the owner client and the consumer shows no reviews. Nothing fails open and no answer is cached by this contract (consumers may cache at most 60 s).

## Compatibility notes

- Additive minor: new OpenAPI file, new exports, no existing path, event, enum value or field changed. A 2.1.x consumer is unaffected.
- Evolution inside v1: new optional response fields are additive; consumers ignore unknown fields. A breaking shape becomes `reviews.public-summary.v2` (new contract id, 90 days dual support).
- Deviations from the two table reads they replace, all intentional: (1) the owner aggregates every counted review of the provider, where the old read looked only at the newest 500 rows across the set, so averages are exact for providers with more than 500 reviews; (2) the roll-up needs `ratingSum`, which the old code recomputed from the rows.

## Consumer steps (Provider)

1. Pin `@kiorly/contracts` at 2.2.0 or later and `@kiorly/platform` at the release that carries the `reviewsPublic` handle (see the mailbox pins message).
2. Profile service: replace the `review.findMany` with `reviewsPublic.publicSummary`, build `sources` from `items` and the total with `mergeReviewSummaries`, map `recent` directly.
3. Dental backend: replace the `review.findMany` with `reviewsPublic.orgFeedback`; map `authorLabel ?? 'Verified patient'`, `verified: true`, `state: 'VISIBLE'`, `at: createdAt`.
4. Fixture test with the marketplace denied (503 shows no reviews) and with an empty answer; run the R7 guard with `--update-baseline` in the same PR (2 calls fewer, wave W2).
