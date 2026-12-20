import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const NEW = ["LabReportRevoked", "LabOrderIssued", "LabOrderCancelled", "LabOrderSuperseded", "LabStructuredResultsShared"] as const;

describe("Laboratory programme contract additions 1.17.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); expect(json("package.json").version).toMatch(/^2\.\d+\.\d+$|^1\.(17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("every new example validates", () => { for (const t of NEW) expect(validateEvent(t, json(`events/examples/${t}.example.json`)).valid, t).toBe(true); });
  it("existing lab events still validate unchanged", () => { for (const t of ["LabOrderPlaced", "LabResultReleased", "LabReportCorrected", "LabCriticalEscalated"]) expect(validateEvent(t, json(`events/examples/${t}.example.json`)).valid, t).toBe(true); });
  it("LabReportRevoked: closed reason codes, no values, no free text", () => {
    const ex = json("events/examples/LabReportRevoked.example.json");
    expect(validateEvent("LabReportRevoked", { ...ex, data: { ...ex.data, reasonCode: "because" } }).valid).toBe(false);
    expect(validateEvent("LabReportRevoked", { ...ex, data: { ...ex.data, values: [1] } }).valid).toBe(false);
    for (const k of ["reportId", "orderId", "labId", "patientRef", "reportVersion", "revokedAt"]) { const { [k]: _o, ...rest } = ex.data; expect(validateEvent("LabReportRevoked", { ...ex, data: rest }).valid, k).toBe(false); }
    expect(Object.keys(json("events/LabReportRevoked.schema.json").properties.data.properties)).not.toContain("reason");
  });
  it("LabOrderIssued: needs consent, at least one test, valid priority, hash is hex; patient self-booking has no such event shape", () => {
    const ex = json("events/examples/LabOrderIssued.example.json");
    expect(validateEvent("LabOrderIssued", { ...ex, data: { ...ex.data, tests: [] } }).valid).toBe(false);
    expect(validateEvent("LabOrderIssued", { ...ex, data: { ...ex.data, priority: "WHENEVER" } }).valid).toBe(false);
    expect(validateEvent("LabOrderIssued", { ...ex, data: { ...ex.data, digestSha256: "xyz" } }).valid).toBe(false);
    expect(validateEvent("LabOrderIssued", { ...ex, data: { ...ex.data, issuerKind: "PATIENT" } }).valid).toBe(false);
    expect(validateEvent("LabOrderIssued", { ...ex, data: { ...ex.data, trustLevel: "SIGNED_FOR_SURE" } }).valid).toBe(false);
    const { consentToken: _c, ...noConsent } = ex.data;
    expect(validateEvent("LabOrderIssued", { ...ex, data: noConsent }).valid).toBe(false);
  });
  it("LabOrderCancelled / Superseded: ids and closed codes; superseded must name a later version", () => {
    const c = json("events/examples/LabOrderCancelled.example.json");
    expect(validateEvent("LabOrderCancelled", { ...c, data: { ...c.data, reasonCode: "meh" } }).valid).toBe(false);
    const s = json("events/examples/LabOrderSuperseded.example.json");
    expect(validateEvent("LabOrderSuperseded", { ...s, data: { ...s.data, supersededByVersion: 1 } }).valid).toBe(false);
  });
  it("LabStructuredResultsShared keeps original value, unit and interval, and requires consent and the performing lab", () => {
    const ex = json("events/examples/LabStructuredResultsShared.example.json");
    for (const k of ["consentToken", "performingLab", "items", "reportVersion"]) { const { [k]: _o, ...rest } = ex.data; expect(validateEvent("LabStructuredResultsShared", { ...ex, data: rest }).valid, k).toBe(false); }
    expect(validateEvent("LabStructuredResultsShared", { ...ex, data: { ...ex.data, verifyRef: "short" } }).valid).toBe(false);
    expect(validateEvent("LabStructuredResultsShared", { ...ex, data: { ...ex.data, items: [] } }).valid).toBe(false);
    expect(validateEvent("LabStructuredResultsShared", { ...ex, data: { ...ex.data, items: [{ analyteName: "x", valueType: "NUMERIC", value: 1, flag: "FINE" }] } }).valid).toBe(false);
  });
  it("producers are listed in the index", () => {
    const idx = json("events/index.json").events as Array<{ type: string; producer: string }>;
    expect(idx.find((e) => e.type === "LabReportRevoked")?.producer).toBe("kiorly-lab");
    expect(idx.find((e) => e.type === "LabOrderIssued")?.producer).toBe("kiorly-clinic");
  });
});
