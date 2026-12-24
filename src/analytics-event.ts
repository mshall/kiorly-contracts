// Analytics event (contracts 2.3.0, additive; provider handle-reads wave 3). The Marketplace OWNS the AnalyticsEvent table; the Provider must not read or write it. One contract replaces both directions:
//   analytics.event.v1   write path: event `analytics.event.recorded.v1` (the Provider emits one per tracked action; the Marketplace consumes and stores it, idempotent by `eventKey`)
//                        read path:  versioned read `aggregate` on the handle `analyticsAggregate` (counts per event name, plus the care-type / visit-location breakdown) for the liquidity dashboard
// The read is served by the Marketplace over the signed `service-handle-marketplace` port (handle key `analyticsAggregate`), fail closed (typed 503 when the owner is unreachable), read only,
// scoped by market (the tenant boundary) and optionally by provider, and carries counts only: no row, no patient or account reference, no free text.
// Wire shapes: openapi/kiorly-analytics-event.v1.openapi.json. Narrative and consumer steps: docs/ANALYTICS_EVENT.md.

export const ANALYTICS_EVENT_CONTRACT = { id: "analytics.event.v1", version: "1.0.0", since: "2.3.0" } as const;

/** The owner-side handle the aggregate read is exposed on (signed Marketplace service-handle port). */
export const ANALYTICS_AGGREGATE_HANDLE = { port: "service-handle-marketplace", key: "analyticsAggregate", read: ["aggregate"] } as const;
export const ANALYTICS_EVENT_TYPE = "analytics.event.recorded.v1" as const;

/** CLOSED allow-list of analytics event names. A name outside the list is rejected by the schema and dropped by the owner; extending the list is an additive minor of this contract. */
export const ANALYTICS_EVENT_NAMES = [
  "results_viewed", "slot_viewed", "booking_confirmed", "booking_failed", "visit_checked_in", "visit_attended",
  "no_show", "aborted_unsafe", "home_out_of_coverage", "emergency_guidance_shown", "home_visit_safety_alert",
] as const;
export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];
/** Names the liquidity dashboard aggregates by default (the six the Provider counts today). */
export const ANALYTICS_AGGREGATE_DEFAULT_NAMES = ["results_viewed", "booking_confirmed", "visit_attended", "no_show", "aborted_unsafe", "home_visit_safety_alert"] as const satisfies readonly AnalyticsEventName[];
export const ANALYTICS_CARE_TYPES = ["DOCTORS", "PHYSIOTHERAPY", "HOME_NURSING"] as const;
export const ANALYTICS_SERVICE_LOCATIONS = ["IN_CLINIC", "HOME"] as const;
export const ANALYTICS_LIMITS = { marketsMax: 50, providerIdsMax: 50, namesMax: 11, windowDaysMax: 366, groupsMax: 500, eventKeyMin: 8, eventKeyMax: 128 } as const;
/** Opaque idempotency key: letters, digits and `_ - . :` only. Never free text. The producer derives it once per tracked action and reuses it on every retry. */
export const ANALYTICS_EVENT_KEY_PATTERN = /^[A-Za-z0-9_.:-]{8,128}$/;
/** Reason or qualifier token (`keyword`, `SLOT_TAKEN`, a safety kind): a bounded token, never free text. */
export const ANALYTICS_CODE_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;
/** District slug (the same normalised form the Marketplace stores). */
export const ANALYTICS_DISTRICT_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;

export interface AnalyticsEventData {
  eventKey: string; /** closed list: the tracked action */ action: AnalyticsEventName; market: string; occurredAt: string;
  specialtyCode?: string; providerId?: string; code?: string; district?: string; careType?: string; serviceLocation?: string;
}
export interface AnalyticsAggregateInput { since: string; until?: string; markets?: string[]; providerIds?: string[]; names?: AnalyticsEventName[] }
export interface AnalyticsNameTotal { name: AnalyticsEventName; count: number }
export interface AnalyticsGroupCount { name: AnalyticsEventName; careType: string | null; serviceLocation: string | null; count: number }
export interface AnalyticsAggregateAnswer { totals: AnalyticsNameTotal[]; groups: AnalyticsGroupCount[]; asOf: string }

/** Count for one name from an aggregate answer (0 when the name has no event in the window), the replacement of `analyticsEvent.count({ where: { name } })`. */
export function analyticsTotal(answer: Pick<AnalyticsAggregateAnswer, "totals">, name: AnalyticsEventName): number {
  return answer.totals.find((t) => t.name === name)?.count ?? 0;
}

/** True for a well formed event key (the consumer drops anything else before it reaches the store). */
export const isAnalyticsEventKey = (k: unknown): k is string => typeof k === "string" && ANALYTICS_EVENT_KEY_PATTERN.test(k);

/** Stable idempotency key for one tracked action: the same action id always yields the same key. `actionId` is any opaque stable id the producer owns (a booking id, a request id). */
export const analyticsEventKey = (name: AnalyticsEventName, actionId: string): string => `${name}:${actionId}`.slice(0, ANALYTICS_LIMITS.eventKeyMax);

/**
 * Idempotent consumer step: records an event unless its `eventKey` was already seen. Returns whether it was newly recorded, so the owner stores a row only when true.
 * An action outside the closed list or a malformed key is rejected (false) and never stored.
 */
export function recordAnalyticsEventOnce(seen: Set<string>, ev: Pick<AnalyticsEventData, "eventKey" | "action">): boolean {
  if (!isAnalyticsEventKey(ev.eventKey) || !(ANALYTICS_EVENT_NAMES as readonly string[]).includes(ev.action)) return false;
  if (seen.has(ev.eventKey)) return false;
  seen.add(ev.eventKey);
  return true;
}
