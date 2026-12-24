import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import {
  CONTRACTS_VERSION, ANALYTICS_EVENT_CONTRACT, ANALYTICS_AGGREGATE_HANDLE, ANALYTICS_EVENT_TYPE, ANALYTICS_EVENT_NAMES, ANALYTICS_AGGREGATE_DEFAULT_NAMES, ANALYTICS_LIMITS,
  ANALYTICS_CARE_TYPES, ANALYTICS_SERVICE_LOCATIONS, analyticsTotal, analyticsEventKey, isAnalyticsEventKey, recordAnalyticsEventOnce, type AnalyticsAggregateAnswer,
} from "../src/index.js";
import { readJson } from "./helpers.js";

const api = readJson("openapi/kiorly-analytics-event.v1.openapi.json");
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema({ $id: "https://contracts.kiorly.com/openapi/analytics-event.v1", ...api });
const comp = (name: string) => ajv.compile({ $ref: `https://contracts.kiorly.com/openapi/analytics-event.v1#/components/schemas/${name}` });
const evSchema = readJson("events/analytics.event.recorded.v1.schema.json");
const envelope = readJson("events/envelope.schema.json");
const evAjv = new Ajv2020({ strict: false, allErrors: true });
addFormats(evAjv);
evAjv.addSchema(envelope, "envelope.schema.json");
const validEvent = evAjv.compile(evSchema);
const example = readJson("fixtures/events-v2.4/analytics.event.recorded.v1.json");

