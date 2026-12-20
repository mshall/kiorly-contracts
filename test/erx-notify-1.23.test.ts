import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";
const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
describe("eRx notifications 1.23.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("PrescriptionPharmacyChosen example validates; required fields and the closed kind are enforced", () => {
    const ex = json("events/examples/PrescriptionPharmacyChosen.example.json");
    expect(validateEvent("PrescriptionPharmacyChosen", ex).valid).toBe(true);
    for (const k of ["prescriptionId", "clinicId", "choiceKind", "pharmacyRef", "pharmacyName", "chosenAt"]) {
      const { [k]: _o, ...rest } = ex.data;
      expect(validateEvent("PrescriptionPharmacyChosen", { ...ex, data: rest }).valid, `without ${k}`).toBe(false);
    }
    expect(validateEvent("PrescriptionPharmacyChosen", { ...ex, data: { ...ex.data, choiceKind: "MAYBE" } }).valid).toBe(false);
  });
  it("1.22 payloads still validate", () => { expect(validateEvent("PrescriptionIssued", json("events/examples/PrescriptionIssued.example.json")).valid).toBe(true); });
});
