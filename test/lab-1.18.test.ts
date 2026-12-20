import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

describe("Laboratory integration contract additions 1.18.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); expect(json("package.json").version).toMatch(/^2\.\d+\.\d+$|^1\.(18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); });

  it("LabCriticalAcknowledged: ids, who, when, channel; never values", () => {
    const ex = json("events/examples/LabCriticalAcknowledged.example.json");
    expect(validateEvent("LabCriticalAcknowledged", ex).valid).toBe(true);
    for (const k of ["alertId", "clinicId", "acknowledgedBy", "acknowledgedAt", "channel"]) { const { [k]: _o, ...rest } = ex.data; expect(validateEvent("LabCriticalAcknowledged", { ...ex, data: rest }).valid, k).toBe(false); }
    expect(validateEvent("LabCriticalAcknowledged", { ...ex, data: { ...ex.data, channel: "SMOKE_SIGNAL" } }).valid).toBe(false);
    expect(validateEvent("LabCriticalAcknowledged", { ...ex, data: { ...ex.data, values: [1] } }).valid).toBe(false);
    expect(validateEvent("LabCriticalAcknowledged", { ...ex, data: { ...ex.data, acknowledgedBy: {} } }).valid).toBe(false);
    expect(json("events/index.json").events.find((e: { type: string }) => e.type === "LabCriticalAcknowledged")?.producer).toBe("kiorly-clinic");
  });

  it("LabStructuredResultsShared carries consent evidence; 1.17 payloads without it still validate", () => {
    const ex = json("events/examples/LabStructuredResultsShared.example.json");
    expect(ex.data.consentEvidence.scope).toContain("KIORLY_VAULT");
    expect(validateEvent("LabStructuredResultsShared", ex).valid).toBe(true);
    const { consentEvidence: _c, ...old } = ex.data;
    expect(validateEvent("LabStructuredResultsShared", { ...ex, data: old }).valid).toBe(true);
    expect(validateEvent("LabStructuredResultsShared", { ...ex, data: { ...ex.data, consentEvidence: { channel: "PRINTED" } } }).valid).toBe(false);
    expect(validateEvent("LabStructuredResultsShared", { ...ex, data: { ...ex.data, consentEvidence: { ...ex.data.consentEvidence, channel: "TELEPATHY" } } }).valid).toBe(false);
  });

  it("Lab OpenAPI: electronicOrder is optional and strict; test listing has optional turnaroundHours and coordinatedWith", () => {
    const spec = json("openapi/kiorly-lab.v1.openapi.json");
    const o = spec.components.schemas.InboundLabOrder;
    expect(o.required).not.toContain("electronicOrder");
    const ajv = addFormats(new Ajv({ strict: false, allErrors: true }));
    const v = ajv.compile(o.properties.electronicOrder);
    expect(v({ labOrderId: "lo_1", version: 1, digestSha256: "a".repeat(64) })).toBe(true);
    expect(v({ labOrderId: "lo_1", version: 0, digestSha256: "a".repeat(64) })).toBe(false);
    expect(v({ labOrderId: "lo_1", version: 1, digestSha256: "xyz" })).toBe(false);
    expect(v({ labOrderId: "lo_1", version: 1, digestSha256: "a".repeat(64), extra: 1 })).toBe(false);
    expect(o.properties.vaultConsentToken.minLength).toBe(8);
    expect(o.required).not.toContain("vaultConsentToken");
    const item = spec.components.schemas.TestList.properties.items.items;
    expect(item.required).not.toContain("turnaroundHours");
    expect(item.required).not.toContain("coordinatedWith");
    expect(item.properties.turnaroundHours.type).toBe("number");
    expect(item.properties.coordinatedWith.type).toBe("array");
  });

  it("facility-records route contract: Lab-only, verification enum, no personal data fields", () => {
    const spec = json("openapi/kiorly-webhooks.v1.openapi.json");
    const op = spec.paths["/lab/facility-records"].post;
    expect(op.operationId).toBe("postLabFacilityRecord");
    expect(op.responses["403"]).toBeTruthy();
    const sch = spec.components.schemas.LabFacilityRecordPost;
    expect(sch.required).toEqual(["labId", "verification"]);
    expect(sch.properties.verification.enum).toEqual(["NOT_VERIFIED", "VERIFIED", "EXPIRED", "REVOKED"]);
    expect(sch.additionalProperties).toBe(false);
    const ajv = addFormats(new Ajv({ strict: false }));
    const v = ajv.compile(sch);
    expect(v({ labId: "lab_01", verification: "VERIFIED", accreditationBody: "Synthetic Body", accreditationValidUntil: "2028-01-01T00:00:00.000Z" })).toBe(true);
    expect(v({ labId: "lab_01", verification: "MAYBE" })).toBe(false);
    expect(v({ labId: "lab 01", verification: "VERIFIED" })).toBe(false);
    expect(v({ labId: "lab_01", verification: "VERIFIED", ownerNationalId: "x" })).toBe(false);
  });
});

describe("1.18.0 status event link and critical-ack route", () => {
  it("LabOrderStatusChanged accepts an optional labOrderId and validates without it", () => {
    const ex = json("events/examples/LabOrderStatusChanged.example.json");
    expect(validateEvent("LabOrderStatusChanged", ex).valid).toBe(true);
    expect(validateEvent("LabOrderStatusChanged", { ...ex, data: { ...ex.data, labOrderId: "lo_01JF3ZK000" } }).valid).toBe(true);
    expect(validateEvent("LabOrderStatusChanged", { ...ex, data: { ...ex.data, labOrderId: "" } }).valid).toBe(false);
  });
  it("Lab OpenAPI declares the critical acknowledgement route", () => {
    const op = json("openapi/kiorly-lab.v1.openapi.json").paths["/integration/v1/critical-acknowledgements"].post;
    expect(op.operationId).toBe("labCriticalAcknowledged");
    expect(op.responses["404"]).toBeTruthy();
  });
});
