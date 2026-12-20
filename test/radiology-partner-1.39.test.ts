import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { CONTRACTS_VERSION } from "../src/index.js";

/** 1.39.0 (additive): optional facility licence evidence on the Radiology partner API Facility. */
const doc = JSON.parse(readFileSync(new URL("../openapi/kiorly-radiology-partner.v1.openapi.json", import.meta.url), "utf8"));
const compile = (name: string) => { const ajv = new (Ajv2020 as any)({ strict: false }); (addFormats as any)(ajv); return ajv.compile({ components: doc.components, $ref: `#/components/schemas/${name}` }); };
const base = { facilityId: "br1", organizationId: "org1", name: "Synthetic Imaging Centre", timezone: "Africa/Cairo", modalities: ["CT"] };

describe("Radiology partner API 1.39.0 facility licence evidence", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(39|4\d|5\d|6\d|7\d|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("a 1.38.0 facility without licence fields still validates (additive)", () => { expect(compile("Facility")(base)).toBe(true); });
  it("the four optional fields validate when present", () => {
    expect(compile("Facility")({ ...base, licenceNo: "FL-2026/0042", licenceValidUntil: "2027-06-30", radiationLicenceNo: "RAD 1234", radiationLicenceValidUntil: "2027-01-31" })).toBe(true);
  });
  it("a bad date, an empty number or an unknown field is refused", () => {
    const v = compile("Facility");
    expect(v({ ...base, licenceValidUntil: "30/06/2027" })).toBe(false);
    expect(v({ ...base, radiationLicenceNo: "" })).toBe(false);
    expect(v({ ...base, licenceVerified: true })).toBe(false);
  });
});
