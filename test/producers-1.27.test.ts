import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EVENT_META } from "../src/index";

const idx = JSON.parse(readFileSync(join(__dirname, "..", "events", "index.json"), "utf8")) as { events: { type: string; producer: string; producers?: string[] }[] };

describe("1.27.0 producer metadata (G-P1-03)", () => {
  it("ReferralLink* list every emitting product; the primary producer is unchanged", () => {
    for (const t of ["ReferralLinkCreated", "ReferralLinkRevoked"]) {
      const e = idx.events.find((x) => x.type === t)!;
      expect(e.producer).toBe("kiorly-clinic");
      expect(e.producers).toEqual(["kiorly-clinic", "kiorly-pharmacy", "kiorly-lab"]);
      expect((EVENT_META as Record<string, { producers?: readonly string[] }>)[t]!.producers).toEqual(["kiorly-clinic", "kiorly-pharmacy", "kiorly-lab"]);
    }
  });
  it("events with a single producer carry no producers key (1.26.0 readers see the same entries)", () => {
    const multi = idx.events.filter((e) => e.producers).map((e) => e.type).sort();
    expect(multi).toEqual(["AssessmentScored", "FormSubmitted", "InsuranceClaimStateChanged", "PatientIdentityConflictDetected", "PatientIdentityMerged", "ProviderCredentialStatusChanged", "ReferralLinkCreated", "ReferralLinkRevoked", "ResultReviewed", "VerticalBookingHeld", "VerticalBookingHoldResolved", "VerticalVisitOutcome"]); // 1.56.0: vertical facts emitted by several products // 1.37.0 (G-P1-07): the Lab also merges patients
    for (const e of idx.events.filter((x) => x.producers)) expect(e.producers).toContain(e.producer);
  });
  it("LabFacilityRecordUpdated stays out of the event index (it is a REST call)", () => {
    expect(idx.events.some((e) => e.type === "LabFacilityRecordUpdated")).toBe(false);
  });
});
