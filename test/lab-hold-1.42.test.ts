import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, FLAG_CATALOGUE, validateEvent } from "../src/index.js";

const env = (type: string, data: Record<string, unknown>) => ({ eventId: "e1", type, aggregateType: "LabResultDelivery", aggregateId: "lrh_1", occurredAt: "2027-03-06T08:00:00.000Z", data });
const held = { holdId: "lrh_1", labId: "lab_01", orderId: "lab_ord_01", reportId: "rep_1", reportVersion: 1, reasonCode: "ACCOUNT_MISMATCH", heldAt: "2027-03-06T08:00:00.000Z" };
const resolved = { holdId: "lrh_1", labId: "lab_01", orderId: "lab_ord_01", reportId: "rep_1", reportVersion: 1, resolution: "REJECTED", resolvedAt: "2027-03-06T09:00:00.000Z" };

describe("1.42.0 held lab results (G-P1-07 Lab merges): Kiorly tells the laboratory, ids and closed codes only", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(4[2-9]|5\d|6\d|7\d|[89]\d)\./); expect(JSON.parse(readFileSync("package.json", "utf8")).version).toMatch(/^2\.\d+\.\d+$|^1\.(4[2-9]|5\d|6\d|7\d|[89]\d)\./); });
  it("LabResultDeliveryHeld: valid with and without a merge id; a patient reference, values or an unknown reason are refused", () => {
    expect(validateEvent("LabResultDeliveryHeld", env("LabResultDeliveryHeld", held)).valid).toBe(true);
    expect(validateEvent("LabResultDeliveryHeld", env("LabResultDeliveryHeld", { ...held, mergeId: "mrg_pat_1" })).valid).toBe(true);
    expect(validateEvent("LabResultDeliveryHeld", env("LabResultDeliveryHeld", { ...held, patientRef: "sub_x" })).valid).toBe(false);
    expect(validateEvent("LabResultDeliveryHeld", env("LabResultDeliveryHeld", { ...held, values: [1] })).valid).toBe(false);
    expect(validateEvent("LabResultDeliveryHeld", env("LabResultDeliveryHeld", { ...held, reasonCode: "OTHER" })).valid).toBe(false);
    expect(validateEvent("LabResultDeliveryHeld", env("LabResultDeliveryHeld", { ...held, holdId: undefined })).valid).toBe(false);
  });
  it("LabResultDeliveryResolved: two closed resolutions only", () => {
    expect(validateEvent("LabResultDeliveryResolved", env("LabResultDeliveryResolved", resolved)).valid).toBe(true);
    expect(validateEvent("LabResultDeliveryResolved", env("LabResultDeliveryResolved", { ...resolved, resolution: "DELIVERED_TO_ORDER_ACCOUNT" })).valid).toBe(true);
    expect(validateEvent("LabResultDeliveryResolved", env("LabResultDeliveryResolved", { ...resolved, resolution: "MOVED" })).valid).toBe(false);
  });
  it("flag kiorly.lab_identity_events is launch-locked, Kiorly-owned", () => {
    expect(FLAG_CATALOGUE.find((f) => f.key === "kiorly.lab_identity_events")).toMatchObject({ product: "kiorly", launchLocked: true });
  });
});
