import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, FLAG_CATALOGUE } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const NEW = ["PatientRegistrationStarted", "PatientRegistrationCompleted", "PatientRegistrationFailed", "PatientIdentityCreated", "PatientIdentityVerified", "PatientIdentityMatched", "PatientIdentityConflictDetected", "PatientProfileUpdated", "PatientRecordLinked", "PatientIdentityMerged", "PatientConsentGranted", "PatientConsentRevoked", "PatientRelationshipCreated", "PatientMigrationCompleted", "HealthPassportRedeemed"];
const FLAGS_NEW = ["patients.identity_match", "patients.self_registration", "patients.voice_draft", "patients.id_ocr_draft", "patients.kiosk", "patients.whatsapp_onboarding", "patients.offline_drafts", "patients.onboarding_analytics", "kiorly.health_passport"];

describe("Patient identity contract additions 1.21.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); expect(json("package.json").version).toMatch(/^2\.\d+\.\d+$|^1\.(21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); });
  it("events are indexed with schema and example", () => {
    const idx = json("events/index.json").events as any[];
    for (const t of NEW) {
      expect(idx.some((e) => e.type === t), t).toBe(true);
      expect(json(`events/${t}.schema.json`).title).toBe(t);
      expect(json(`events/examples/${t}.example.json`).type).toBe(t);
    }
  });
  it("data forbids additional properties and requires eventVersion, tenantId, correlationId", () => {
    for (const t of NEW) {
      const d = json(`events/${t}.schema.json`).properties.data;
      expect(d.additionalProperties, t).toBe(false);
      for (const k of ["eventVersion", "tenantId", "correlationId"]) expect(d.required, `${t}.${k}`).toContain(k);
      expect(d.properties.eventVersion.const).toBe(1);
    }
  });
  it("no event carries a name, phone, national id or free text field", () => {
    const banned = /^(name|nameAr|nameEn|fullName|firstName|lastName|mobile|phone|phoneNumber|nationalId|nid|passport|dob|birthDate|dateOfBirth|address|email|text|note|notes|comment|reason|description|message)$/i;
    for (const t of NEW) for (const k of Object.keys(json(`events/${t}.schema.json`).properties.data.properties)) expect(banned.test(k), `${t}.${k}`).toBe(false);
  });
  it("examples are free of PII-shaped values", () => {
    for (const t of NEW) {
      const s = JSON.stringify(json(`events/examples/${t}.example.json`));
      expect(s).not.toMatch(/[؀-ۿ]/);
      expect(s).not.toMatch(/@/);
      expect(s).not.toMatch(/(?<![\w-])[23]\d{13}(?![\w-])/);
      expect(s).not.toMatch(/(?<![\w-])(?:\+?20|0020|0)?1[0125]\d{8}(?![\w-])/);
    }
  });
  it("nine flags, default ON (not launch-locked), correct products", () => {
    for (const k of FLAGS_NEW) {
      const f = FLAG_CATALOGUE.find((x) => x.key === k) as any;
      expect(f, k).toBeTruthy();
      expect(f.launchLocked).toBe(f.class === "AI"); // 1.70.1: the two AI drafting flags (voice, ID OCR) are launch-locked OFF; the rest stay default ON
      expect(f.product).toBe(k.startsWith("kiorly.") ? "kiorly" : "kiorly-clinic");
    }
  });
  it("earlier schemas are untouched (additive only)", () => {
    expect(json("events/RadiologyReferralIssued.schema.json").title).toBe("RadiologyReferralIssued");
    expect(json("events/PrescriptionIssued.schema.json").title).toBe("PrescriptionIssued");
  });
});
