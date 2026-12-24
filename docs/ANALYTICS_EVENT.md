# Analytics event: `analytics.event.v1` (contracts 2.3.0)

Status: additive minor, provider handle-reads wave 3. Replaces the Provider's direct access to the Marketplace-owned `AnalyticsEvent` table: five aggregate reads (counts and one group-by) and one write. Public repo: no data, no ids, no findings.

## What the Marketplace owns and what the Provider gets

| Half | Surface | Replaces |
|---|---|---|
| Read | handle method `aggregate`, `GET /analytics/aggregate` | four `count` reads and one `groupBy` of the liquidity dashboard |
| Write | event `analytics.event.recorded.v1` | the `create` of every tracked action (search viewed, booking confirmed, visit attended and so on) |

The read is a method of the Marketplace's signed service-handle port: port `service-handle-marketplace`, handle key `analyticsAggregate` (`ANALYTICS_AGGREGATE_HANDLE`). Shapes: `openapi/kiorly-analytics-event.v1.openapi.json` (generated types `AnalyticsEventApi`). Fixtures: `fixtures/analytics-event-v1/*.json` and `fixtures/events-v2.4/analytics.event.recorded.v1.json`.

## Read semantics (binding for producer and consumer)

`aggregate({ since, until?, markets?, providerIds?, names? })`
- Counts events with `createdAt` in `[since, until)` (`until` default now, window at most 366 days). `markets` narrows to those markets (the tenant boundary); omitted means all. A consumer whose caller has no market sends no request and shows zeros. `providerIds` (max 50) narrows to those providers. `names` defaults to `ANALYTICS_AGGREGATE_DEFAULT_NAMES`.
- `totals`: one row per requested name that has at least one event (a missing name is zero: use `analyticsTotal(answer, name)`). `groups`: the same events split by `careType` and `serviceLocation` (null when the event carries none), at most 500 rows. Both come from one consistent read.
- Counts only. Never returned: a row, an event key, a provider, district or code value, an account or patient reference, free text.
- Failure: owner unreachable is a typed 503 and the consumer keeps a degraded answer (zeros, flagged); nothing fails open. No answer is cached by this contract (consumers may cache at most 60 s).

## Event semantics

`analytics.event.recorded.v1` (producer `kiorly-provider`, privacy `NO_PATIENT_REFERENCE`, scope `CROSS_PRODUCT`)
- `data`: `eventKey`, `action`, `market`, `occurredAt` required; optional `specialtyCode`, `providerId`, `code`, `district`, `careType`, `serviceLocation`. `additionalProperties` is false.
- `action` is a CLOSED list (the field is not called `name`: the PHI-like field-name ratchet reserves that word) of 11 (`ANALYTICS_EVENT_NAMES`): `results_viewed`, `slot_viewed`, `booking_confirmed`, `booking_failed`, `visit_checked_in`, `visit_attended`, `no_show`, `aborted_unsafe`, `home_out_of_coverage`, `emergency_guidance_shown`, `home_visit_safety_alert`. An unknown action fails the schema and the owner drops it. Adding a name is an additive minor of this contract.
- No free text: `code` and `specialtyCode` are bounded tokens (`[A-Za-z0-9_.:-]`, 1 to 64), `district` is a slug (never an address), `careType` is `DOCTORS`, `PHYSIOTHERAPY` or `HOME_NURSING`, `serviceLocation` is `IN_CLINIC` or `HOME`.
- Idempotency: the producer derives `eventKey` once per tracked action (`analyticsEventKey(name, actionId)`) and reuses it on every retry; the owner stores one row per `eventKey` (`recordAnalyticsEventOnce`), a repeat is a duplicate and ignored. Events are best effort: a lost event loses one count, it never blocks the user action (the Provider's `track` already swallows errors).
- `aggregateId` is the `eventKey`. Delivery is the platform outbox; ordering does not matter (counts are commutative).

## Compatibility notes

- Additive minor: new OpenAPI file, event, exports; no existing path, event, enum value or field changed. A 2.2.x consumer is unaffected.
- Evolution inside v1: new optional fields and new names are additive; consumers ignore unknown fields. A breaking shape becomes `analytics.event.v2` (new contract id, 90 days dual support).
- Deviations from the table access they replace, all intentional: (1) the write becomes asynchronous (outbox), so a count can trail the action by the delivery delay; (2) the aggregate is one read instead of six queries, so totals and groups are mutually consistent; (3) a `markets` filter applies to the events (as before) and `providerIds` is new.

## Consumer steps (Provider)

1. Pin `@kiorly/contracts` at 2.3.0 or later and `@kiorly/platform` at the release that carries the `analyticsAggregate` handle (see the mailbox pins message).
2. `booking.service` liquidity: replace the four `analyticsEvent.count` and the `groupBy` with one `analyticsAggregate.aggregate` call; read counts with `analyticsTotal`, map `groups` to `byCareType`. Zeros when `markets` is an empty list (no call).
3. `catalog.service` `track`: emit `analytics.event.recorded.v1` through the outbox with `eventKey` from `analyticsEventKey`; keep the swallow-on-error behaviour and the district normalisation.
4. Marketplace: serve the handle method and consume the event idempotently (unique on `eventKey`); an additive column for the key, backfilled null.
5. Fixture tests with the marketplace denied (503, zeros) and a replayed event (one row); run the R7 guard with `--update-baseline` in the same PR (6 calls fewer, wave W3).
