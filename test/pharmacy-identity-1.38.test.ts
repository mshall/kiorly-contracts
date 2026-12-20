import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

describe("1.38.0 (additive, G-P1-07): Kiorly Pharmacy emits PatientIdentityMerged and PatientIdentityConflictDetected behind pharmacy.identity_events", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(3[8-9]|[4-9]\d|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); });
  it("the index lists the Pharmacy among the producers of both; the Clinic stays the primary producer; schemas and examples unchanged", () => {
    const idx = json("events/index.json").events as Array<{ type: string; producer: string; producers?: string[] }>;
    const merged = idx.find((x) => x.type === "PatientIdentityMerged")!;
    const conflict = idx.find((x) => x.type === "PatientIdentityConflictDetected")!;
    expect(merged.producer).toBe("kiorly-clinic"); expect(merged.producers).toEqual(["kiorly-clinic", "kiorly-lab", "kiorly-pharmacy"]);
    expect(conflict.producer).toBe("kiorly-clinic"); expect(conflict.producers).toEqual(["kiorly-clinic", "kiorly-pharmacy"]);
    for (const t of ["PatientIdentityMerged", "PatientIdentityConflictDetected"]) expect(validateEvent(t, json(`events/examples/${t}.example.json`)).valid).toBe(true);
  });
  it("a Pharmacy shared-phone conflict payload validates with opaque ids and the closed code only", () => {
    const env = { eventId: "evt_01JF6P9000", type: "PatientIdentityConflictDetected", aggregateType: "PatientIdentity", aggregateId: "cus_new", target: "KIORLY", occurredAt: "2026-12-03T10:00:00.000Z",
      data: { patientId: "cus_new", otherPatientId: "cus_old", conflictCodes: ["SHARED_PHONE_NEW_RECORD"], eventVersion: 1, tenantId: "org_1", correlationId: "counter:cus_new" } };
    expect(validateEvent("PatientIdentityConflictDetected", env).valid).toBe(true);
    expect(validateEvent("PatientIdentityConflictDetected", { ...env, data: { ...env.data, phone: "01000000000" } }).valid).toBe(false);
  });
  it("pharmacy.identity_events is catalogued for kiorly-pharmacy, launch-locked, depending on pharmacy.module", () => {
    const cat = json("flags/catalogue.json");
    const f = (cat.flags ?? cat).find((x: { key: string }) => x.key === "pharmacy.identity_events");
    expect([f.product, f.launchLocked, f.class, f.dependsOn]).toEqual(["kiorly-pharmacy", true, "Launch-locked", ["pharmacy.module"]]);
  });
});
