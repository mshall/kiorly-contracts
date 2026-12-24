# Growth owner reads: `growth.slug-projection.v1` and `growth.widget-policy.v1` (contracts 2.1.0)

Status: additive minor, V21 P2 wave 1. Replaces three direct reads the Provider makes of Marketplace-owned tables (`growthSlug` twice, `growthConfigVersion` once). Public repo: no data, no ids, no findings.

## What the Marketplace owns and what the Provider gets

| Contract | Kind | Wire | Replaces |
|---|---|---|---|
| `growth.slug-projection.v1` (1.0.0) | change feed plus cursor snapshot | events `growth.slug.upserted.v1`, `growth.slug.removed.v1` (`events/`), read method `slugSnapshot` (`GET /growth/slugs`) | `growthSlug.findFirst({ entityType, slug })` in the widget registration service and the widget controller |
| `growth.widget-policy.v1` (1.0.0) | versioned read | read method `widgetPolicy` (`GET /growth/widget-policy`) | `growthConfigVersion.findFirst({ kind: 'WIDGET_POLICY', ... })` in the widget policy service |

Both read methods are exposed on the Marketplace's signed service-handle port: port `service-handle-marketplace`, handle key `growthOwner` (`GROWTH_OWNER_HANDLE`). Shapes: `openapi/kiorly-growth-owner.v1.openapi.json` (generated types `GrowthOwnerApi`). Examples: `events/examples/growth.slug.*.example.json`, `fixtures/growth-owner-v1/*.json`.

## Semantics (binding for producer and consumer)

Slugs
- One row per `(market, entityType, entityId)`; the slug is a value of the row, not part of its key. `version` is monotonic per that key (the producer may use the epoch milliseconds of the row's last update).
- Upsert: apply when `version` is greater than the stored one, else ignore (duplicate or stale). A rename therefore replaces the row and the old slug stops resolving in the projection (the Marketplace keeps answering 301 from its own history; the Provider never did).
- Remove: delete when `version` is at least the stored one, else ignore.
- A slug that moves to another entity releases its previous holder first, so `(market, entityType, slug)` stays unique. `applyGrowthSlugChange` and `resolveGrowthSlug` in `@kiorly/contracts` implement exactly this; consumers use them instead of rewriting it.
- Backfill and repair: page `slugSnapshot` from no cursor until `nextCursor` is `null`, applying every row as an upsert. Safe to repeat and to interleave with live events. The single-slug lookup (`entityType` plus `slug` filters) answers before the first backfill has finished.
- Events are at-least-once and unordered; de-duplicate by `eventId` (envelope) and by version (above). Events carry public slugs and opaque ids only.

Widget policy
- Returns the ACTIVE version: market scope first, then global; `publishedAt` is its `effectiveFrom`. `policy` is a complete WIDGET_POLICY document validated by the owner; consumers still merge it over their in-process defaults.
- 404 `WIDGET_POLICY_NOT_PUBLISHED` means nothing is published: use the in-process default (the same answer the monolith gives today).
- Cacheable for 60 seconds (`GROWTH_WIDGET_POLICY_CACHE_SECONDS`), never longer. The `scope`, `scopeId`, `versionId` and `version` fields carry what the existing propagation monitor (`configReaders.record`) needs, so the monitor keeps working.
- `entityType` and `entityId` are accepted and ignored in v1 (the policy is market or global scoped). They are reserved so a later per-entity policy is additive.

Failure behaviour (both): owner unreachable is a typed 503 from the owner client and the consumer keeps its degraded answer (last projection, in-process policy default). Nothing fails open and nothing is cached past its limit.

## Compatibility notes

- Additive minor: new events, new OpenAPI file, new exports, no existing path, event, enum value or field changed. A 2.0.x consumer is unaffected.
- Event type strings keep the dotted style already used by `telehealth.session.*` and the identity events; the `.v1` suffix is part of the type, so a breaking shape becomes `growth.slug.upserted.v2` (new type, dual support 90 days) and never a silent change.
- Evolution inside v1: new optional response fields and new `entityType` values are additive; consumers must ignore unknown fields and ignore entity types they do not use.
- Deviations from the first sketch in the separation plan, all additive: events and snapshot rows carry `market` (slugs are unique per market); `removed` also carries `entityId` and the slug; the widget policy read is keyed by `market` (entity parameters reserved) and returns `scope`, `scopeId`, `versionId`.

## Consumer steps (Provider)

1. Pin `@kiorly/contracts` at 2.1.0 or later (vendored tarball, the pin follows the merged squash SHA).
2. Add a Provider-owned projection table (additive migration) keyed `(market, entityType, entityId)` with a unique `(market, entityType, slug)`; the reducer in this package is the reference behaviour.
3. Subscribe to the two event types; on boot and on a schedule page `slugSnapshot` to heal gaps.
4. Replace the two `growthSlug` reads with `resolveGrowthSlug`-style local lookups; replace the `growthConfigVersion` read with `growthOwner.widgetPolicy`, keeping the existing in-process fallback and 30 s to 60 s cache.
5. Run the R7 guard with `--update-baseline` in the same PR (76 to 70).
