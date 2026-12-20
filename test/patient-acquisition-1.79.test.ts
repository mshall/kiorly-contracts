import { describe, expect, it } from "vitest";
import { FLAG_CATALOGUE } from "../src/index.js";

/** 1.79.0 / ADR-110: consent-based patient marketplace acquisition flags stay launch-locked OFF. */
describe("patient marketplace acquisition flags (1.79.0)", () => {
  it("patients.marketplace_acquisition is launch-locked on Clinic with counsel gate", () => {
    const f = FLAG_CATALOGUE.find((x) => x.key === "patients.marketplace_acquisition");
    expect(f).toMatchObject({
      product: "kiorly-clinic",
      class: "Launch-locked",
      launchLocked: true,
    });
    expect(f!.gate).toContain("NEEDS_HUMAN");
    expect(f!.gate).toContain("ADR-110");
  });

  it("kiorly.patient_acquisition_activation depends on the Clinic acquisition flag and stays locked", () => {
    const f = FLAG_CATALOGUE.find((x) => x.key === "kiorly.patient_acquisition_activation");
    expect(f).toMatchObject({
      product: "kiorly",
      class: "Launch-locked",
      launchLocked: true,
      dependsOn: ["patients.marketplace_acquisition"],
    });
    expect(f!.gate).toContain("NEEDS_HUMAN");
  });
});
