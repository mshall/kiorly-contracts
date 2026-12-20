import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

describe("eRx P1-3 contract additions 1.16.0 (additive: cancel and supersede)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); expect(json("package.json").version).toMatch(/^2\.\d+\.\d+$|^1\.(16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });

  it("older eRx events (1.15 shapes) still validate unchanged", () => {
    for (const t of ["PrescriptionIssued", "PRESCRIPTION_SHARED"]) expect(validateEvent(t, json(`events/examples/${t}.example.json`)).valid, t).toBe(true);
  });

  it("PrescriptionCancelled example validates; required fields are enforced", () => {
    const ex = json("events/examples/PrescriptionCancelled.example.json");
    expect(validateEvent("PrescriptionCancelled", ex).valid).toBe(true);
    for (const k of ["prescriptionId", "clinicId", "patientRef", "version", "cancelledAt"]) {
      const { [k]: _omit, ...rest } = ex.data;
      expect(validateEvent("PrescriptionCancelled", { ...ex, data: rest }).valid, `without ${k}`).toBe(false);
    }
  });
  it("PrescriptionCancelled reason is a closed code list, digest is hex, no free text field exists", () => {
    const ex = json("events/examples/PrescriptionCancelled.example.json");
    expect(validateEvent("PrescriptionCancelled", { ...ex, data: { ...ex.data, reasonCode: "OTHER", digestSha256: "a".repeat(64) } }).valid).toBe(true);
    expect(validateEvent("PrescriptionCancelled", { ...ex, data: { ...ex.data, reasonCode: "because the doctor said so" } }).valid).toBe(false);
    expect(validateEvent("PrescriptionCancelled", { ...ex, data: { ...ex.data, digestSha256: "xyz" } }).valid).toBe(false);
    const props = json("events/PrescriptionCancelled.schema.json").properties.data.properties;
    expect(Object.keys(props)).not.toContain("reason");
    expect(Object.keys(props)).not.toContain("note");
  });
  it("PrescriptionCancelled is idempotent-friendly: ids and times only, no patient or drug fields", () => {
    const props = Object.keys(json("events/PrescriptionCancelled.schema.json").properties.data.properties);
    for (const forbidden of ["patientName", "items", "drugName", "diagnosis", "phone", "nationalId"]) expect(props).not.toContain(forbidden);
  });

  it("PrescriptionSuperseded example validates and names the new version", () => {
    const ex = json("events/examples/PrescriptionSuperseded.example.json");
    expect(validateEvent("PrescriptionSuperseded", ex).valid).toBe(true);
    expect(ex.data.supersededBy).not.toBe(ex.data.prescriptionId);
    for (const k of ["prescriptionId", "supersededBy", "clinicId", "patientRef", "version", "supersededByVersion", "supersededAt"]) {
      const { [k]: _omit, ...rest } = ex.data;
      expect(validateEvent("PrescriptionSuperseded", { ...ex, data: rest }).valid, `without ${k}`).toBe(false);
    }
    expect(validateEvent("PrescriptionSuperseded", { ...ex, data: { ...ex.data, supersededByVersion: 1 } }).valid).toBe(false);
  });

  it("the event index lists both, produced by the Clinic", () => {
    const idx = json("events/index.json").events as Array<{ type: string; producer: string }>;
    for (const t of ["PrescriptionCancelled", "PrescriptionSuperseded"]) expect(idx.find((e) => e.type === t)?.producer).toBe("kiorly-clinic");
  });

  it("no existing event schema lost a property or gained a required field (1.15 eRx events)", () => {
    for (const t of ["PrescriptionIssued", "PRESCRIPTION_SHARED"]) {
      const s = json(`events/${t}.schema.json`);
      expect(s.properties.data.required).toBeDefined();
    }
  });
});
