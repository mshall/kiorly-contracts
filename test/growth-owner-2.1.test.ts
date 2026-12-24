import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import {
  CONTRACTS_VERSION, EVENT_META, GROWTH_OWNER_HANDLE, GROWTH_SLUG_ENTITY_TYPES, GROWTH_SLUG_EVENT_TYPES, GROWTH_SLUG_PATTERN, GROWTH_SLUG_PROJECTION_CONTRACT, GROWTH_WIDGET_POLICY_CONTRACT,
  applyGrowthSlugChange, growthSlugKey, resolveGrowthSlug, type GrowthSlugProjection, type GrowthSlugRow,
} from "../src/index.js";
import { readJson } from "./helpers.js";

const api = readJson("openapi/kiorly-growth-owner.v1.openapi.json");
const idx = readJson("events/index.json") as { events: { type: string; file: string; producer: string; aggregateType: string; status: string }[] };
const cls = readJson("events/classification.json").events as Record<string, { privacy: string; scope: string }>;
const TYPES = [GROWTH_SLUG_EVENT_TYPES.upserted, GROWTH_SLUG_EVENT_TYPES.removed];

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema(readJson("events/envelope.schema.json"));
const comp = (name: string) => ajv.compile({ $ref: `https://contracts.kiorly.com/openapi/growth-owner.v1#/components/schemas/${name}` });
ajv.addSchema({ $id: "https://contracts.kiorly.com/openapi/growth-owner.v1", ...api });

const row = (o: Partial<GrowthSlugRow> = {}): GrowthSlugRow => ({ market: "EG", entityType: "CLINIC", slug: "sample-clinic", entityId: "cln_1", version: 10, ...o });

