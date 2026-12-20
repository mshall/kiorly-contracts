import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { CONTRACTS_VERSION } from "../src/index";

const doc = JSON.parse(readFileSync(new URL("../openapi/kiorly-entitlement-ledger.v1.openapi.json", import.meta.url), "utf8"));
const ajv = new (Ajv2020 as unknown as new (o: object) => any)({ strict: false, allErrors: true });
(addFormats as unknown as (a: unknown) => void)(ajv);
const validator = (name: string) => ajv.compile({ ...doc.components.schemas[name], components: doc.components });
const at = "2026-12-12T10:00:00.000Z";
const state = { entitlementRef: "rx-1", status: "ACTIVE", version: 2, validFrom: at, validUntil: "2027-01-12T10:00:00.000Z", refillsAuthorised: 1, refillIntervalDays: 28, totals: { authorisedQty: 20, dispensedQty: 0, reservedQty: 10, remainingQty: 10 },
  lines: [{ lineNo: 1, authorisedQty: 20, dispensedQty: 0, reservedQty: 10, remainingQty: 10, fillSize: 10, lastFillCompletedAt: null }] };

describe("entitlement ledger contract 1.86.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(8[6-9]|9\d)\.\d+$/); });
  it("every operation is HMAC-signed and returns a closed schema", () => {
    expect(Object.keys(doc.paths).sort()).toEqual(["/entitlements/v1/commit", "/entitlements/v1/correct", "/entitlements/v1/register", "/entitlements/v1/release", "/entitlements/v1/reserve", "/entitlements/v1/{entitlementRef}"]);
    expect(doc.security).toEqual([{ kiorlyHmac: [] }]);
    for (const [n, s] of Object.entries<any>(doc.components.schemas)) if (s.type === "object") expect(s.additionalProperties, n).toBe(false);
  });
  it("valid examples pass; unknown and clinical fields are refused", () => {
    expect(validator("EntitlementState")(state)).toBe(true);
    expect(validator("EntitlementState")({ ...state, patientName: "x" })).toBe(false);
    const reserve = { entitlementRef: "rx-1", idempotencyKey: "res-0001-aaaa", pharmacyRef: "ph-1", ttlSeconds: 900, lines: [{ lineNo: 1, quantity: 5 }] };
    expect(validator("ReserveRequest")(reserve)).toBe(true);
    expect(validator("ReserveRequest")({ ...reserve, drugName: "x" })).toBe(false);
    expect(validator("ReserveRequest")({ ...reserve, ttlSeconds: 5 })).toBe(false);
    expect(validator("ReserveRequest")({ ...reserve, lines: [{ lineNo: 1, quantity: 0 }] })).toBe(false);
    expect(validator("ReserveResponse")({ outcome: "RESERVED", replayed: false, reservationId: "r1", expiresAt: at, state })).toBe(true);
    expect(validator("ReserveResponse")({ outcome: "REJECTED", replayed: false, code: "EXCEEDS_REMAINING", state })).toBe(true);
    expect(validator("ReserveResponse")({ outcome: "REJECTED", replayed: false, code: "MADE_UP" })).toBe(false);
    expect(validator("CommitRequest")({ reservationId: "r1", idempotencyKey: "com-0001-aaaa", dispensingRef: "d1", lines: [{ lineNo: 1, quantity: 3 }] })).toBe(true);
    expect(validator("ReleaseRequest")({ reservationId: "r1", idempotencyKey: "rel-0001-aaaa", reasonCode: "PAYMENT_FAILED" })).toBe(true);
    expect(validator("CorrectRequest")({ entitlementRef: "rx-1", idempotencyKey: "cor-0001-aaaa", dispensingRef: "d1", lineNo: 1, deltaDispensedQty: -2, reasonCode: "DISPENSING_ERROR", approvedByRef: "ph-user-1" })).toBe(true);
    expect(validator("CorrectRequest")({ entitlementRef: "rx-1", idempotencyKey: "cor-0001-aaaa", dispensingRef: "d1", lineNo: 1, deltaDispensedQty: -2, reasonCode: "DISPENSING_ERROR" })).toBe(false);
  });
});
