import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { CONTRACTS_VERSION } from "../src/index.js";

/** G-XP-01 (decisions 2a-A, 2b-A): the Radiology partner API Kiorly calls, 1.35.0 (additive). */
const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const doc = json("openapi/kiorly-radiology-partner.v1.openapi.json");
const compile = (name: string) => { const ajv = new (Ajv2020 as any)({ strict: false }); (addFormats as any)(ajv); return ajv.compile({ components: doc.components, $ref: `#/components/schemas/${name}` }); };

describe("Radiology partner API 1.35.0", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("six operations, each secured by the Passport client-credentials scheme with the right scope", () => {
    const ops = Object.values<any>(doc.paths).flatMap((p) => Object.values<any>(p));
    expect(ops.map((o) => o.operationId).sort()).toEqual(["partnerBook", "partnerBookingStatus", "partnerCancel", "partnerListFacilities", "partnerListServices", "partnerListSlots", "partnerPatientReport", "partnerPatientReports", "partnerRelayEvent"]);
    for (const o of ops) { const scope = o.security[0].passportClientCredentials[0]; expect(["radiology.partner.read", "radiology.partner.book", "radiology.partner.inbox", "radiology.partner.reports"]).toContain(scope); expect(o.responses["401"]).toBeTruthy(); expect(o.responses["503"]).toBeTruthy(); }
    expect(doc.paths["/partner/v1/bookings"].post.security[0].passportClientCredentials).toEqual(["radiology.partner.book"]);
    expect(doc.components.securitySchemes.passportClientCredentials.flows.clientCredentials).toBeTruthy();
  });
  it("a booking request needs the per-centre patient reference and the received referral with its consent token, and refuses anything else", () => {
    const v = compile("BookingRequest");
    const ok = { sourceRef: "kx_ib_1", facilityId: "br1", serviceId: "svc1", slotStartsAt: "2027-03-04T10:00:00.000Z", patient: { kiorlyPatientRef: "kxp_1" }, referral: { referralId: "rr_1", version: 1, digestSha256: "a".repeat(64), consentToken: "ct" } };
    expect(v(ok)).toBe(true);
    expect(v({ ...ok, patient: { kiorlyPatientRef: "kxp_1", name: "x" } })).toBe(false);
    expect(v({ ...ok, patient: { sub: "passport-sub" } })).toBe(false);
    const { referral: _r, ...noRef } = ok; expect(v(noRef)).toBe(false);
  });
  it("no schema carries a name or contact field; clinical text appears only in the patient's own report read-through (ReportRead)", () => {
    const keysOf = (o: unknown): string[] => (o && typeof o === "object" ? Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => [k, ...keysOf(v)]) : []);
    for (const [name, schema] of Object.entries<any>(doc.components.schemas)) {
      const keys = keysOf(schema.properties ?? {});
      for (const k of keys) expect(/^(patientName|fullName|phone|email|address|nationalId|dob|patientDob)$/.test(k), `${name}.${k}`).toBe(false);
      if (name !== "ReportRead") for (const k of keys) expect(/^(findings|impression|indication|technique)$/.test(k), `${name}.${k}`).toBe(false);
    }
  });
  it("1.36.0 additions: relay into a centre's inbox (radiology.partner.inbox) and released-report read-through (radiology.partner.reports); images stay out", () => {
    expect(doc.paths["/partner/v1/inbound/events"].post.security[0].passportClientCredentials).toEqual(["radiology.partner.inbox"]);
    expect(doc.paths["/partner/v1/patients/{kiorlyPatientRef}/reports"].get.security[0].passportClientCredentials).toEqual(["radiology.partner.reports"]);
    expect(doc.paths["/partner/v1/patients/{kiorlyPatientRef}/reports/{reportId}"].get.responses["200"]).toBeTruthy();
    expect(doc.components.schemas.ReportRead.properties.imagesAvailable.const).toBe(false);
    const relay = compile("RelayRequest");
    expect(relay({ organizationId: "o", source: "kiorly", event: { eventId: "e", type: "RadiologyReferralIssued", aggregateType: "RadiologyReferral", aggregateId: "r", occurredAt: "2027-01-01T00:00:00Z", data: {} } })).toBe(true);
    expect(relay({ organizationId: "o", source: "clinic", event: {} })).toBe(false);
  });
  it("the launch-locked flag radiology.partner_api is in the catalogue, default off by gate", () => {
    const f = (json("flags/catalogue.json").flags ?? json("flags/catalogue.json")).find((x: any) => x.key === "radiology.partner_api");
    expect(f.product).toBe("kiorly-radiology"); expect(f.launchLocked).toBe(true);
  });
});
