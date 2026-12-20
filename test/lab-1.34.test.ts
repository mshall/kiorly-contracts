import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

describe("1.34.0 (additive): structured results to the ordering Kiorly Clinic under its own release consent (ADR-080 amendment, G-XP-05)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); expect(json("package.json").version).toMatch(/^2\.\d+\.\d+$|^1\.(34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); });

  it("consentEvidence.scope accepts the clinic and nurse import channels; the vault example and 1.33 payloads validate unchanged", () => {
    const ex = json("events/examples/LabStructuredResultsShared.example.json");
    expect(validateEvent("LabStructuredResultsShared", ex).valid).toBe(true);
    for (const c of ["KIORLY_CLINIC_IMPORT", "KIORLY_NURSE_IMPORT"]) {
      const ev = { ...ex, data: { ...ex.data, consentEvidence: { capturedAt: ex.data.consentEvidence.capturedAt, channel: c, scope: [c] } } };
      expect(validateEvent("LabStructuredResultsShared", ev).valid, c).toBe(true);
    }
    expect(validateEvent("LabStructuredResultsShared", { ...ex, data: { ...ex.data, consentEvidence: { ...ex.data.consentEvidence, scope: ["EVERYONE"] } } }).valid).toBe(false);
    expect(validateEvent("LabStructuredResultsShared", { ...ex, data: { ...ex.data, consentEvidence: { ...ex.data.consentEvidence, scope: [] } } }).valid).toBe(false);
  });
});
