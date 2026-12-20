import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const base = { eventId: "evt_1", occurredAt: "2027-03-05T11:12:00.000Z", producer: "kiorly-clinic", version: "1", aggregateId: "enc_1" };

describe("eRx P0 contract additions 1.15.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("the 1.14 PrescriptionIssued example still validates unchanged", () => {
    const ex = json("events/examples/PrescriptionIssued.example.json");
    expect(validateEvent("PrescriptionIssued", ex).valid).toBe(true);
  });
  it("PrescriptionIssued accepts prescriber, validity and quantitySource", () => {
    const ex = json("events/examples/PrescriptionIssued.example.json");
    const data = { ...ex.data, validUntil: "2027-04-04T11:12:00.000Z", validityDays: 30, prescriber: { name: "Dr A", licenceNo: "L-1", licenceVerified: true, facility: { id: "clinic_1", name: "Clinic" } }, items: [{ ...ex.data.items[0], quantitySource: "PRESCRIBER", refills: 1 }] };
    expect(validateEvent("PrescriptionIssued", { ...ex, data }).valid).toBe(true);
  });
  it("PRESCRIPTION_SHARED accepts quantity, validity and prescriber and still accepts the old shape", () => {
    const ex = json("events/examples/PRESCRIPTION_SHARED.example.json");
    expect(validateEvent("PRESCRIPTION_SHARED", ex).valid).toBe(true);
    const data = { ...ex.data, validUntil: "2027-04-04T11:12:00.000Z", prescriber: { name: "Dr A", licenceNo: "L-1" }, items: [{ name: "Amoxicillin", quantity: 21, quantityUnit: "capsule", quantitySource: "DERIVED" }] };
    expect(validateEvent("PRESCRIPTION_SHARED", { ...ex, data }).valid).toBe(true);
    expect(validateEvent("PRESCRIPTION_SHARED", { ...ex, data: { ...data, items: [{ name: "X", quantity: 0 }] } }).valid).toBe(false);
  });
  it("OrderIntent.prescription gains optional lines, validUntil, prescriber, source; nothing became required", () => {
    const s = json("openapi/kiorly-pharmacy.v1.openapi.json").components.schemas.OrderIntent;
    for (const k of ["lines", "validUntil", "prescriber", "source"]) expect(s.properties.prescription.properties[k]).toBeDefined();
    expect(s.properties.prescription.required).toBeUndefined();
    expect(s.required).toEqual(["orderId", "branchId", "lines"]);
  });
  void base;
});
