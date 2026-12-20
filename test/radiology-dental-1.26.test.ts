import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";

/** G-P1-03: Radiology (13) and Dental (11) domain events that kiorly-radiology already emits, registered additively in 1.26.0 under their existing wire names. */
const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const RAD = ["RadiologyReferralCreated", "RadiologyReferralVerified", "RadiologyAppointmentBooked", "RadiologyPatientCheckedIn", "RadiologyExaminationStarted", "RadiologyExaminationCompleted", "ImagingStudyReceived", "ImagingQualityCheckCompleted", "RadiologyReportSigned", "RadiologyReportAmended", "RadiologyChargeCaptured", "RadiologyReportShared", "CriticalFindingAcknowledged"];
const DENTAL = ["DentalExamSigned", "DentalTreatmentPlanAccepted", "DentalTreatmentItemCompleted", "DentalWorkOrderStateChanged", "DentalSterilizationRecallRaised", "DentalImagingRequested", "DentalAppointmentStateChanged", "DentalConsentSigned", "DentalInvoiceIssued", "DentalPaymentRecorded", "DentalPrescriptionIssued"];
const NEW = [...RAD, ...DENTAL];

describe("Radiology and Dental domain events 1.26.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); expect(json("package.json").version).toBe(CONTRACTS_VERSION); });
  it("13 Radiology and 11 Dental events are indexed with schema and example; producer is the product (kiorly-radiology, kiorly-dental; both hosted in the kiorly-radiology repo)", () => {
    expect(RAD).toHaveLength(13); expect(DENTAL).toHaveLength(11);
    const idx = json("events/index.json").events as { type: string; producer: string; status: string }[];
    for (const t of NEW) {
      const e = idx.find((x) => x.type === t); expect(e, t).toBeTruthy();
      expect(e!.producer).toBe(t.startsWith("Dental") ? "kiorly-dental" : "kiorly-radiology"); expect(e!.status).toBe("v2-draft");
      expect(json(`events/${t}.schema.json`).title).toBe(t);
    }
  });
  it("every new event has a privacy class and a scope in events/classification.json, and its schema closes the payload (additionalProperties false)", () => {
    const cls = json("events/classification.json").events as Record<string, { privacy: string; scope: string }>;
    for (const t of NEW) {
      const s = json(`events/${t}.schema.json`); const c = cls[t];
      expect(["NO_PATIENT_REFERENCE", "PSEUDONYMOUS_PATIENT_REF"], t).toContain(c?.privacy);
      expect(["CROSS_PRODUCT", "LOCAL"], t).toContain(c?.scope);
      expect(s.properties.data.additionalProperties, t).toBe(false);
      const fields = Object.keys(s.properties.data.properties);
      const patientish = fields.filter((f) => /^patient(Ref|Key)$/.test(f));
      expect(c.privacy === "PSEUDONYMOUS_PATIENT_REF", `${t} privacy class matches its fields`).toBe(patientish.length > 0);
    }
  });
  it("no new event carries clinical text, names, contacts or the raw DICOM study UID", () => {
    const banned = /^(findings?|impression|indication|clinicalIndication|content|text|notes?|name|patientName|phone|email|address|reference|nationalId|dob|studyInstanceUid|drug|items)$/i;
    for (const t of NEW) for (const k of Object.keys(json(`events/${t}.schema.json`).properties.data.properties)) expect(banned.test(k), `${t}.${k}`).toBe(false);
  });
  it("examples validate and an extra field is refused", () => {
    for (const t of NEW) {
      const ex = json(`events/examples/${t}.example.json`);
      expect(validateEvent(t, ex).valid, t).toBe(true);
      expect(validateEvent(t, { ...ex, data: { ...ex.data, patientName: "x" } }).valid, `${t} refuses an unknown field`).toBe(false);
    }
  });
  it("the 1.19.0 radiology events are untouched (no renaming, no new required field)", () => {
    expect(json("events/RadiologyReportReleased.schema.json").properties.data.required).toEqual(["reportId", "versionNo", "organizationId", "patientRef", "contentHash", "releasedAt"]);
    expect(json("events/RadiologyCriticalFindingEscalated.schema.json").properties.data.required).toEqual(["findingId", "reportId", "organizationId", "toLevel", "escalatedAt"]);
    expect(Object.keys(json("events/RadiologyReportReleased.schema.json")).filter((k) => k.startsWith("x-")).sort()).toEqual(["x-producer", "x-status"]);
  });
});