describe("2.3.0 analytics.event.v1 (provider handle-reads wave 3)", () => {
  it("version and contract ids", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$/);
    expect(ANALYTICS_EVENT_CONTRACT).toEqual({ id: "analytics.event.v1", version: "1.0.0", since: "2.3.0" });
    expect(ANALYTICS_AGGREGATE_HANDLE).toMatchObject({ port: "service-handle-marketplace", key: "analyticsAggregate", read: ["aggregate"] });
    expect(ANALYTICS_EVENT_TYPE).toBe("analytics.event.recorded.v1");
  });

  describe("OpenAPI (read half)", () => {
    it("declares exactly one GET mapped to the signed owner handle", () => {
      const ops = Object.values<any>(api.paths).flatMap((p) => Object.entries<any>(p));
      expect(ops.map(([m]) => m)).toEqual(["get"]);
      const o = ops[0][1];
      expect(o.operationId).toBe("analyticsAggregate");
      expect(o["x-kiorly-port"]).toMatchObject({ port: ANALYTICS_AGGREGATE_HANDLE.port, key: ANALYTICS_AGGREGATE_HANDLE.key, method: "aggregate", kind: "read" });
      expect(o["x-kiorly-contract"]).toBe("analytics.event.v1");
      expect(o.responses["503"]).toBeTruthy();
      expect(api.security).toEqual([{ signedServiceRequest: [] }]);
    });
    it("fixtures and the inline example validate", () => {
      const a = comp("Aggregate"); const e = comp("OwnerError");
      expect(a(readJson("fixtures/analytics-event-v1/aggregate.json")), JSON.stringify(a.errors)).toBe(true);
      expect(a(readJson("fixtures/analytics-event-v1/aggregate-empty.json"))).toBe(true);
      expect(e(readJson("fixtures/analytics-event-v1/owner-unavailable.json"))).toBe(true);
      expect(a(api.paths["/analytics/aggregate"].get.responses["200"].content["application/json"].examples.aggregate.value)).toBe(true);
    });
    it("the answer carries counts only: no row, key, provider, district, code or account fields", () => {
      const a = comp("Aggregate"); const ok = readJson("fixtures/analytics-event-v1/aggregate.json");
      expect(a({ ...ok, groups: [{ ...ok.groups[0], providerId: "p" }] })).toBe(false);
      expect(a({ ...ok, groups: [{ ...ok.groups[0], district: "maadi" }] })).toBe(false);
      expect(a({ ...ok, totals: [{ ...ok.totals[0], eventKey: "x" }] })).toBe(false);
      expect(a({ ...ok, rows: [] })).toBe(false);
      expect(a({ ...ok, totals: [{ name: "free_text_event", count: 1 }] }), "closed name list").toBe(false);
      expect(a({ ...ok, totals: [{ name: "no_show", count: 0 }] }), "a zero total is omitted, not listed").toBe(false);
    });
    it("request limits and enums match the constants", () => {
      const p = api.paths["/analytics/aggregate"].get.parameters as any[];
      const by = (n: string) => p.find((x) => x.name === n);
      expect(by("markets").schema.maxItems).toBe(ANALYTICS_LIMITS.marketsMax);
      expect(by("providerIds").schema.maxItems).toBe(ANALYTICS_LIMITS.providerIdsMax);
      expect(by("names").schema.maxItems).toBe(ANALYTICS_LIMITS.namesMax);
      expect(by("since").required).toBe(true);
      expect(api.components.schemas.EventName.enum).toEqual([...ANALYTICS_EVENT_NAMES]);
      expect(api.components.schemas.Aggregate.properties.groups.maxItems).toBe(ANALYTICS_LIMITS.groupsMax);
      expect(api.components.schemas.GroupCount.properties.careType.enum.filter(Boolean)).toEqual([...ANALYTICS_CARE_TYPES]);
      expect(api.components.schemas.GroupCount.properties.serviceLocation.enum.filter(Boolean)).toEqual([...ANALYTICS_SERVICE_LOCATIONS]);
    });
    it("default names are in the closed list and the six the dashboard counts", () => {
      for (const n of ANALYTICS_AGGREGATE_DEFAULT_NAMES) expect(ANALYTICS_EVENT_NAMES).toContain(n);
      expect(ANALYTICS_AGGREGATE_DEFAULT_NAMES).toHaveLength(6);
      expect(ANALYTICS_EVENT_NAMES).toHaveLength(11);
    });
    it("analyticsTotal reads a total and answers 0 for a missing name", () => {
      const a = readJson<AnalyticsAggregateAnswer>("fixtures/analytics-event-v1/aggregate.json");
      expect(analyticsTotal(a, "results_viewed")).toBe(120);
      expect(analyticsTotal(a, "aborted_unsafe")).toBe(0);
      expect(analyticsTotal({ totals: [] }, "no_show")).toBe(0);
    });
    it("group counts add up to the totals in the fixture", () => {
      const a = readJson<AnalyticsAggregateAnswer>("fixtures/analytics-event-v1/aggregate.json");
      for (const t of a.totals) expect(a.groups.filter((g) => g.name === t.name).reduce((s, g) => s + g.count, 0)).toBe(t.count);
    });
  });

  describe("event recorded (write half)", () => {
    it("is registered: producer, privacy class, scope, fixture", () => {
      const idx = readJson<{ events: any[] }>("events/index.json").events.find((e) => e.type === ANALYTICS_EVENT_TYPE);
      expect(idx).toMatchObject({ producer: "kiorly-provider", aggregateType: "AnalyticsEvent" });
      expect(readJson("events/classification.json").events[ANALYTICS_EVENT_TYPE]).toEqual({ privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT" });
    });
    it("the example and fixture validate and carry a key that is the aggregate id", () => {
      expect(validEvent(example), JSON.stringify(validEvent.errors)).toBe(true);
      expect(example.data.eventKey).toBe(example.aggregateId);
      expect(isAnalyticsEventKey(example.data.eventKey)).toBe(true);
    });
    it("closed name list: an unknown name is rejected, every listed name passes", () => {
      for (const name of ANALYTICS_EVENT_NAMES) expect(validEvent({ ...example, data: { ...example.data, action: name } }), name).toBe(true);
      expect(validEvent({ ...example, data: { ...example.data, action: "profile_opened" } })).toBe(false);
    });
    it("no free text, no personal fields, key is required and bounded", () => {
      const d = example.data;
      expect(validEvent({ ...example, data: { ...d, code: "patient said hello there" } }), "spaces are not a token").toBe(false);
      expect(validEvent({ ...example, data: { ...d, district: "12 Main Street" } })).toBe(false);
      expect(validEvent({ ...example, data: { ...d, patientId: "p1" } })).toBe(false);
      expect(validEvent({ ...example, data: { ...d, text: "hello" } })).toBe(false);
      expect(validEvent({ ...example, data: { ...d, eventKey: "short" } })).toBe(false);
      expect(validEvent({ ...example, data: { ...d, eventKey: "x".repeat(129) } })).toBe(false);
      const { eventKey, ...noKey } = d; void eventKey;
      expect(validEvent({ ...example, data: noKey })).toBe(false);
      expect(validEvent({ ...example, data: { ...d, careType: "RADIOLOGY" } })).toBe(false);
      expect(validEvent({ ...example, data: { ...d, market: "egypt" } })).toBe(false);
    });
  });

  describe("idempotency helpers", () => {
    it("the key is stable per action, bounded and well formed", () => {
      expect(analyticsEventKey("booking_confirmed", "bki_1")).toBe(analyticsEventKey("booking_confirmed", "bki_1"));
      expect(analyticsEventKey("no_show", "bki_1")).not.toBe(analyticsEventKey("booking_confirmed", "bki_1"));
      expect(analyticsEventKey("no_show", "x".repeat(500))).toHaveLength(ANALYTICS_LIMITS.eventKeyMax);
      expect(isAnalyticsEventKey("booking_confirmed:bki_1")).toBe(true);
      expect(isAnalyticsEventKey("has space in it")).toBe(false);
      expect(isAnalyticsEventKey(42)).toBe(false);
    });
    it("a replayed key is recorded once; an unknown name or malformed key is never recorded", () => {
      const seen = new Set<string>();
      const ev = { eventKey: "booking_confirmed:bki_1", action: "booking_confirmed" as const };
      expect(recordAnalyticsEventOnce(seen, ev)).toBe(true);
      expect(recordAnalyticsEventOnce(seen, ev)).toBe(false);
      expect(recordAnalyticsEventOnce(seen, { eventKey: "other:bki_2", action: "nope" as any })).toBe(false);
      expect(recordAnalyticsEventOnce(seen, { eventKey: "bad key", action: "no_show" })).toBe(false);
      expect(seen.size).toBe(1);
    });
  });

  it("is additive: earlier owner contracts are untouched", () => {
    expect(Object.keys(readJson("openapi/kiorly-growth-owner.v1.openapi.json").paths).sort()).toEqual(["/growth/slugs", "/growth/widget-policy"]);
    expect(Object.keys(readJson("openapi/kiorly-reviews-public.v1.openapi.json").paths).sort()).toEqual(["/reviews/org-feedback", "/reviews/public-summary"]);
  });
});
