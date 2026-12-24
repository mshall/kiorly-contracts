import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import {
  CONTRACTS_VERSION, REVIEWS_PUBLIC_HANDLE, REVIEWS_PUBLIC_LIMITS, REVIEWS_PUBLIC_SUMMARY_CONTRACT, REVIEWS_PROVIDER_TYPES, REVIEWS_RECENT_TEXT_STATES, REVIEWS_ORG_FEEDBACK_SOURCES,
  mergeReviewSummaries, roundReviewAverage, type ReviewRatingSummary,
} from "../src/index.js";
import { readJson } from "./helpers.js";

const api = readJson("openapi/kiorly-reviews-public.v1.openapi.json");
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema({ $id: "https://contracts.kiorly.com/openapi/reviews-public.v1", ...api });
const comp = (name: string) => ajv.compile({ $ref: `https://contracts.kiorly.com/openapi/reviews-public.v1#/components/schemas/${name}` });
const sum = (providerId: string, ratings: number[]): ReviewRatingSummary => ({ providerId, count: ratings.length, ratingSum: ratings.reduce((a, b) => a + b, 0), average: roundReviewAverage(ratings.reduce((a, b) => a + b, 0), ratings.length)! });

describe("2.2.0 reviews.public-summary.v1 (provider handle-reads wave 2)", () => {
  it("version and contract ids", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$/);
    expect(REVIEWS_PUBLIC_SUMMARY_CONTRACT).toEqual({ id: "reviews.public-summary.v1", version: "1.0.0", since: "2.2.0" });
    expect(REVIEWS_PUBLIC_HANDLE.read).toEqual(["publicSummary", "orgFeedback"]);
    expect(REVIEWS_PUBLIC_HANDLE.key).toBe("reviewsPublic");
  });

  describe("OpenAPI", () => {
    it("declares exactly the two read operations mapped to the signed owner handle, GET only", () => {
      const ops = Object.values<any>(api.paths).flatMap((p) => Object.entries<any>(p));
      expect(ops.every(([m]) => m === "get")).toBe(true);
      expect(ops.map(([, o]) => o.operationId).sort()).toEqual(["reviewsOrgFeedback", "reviewsPublicSummary"]);
      for (const [, o] of ops) {
        expect(o["x-kiorly-port"]).toMatchObject({ port: REVIEWS_PUBLIC_HANDLE.port, key: REVIEWS_PUBLIC_HANDLE.key, kind: "read" });
        expect(REVIEWS_PUBLIC_HANDLE.read).toContain(o["x-kiorly-port"].method);
        expect(o["x-kiorly-contract"]).toBe("reviews.public-summary.v1");
        expect(o.responses["503"]).toBeTruthy();
      }
      expect(api.security).toEqual([{ signedServiceRequest: [] }]);
    });
    it("fixtures and inline examples validate against the response schemas", () => {
      const s = comp("PublicSummary"); const o = comp("OrgFeedback"); const e = comp("OwnerError");
      expect(s(readJson("fixtures/reviews-public-summary-v1/public-summary.json")), JSON.stringify(s.errors)).toBe(true);
      expect(s(readJson("fixtures/reviews-public-summary-v1/public-summary-empty.json"))).toBe(true);
      expect(o(readJson("fixtures/reviews-public-summary-v1/org-feedback.json")), JSON.stringify(o.errors)).toBe(true);
      expect(e(readJson("fixtures/reviews-public-summary-v1/owner-unavailable.json"))).toBe(true);
      expect(s(Object.values<any>(api.paths["/reviews/public-summary"].get.responses["200"].content["application/json"].examples)[0].value)).toBe(true);
      expect(o(Object.values<any>(api.paths["/reviews/org-feedback"].get.responses["200"].content["application/json"].examples)[0].value)).toBe(true);
    });
    it("the fixture summary is consistent: average equals ratingSum / count", () => {
      for (const i of readJson("fixtures/reviews-public-summary-v1/public-summary.json").items) expect(roundReviewAverage(i.ratingSum, i.count)).toBe(i.average);
    });
    it("rejects personal or internal fields, out-of-range ratings and an empty text", () => {
      const s = comp("PublicSummary"); const o = comp("OrgFeedback"); const ok = readJson("fixtures/reviews-public-summary-v1/public-summary.json"); const okOrg = readJson("fixtures/reviews-public-summary-v1/org-feedback.json");
      expect(s({ ...ok, recent: [{ ...ok.recent[0], sub: "acct" }] }), "no reviewer account").toBe(false);
      expect(s({ ...ok, recent: [{ ...ok.recent[0], rating: 6 }] })).toBe(false);
      expect(s({ ...ok, recent: [{ ...ok.recent[0], text: "" }] })).toBe(false);
      expect(s({ ...ok, items: [{ ...ok.items[0], bookingId: "b" }] })).toBe(false);
      expect(o({ ...okOrg, items: [{ ...okOrg.items[0], orgRef: "org" }] }), "orgRef never returned").toBe(false);
      expect(o({ ...okOrg, items: [{ ...okOrg.items[0], moderationFlags: [] }] })).toBe(false);
    });
    it("request limits and provider types match the constants", () => {
      const p = api.paths["/reviews/public-summary"].get.parameters; const q = api.paths["/reviews/org-feedback"].get.parameters;
      expect(p.find((x: any) => x.name === "providerIds").schema.maxItems).toBe(REVIEWS_PUBLIC_LIMITS.providerIdsMax);
      expect(p.find((x: any) => x.name === "recentLimit").schema.maximum).toBe(REVIEWS_PUBLIC_LIMITS.recentMax);
      expect(q.find((x: any) => x.name === "limit").schema.maximum).toBe(REVIEWS_PUBLIC_LIMITS.orgFeedbackMax);
      expect(api.components.schemas.ProviderType.enum).toEqual([...REVIEWS_PROVIDER_TYPES]);
      expect(api.components.schemas.PublicSummary.properties.recent.maxItems).toBe(REVIEWS_PUBLIC_LIMITS.recentMax);
    });
    it("owner states: public comment states and feedback sources are the closed sets the consumers rely on", () => {
      expect([...REVIEWS_RECENT_TEXT_STATES]).toEqual(["NONE", "PUBLISHED", "MASKED"]);
      expect([...REVIEWS_ORG_FEEDBACK_SOURCES]).toEqual(["KIORLY_BOOKING", "KIORLY_ORDER", "PRODUCT_INVITATION"]);
    });
  });

  describe("roll-up helpers (consumer logic written once)", () => {
    it("rounds to one decimal like the public profile and answers null without reviews", () => {
      expect(roundReviewAverage(14, 3)).toBe(4.7);
      expect(roundReviewAverage(9, 2)).toBe(4.5);
      expect(roundReviewAverage(0, 0)).toBeNull();
    });
    it("merge is exact (not an average of averages) and skips providers without counted reviews", () => {
      const a = sum("p1", [5, 5, 5, 5, 5, 5, 5, 5, 5]); const b = sum("p2", [1]);
      const m = mergeReviewSummaries([a, b, { providerId: "p3", count: 0, ratingSum: 0, average: 0 }]);
      expect(m.count).toBe(10);
      expect(m.average).toBe(4.6); // 46 / 10; an average of averages would give 3
      expect(m.sources.map((x) => x.providerId)).toEqual(["p1", "p2"]);
    });
    it("an empty merge is zero reviews and a null average", () => {
      expect(mergeReviewSummaries([])).toEqual({ count: 0, average: null, sources: [] });
    });
  });

  it("is additive: the growth owner OpenAPI is untouched and no event was added", () => {
    const g = readJson("openapi/kiorly-growth-owner.v1.openapi.json");
    expect(Object.keys(g.paths).sort()).toEqual(["/growth/slugs", "/growth/widget-policy"]);
    const idx = readJson("events/index.json") as { events: { type: string }[] };
    expect(idx.events.some((e) => /^reviews\./.test(e.type))).toBe(false);
  });
});