describe("2.1.0 growth.slug-projection.v1 and growth.widget-policy.v1 (V21 P2 wave 1)", () => {
  it("version and contract ids", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$/); // not pinned: later minors must not break this test
    expect(GROWTH_SLUG_PROJECTION_CONTRACT.id).toBe("growth.slug-projection.v1");
    expect(GROWTH_WIDGET_POLICY_CONTRACT.id).toBe("growth.widget-policy.v1");
    expect(GROWTH_OWNER_HANDLE.read).toEqual(["slugSnapshot", "widgetPolicy"]);
  });

  describe("events", () => {
    it("are registered: producer kiorly, aggregate GrowthSlug, draft, no patient reference, cross-product", () => {
      for (const t of TYPES) {
        const e = idx.events.find((x) => x.type === t)!;
        expect(e, t).toBeTruthy();
        expect(e).toMatchObject({ producer: "kiorly", aggregateType: "GrowthSlug", status: "v2-draft" });
        expect(cls[t]).toEqual({ privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT" });
        expect((EVENT_META as Record<string, unknown>)[t]).toBeTruthy();
      }
    });
    it("examples and fixtures validate; strict extra fields and a bad slug are rejected", () => {
      for (const t of TYPES) {
        const v = ajv.compile(readJson(`events/${t}.schema.json`));
        const ex = readJson(`events/examples/${t}.example.json`);
        expect(v(ex), JSON.stringify(v.errors)).toBe(true);
        expect(v(readJson(`fixtures/events-v2.4/${t}.json`))).toBe(true);
        expect(v({ ...ex, data: { ...ex.data, name: "x" } }), "additionalProperties").toBe(false);
        expect(v({ ...ex, data: { ...ex.data, slug: "Bad Slug" } }), "slug pattern").toBe(false);
        expect(v({ ...ex, data: { ...ex.data, version: 0 } }), "version >= 1").toBe(false);
        expect(v({ ...ex, data: { ...ex.data, entityType: "PATIENT" } }), "entityType closed set").toBe(false);
      }
    });
    it("carry no PHI-like field (public slug and opaque ids only)", () => {
      const phi = readJson("test/phi-events-baseline.json");
      for (const t of TYPES) expect(phi[t], t).toBeUndefined();
    });
    it("the slug pattern and entity types match the owner rule", () => {
      expect(GROWTH_SLUG_PATTERN.test("sample-clinic")).toBe(true);
      expect(GROWTH_SLUG_PATTERN.test("-bad")).toBe(false);
      expect(GROWTH_SLUG_PATTERN.test("ab")).toBe(false);
      expect(GROWTH_SLUG_ENTITY_TYPES).toContain("CLINIC");
      expect(GROWTH_SLUG_ENTITY_TYPES).toContain("DOCTOR");
    });
  });

  describe("OpenAPI", () => {
    it("declares exactly the two read operations, mapped to the signed owner handle", () => {
      const ops = Object.values<any>(api.paths).flatMap((p) => Object.values<any>(p));
      expect(ops.map((o) => o.operationId).sort()).toEqual(["growthSlugSnapshot", "growthWidgetPolicy"]);
      for (const o of ops) { expect(o["x-kiorly-port"]).toMatchObject({ port: GROWTH_OWNER_HANDLE.port, key: GROWTH_OWNER_HANDLE.key, kind: "read" }); expect(GROWTH_OWNER_HANDLE.read).toContain(o["x-kiorly-port"].method); }
      expect(Object.keys(api.paths).every((p) => !("post" in api.paths[p] || "put" in api.paths[p] || "delete" in api.paths[p]))).toBe(true);
    });
    it("fixtures validate against the response schemas", () => {
      const snap = comp("SlugSnapshot"); const pol = comp("WidgetPolicyAnswer"); const err = comp("OwnerError");
      expect(snap(readJson("fixtures/growth-owner-v1/slug-snapshot.json")), JSON.stringify(snap.errors)).toBe(true);
      expect(pol(readJson("fixtures/growth-owner-v1/widget-policy.json")), JSON.stringify(pol.errors)).toBe(true);
      expect(err(readJson("fixtures/growth-owner-v1/widget-policy-not-published.json"))).toBe(true);
      for (const [name, path, code] of [["SlugSnapshot", "/growth/slugs", 200], ["WidgetPolicyAnswer", "/growth/widget-policy", 200]] as const) {
        const ex = Object.values<any>(api.paths[path].get.responses[code].content["application/json"].examples)[0].value;
        expect(comp(name)(ex), name).toBe(true);
      }
    });
    it("rejects a widget policy outside the WIDGET_POLICY bounds or with an unknown key", () => {
      const pol = comp("WidgetPolicyAnswer"); const ok = readJson("fixtures/growth-owner-v1/widget-policy.json");
      expect(pol({ ...ok, policy: { ...ok.policy, maxOriginsPerOrg: 11 } })).toBe(false);
      expect(pol({ ...ok, policy: { ...ok.policy, secret: "x" } })).toBe(false);
      expect(pol({ ...ok, scope: "ORG" })).toBe(false);
    });
    it("the embedded WidgetPolicy schema equals the growth-config WIDGET_POLICY schema (no drift)", () => {
      const src = readJson("src/growth-config/WIDGET_POLICY.schema.json"); delete src.$schema; delete src.$id;
      expect(api.components.schemas.WidgetPolicy).toEqual(src);
    });
    it("every 503 is documented (fail closed) and no operation allows an anonymous call", () => {
      for (const p of Object.values<any>(api.paths)) { expect(p.get.responses["503"]).toBeTruthy(); }
      expect(api.security).toEqual([{ signedServiceRequest: [] }]);
    });
    it("slug snapshot row and event data agree on fields", () => {
      const rowProps = Object.keys(api.components.schemas.SlugRow.properties).sort();
      const ev = readJson(`events/${GROWTH_SLUG_EVENT_TYPES.upserted}.schema.json`).properties.data.properties;
      for (const k of rowProps) expect(ev[k], k).toBeTruthy();
    });
  });

  describe("projection reducer (consumer logic written once)", () => {
    it("upsert is idempotent and ignores older or equal versions", () => {
      const s: GrowthSlugProjection = new Map();
      expect(applyGrowthSlugChange(s, "upserted", row())).toBe(true);
      expect(applyGrowthSlugChange(s, "upserted", row())).toBe(false);
      expect(applyGrowthSlugChange(s, "upserted", row({ slug: "old-name", version: 9 }))).toBe(false);
      expect(resolveGrowthSlug(s, "CLINIC", "sample-clinic")).toBe("cln_1");
      expect(resolveGrowthSlug(s, "CLINIC", "old-name")).toBeUndefined();
    });
    it("a rename replaces the row in place, the old slug stops resolving", () => {
      const s: GrowthSlugProjection = new Map();
      applyGrowthSlugChange(s, "upserted", row());
      expect(applyGrowthSlugChange(s, "upserted", row({ slug: "renamed-clinic", version: 11 }))).toBe(true);
      expect(s.size).toBe(1);
      expect(resolveGrowthSlug(s, "CLINIC", "renamed-clinic")).toBe("cln_1");
      expect(resolveGrowthSlug(s, "CLINIC", "sample-clinic")).toBeUndefined();
    });
    it("a slug handed to another entity releases the previous holder; entity types and markets stay apart", () => {
      const s: GrowthSlugProjection = new Map();
      applyGrowthSlugChange(s, "upserted", row());
      applyGrowthSlugChange(s, "upserted", row({ entityId: "cln_2", version: 20 }));
      expect(resolveGrowthSlug(s, "CLINIC", "sample-clinic")).toBe("cln_2");
      expect(s.has(growthSlugKey(row()))).toBe(false);
      applyGrowthSlugChange(s, "upserted", row({ entityType: "DOCTOR", entityId: "doc_1", version: 1 }));
      expect(resolveGrowthSlug(s, "DOCTOR", "sample-clinic")).toBe("doc_1");
      expect(resolveGrowthSlug(s, "CLINIC", "sample-clinic", "AE")).toBeUndefined();
    });
    it("a stale holder is not released by an older upsert of the same slug", () => {
      const s: GrowthSlugProjection = new Map();
      applyGrowthSlugChange(s, "upserted", row({ entityId: "cln_2", version: 50 }));
      applyGrowthSlugChange(s, "upserted", row({ entityId: "cln_1", version: 10 }));
      expect(resolveGrowthSlug(s, "CLINIC", "sample-clinic")).toBe("cln_2");
    });
    it("removal needs a version at least the stored one and is idempotent", () => {
      const s: GrowthSlugProjection = new Map();
      applyGrowthSlugChange(s, "upserted", row());
      expect(applyGrowthSlugChange(s, "removed", row({ version: 9 }))).toBe(false);
      expect(applyGrowthSlugChange(s, "removed", row())).toBe(true);
      expect(applyGrowthSlugChange(s, "removed", row())).toBe(false);
      expect(s.size).toBe(0);
    });
    it("the fixture snapshot loads into a projection", () => {
      const snap = readJson("fixtures/growth-owner-v1/slug-snapshot.json");
      const s: GrowthSlugProjection = new Map();
      for (const r of snap.items) applyGrowthSlugChange(s, "upserted", r);
      expect(resolveGrowthSlug(s, "DOCTOR", "dr-sample")).toBe("doc_01JF3ZS001");
    });
  });

  it("is additive: the earlier growth OpenAPI and events are untouched (no removed path or event)", () => {
    const g = readJson("openapi/kiorly-growth.v1.openapi.json");
    expect(Object.keys(g.paths)).toContain("/growth/v1/touch");
    expect(idx.events.some((e) => e.type === "GrowthJourneyPublished")).toBe(true);
  });
});
