import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, EVENT_EXAMPLES, EVENT_META, EVENT_SCHEMAS, validateEvent } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
// Spec section 34 lists 36 names (the brief says 37; the list below is the spec text). Two exist already under the same name.
const SPEC_34 = ["PrescriptionCreated", "PrescriptionUpdated", "PrescriptionClinicalReviewCompleted", "PrescriptionReadyForSignature", "PrescriptionSignatureRequested", "PrescriptionSignatureCompleted", "PrescriptionSignatureFailed", "PrescriptionIssued", "PrescriptionShared", "PrescriptionVerified", "PrescriptionVerificationFailed", "PrescriptionRevoked", "PrescriptionExpired", "PrescriptionSuperseded", "PharmacyPrescriptionAccepted", "PharmacyPrescriptionRejected", "PharmacistClarificationRequested", "MedicationAvailabilityConfirmed", "MedicationReserved", "MedicationReservationExpired", "MedicationSubstitutionApproved", "MedicationDispensingAuthorized", "MedicationPartiallyDispensed", "MedicationFullyDispensed", "MedicationDispensingCorrected", "MedicationPickupCompleted", "MedicationDeliveryCompleted", "MedicationReminderScheduled", "PrescriptionRefillRequested", "PrescriptionRefillAuthorized", "DigitalCertificateExpiring", "DigitalCertificateRevoked", "SigningProviderUnavailable", "NationalPrescriptionSubmissionRequested", "NationalPrescriptionAcknowledged", "NationalPrescriptionRejected"];
const PRE_EXISTING = ["PrescriptionIssued", "PrescriptionSuperseded"];
const NEW = SPEC_34.filter((n) => !PRE_EXISTING.includes(n));
const types = (s: any): string[] => (Array.isArray(s.type) ? s.type : [s.type]);
function strings(node: any, path: string, out: Array<[string, any]>) {
  if (!node || typeof node !== "object") return;
  if (types(node).includes("string")) out.push([path, node]);
  for (const [k, v] of Object.entries<any>(node.properties ?? {})) strings(v, `${path}.${k}`, out);
  if (node.items) strings(node.items, `${path}[]`, out);
}

describe("e-Prescription and Digital Trust events 1.85.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(8[5-9]|9\d)\./); expect(json("package.json").version).toBe(CONTRACTS_VERSION); });
  it("every spec 34 event has a schema; the two existing ones are untouched", () => {
    for (const n of SPEC_34) expect(EVENT_META, n).toHaveProperty(n);
    expect(NEW).toHaveLength(34);
    expect(EVENT_META.PrescriptionIssued.status).toBe("emitted");
  });
  it("examples validate", () => { for (const n of NEW) expect(validateEvent(n, (EVENT_EXAMPLES as any)[n]).valid, n).toBe(true); });
  it("minimal payloads: closed objects, common fields required, protected reference only", () => {
    for (const n of NEW) {
      const d = (EVENT_SCHEMAS as any)[n].properties.data;
      expect(d.additionalProperties, n).toBe(false);
      for (const k of ["eventVersion", "tenantId", "country", "correlationId"]) expect(d.required, `${n}.${k}`).toContain(k);
      for (const k of ["patientRef", "patientKey", "patient", "drugName", "diagnosis", "items", "notes", "name", "email", "phone", "token", "qrToken", "privateKey", "jws"]) expect(d.properties, `${n} must not carry ${k}`).not.toHaveProperty(k);
    }
  });
  it("no free text: every string field is an id, enum, pattern, format or length-bounded", () => {
    for (const n of NEW) {
      const out: Array<[string, any]> = [];
      strings((EVENT_SCHEMAS as any)[n].properties.data, n, out);
      for (const [p, s] of out) expect(s.enum || s.pattern || s.format || s.const || s.maxLength || p.endsWith("aggregateType") || p.endsWith("aggregateId"), p).toBeTruthy();
    }
  });
  it("classification: all new events are cross-product with no patient reference", () => {
    const c = json("events/classification.json").events;
    for (const n of NEW) expect(c[n], n).toEqual({ privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT" });
  });
  it("rejects extra clinical fields and missing required fields", () => {
    const ex: any = (EVENT_EXAMPLES as any).PrescriptionSignatureCompleted;
    expect(validateEvent("PrescriptionSignatureCompleted", { ...ex, data: { ...ex.data, drugName: "x" } }).valid).toBe(false);
    expect(validateEvent("PrescriptionSignatureCompleted", { ...ex, data: { ...ex.data, patientName: "x" } }).valid).toBe(false);
    const { correlationId: _c, ...rest } = ex.data;
    expect(validateEvent("PrescriptionSignatureCompleted", { ...ex, data: rest }).valid).toBe(false);
    expect(validateEvent("PrescriptionSignatureCompleted", { ...ex, data: { ...ex.data, digestSha256: "short" } }).valid).toBe(false);
    expect(validateEvent("PrescriptionRevoked", { ...(EVENT_EXAMPLES as any).PrescriptionRevoked, data: { ...(EVENT_EXAMPLES as any).PrescriptionRevoked.data, reasonCode: "free text here" } }).valid).toBe(false);
  });
});
