import { describe, expect, it } from "vitest";
import { FLAG_CATALOGUE } from "../src/index.js";

/** 1.81.0 / E34: insurance programme scaffolds stay launch-locked OFF. */
describe("insurance programme flags (1.81.0)", () => {
  it("kiorly.patient_insurance is launch-locked with PDPL / simulated-coverage gate", () => {
    const f = FLAG_CATALOGUE.find((x) => x.key === "kiorly.patient_insurance");
    expect(f).toMatchObject({
      product: "kiorly",
      class: "Launch-locked",
      launchLocked: true,
    });
    expect(f!.gate).toContain("NEEDS_HUMAN");
    expect(f!.gate).toContain("PDPL");
    expect(f!.whenOff).toContain("membership");
  });

  it("kiorly.insurance_control_center is launch-locked global ops scaffold", () => {
    const f = FLAG_CATALOGUE.find((x) => x.key === "kiorly.insurance_control_center");
    expect(f).toMatchObject({
      product: "kiorly",
      class: "Launch-locked",
      launchLocked: true,
      scopes: ["global"],
    });
    expect(f!.gate).toContain("secret");
    expect(f!.whenOff).toContain("403");
  });
});
