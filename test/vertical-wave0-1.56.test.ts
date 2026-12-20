import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION } from "../src/index";
import { evaluateFlag } from "../src/flags";
import { FLAG_CATALOGUE } from "../src/generated/flags";
import { readdirSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const cat = JSON.parse(readFileSync(new URL("../flags/catalogue.json", import.meta.url), "utf8"));
const wave0 = cat.flags.filter((f: any) => /World-class gap/.test(f.note ?? ""));

describe("vertical world-class programme 1.56.0, wave 0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });

  it("Nurse and Physio flags in the Clinic are scoped to NURSE-edition or pack_physio organisations, OFF for general clinics and for missing context", () => {
    const opts = { ctxNurse: { edition: "NURSE" }, ctxPhysio: { packs: ["pack_physio"] }, ctxGeneral: { edition: "CLINIC", packs: [] as string[] } };
    expect(evaluateFlag(null, "nurse.wound_care", opts.ctxNurse)).toMatchObject({ enabled: true, reason: "default" });
    expect(evaluateFlag(null, "nurse.wound_care", opts.ctxGeneral)).toMatchObject({ enabled: false, reason: "out_of_org_scope", scope: "org" });
    expect(evaluateFlag(null, "clinic.physio_outcomes", opts.ctxPhysio)).toMatchObject({ enabled: true });
    expect(evaluateFlag(null, "clinic.physio_outcomes", opts.ctxNurse)).toMatchObject({ enabled: false, reason: "out_of_org_scope" });
    expect(evaluateFlag(null, "clinic.group_sessions", opts.ctxGeneral).enabled).toBe(true); // 1.62.0 FC-WC: T05 reaches every clinic
    expect(evaluateFlag(null, "clinic.field_offline", opts.ctxNurse).enabled).toBe(true);
    expect(evaluateFlag(null, "clinic.field_offline", opts.ctxPhysio).enabled).toBe(true);
    expect(evaluateFlag(null, "clinic.field_offline", opts.ctxGeneral).enabled).toBe(false);
    // an explicit OFF still wins inside the scope
    const snap = { product: "kiorly-clinic", version: 1, generatedAt: "x", flags: [{ key: "nurse.wound_care", class: "Module", scopes: ["global", "market", "org"] as const, dependsOn: [], launchLocked: false, gateSatisfied: true, values: { orgs: { o1: "OFF" as const } } }] };
    expect(evaluateFlag(snap, "nurse.wound_care", { ...opts.ctxNurse, orgId: "o1" })).toMatchObject({ enabled: false, reason: "org_off" });
    // existing flags without orgScope are unchanged
    expect(evaluateFlag(null, "whatsapp_reminders", opts.ctxGeneral).enabled).toBe(true);
  });

  it("founder defaults: Dental, Radiology and Pharmacy features ON; human gates, clinical AI and the general-clinic side of clinic-affecting rows OFF", () => {
    for (const k of ["dental.online_booking", "radiology.structured_reporting", "pharmacy.serial_scan", "pharmacy.delivery", "dental.digital_forms", "radiology.insurance_claims"]) expect(evaluateFlag(null, k).enabled, k).toBe(true);
    for (const k of ["radiology.teleradiology", "pharmacy.storefront", "radiology.edge_gateway", "dental.dictation", "radiology.dictation", "nurse.dictation", "clinic.physio_dictation"]) expect(evaluateFlag(null, k, { edition: "NURSE", packs: ["pack_physio"] }).enabled, k).toBe(false);
    // 1.62.0 FC-WC (founder): the general-clinic side of the clinic-affecting rows is ON
    for (const k of ["clinic.digital_forms", "clinic.feedback", "clinic.credential_alerts", "clinic.data_requests"]) expect(evaluateFlag(null, k, { edition: "CLINIC", packs: [] }).enabled, k).toBe(true);
  });

  it("every wave 0 flag is catalogued with its gap row, nurse.* keep the NURSE edition, no key touches a safety control, and none is about live payments, controlled drugs, eRx validity or tax", () => {
    expect(wave0.length).toBe(96); // 95 in 1.56.0 + clinic.insurance_claims (1.62.0, S06 for general clinics)
    for (const f of wave0) {
      expect(f.note, f.key).toMatch(/World-class gap [SDRPNT]\d\d/);
      if (f.key.startsWith("nurse.")) { expect(f.edition, f.key).toBe("NURSE"); expect(f.orgScope, f.key).toEqual({ editions: ["NURSE"] }); }
      if (f.key.startsWith("clinic.physio_")) expect(f.orgScope?.packs, f.key).toEqual(["pack_physio"]);
      if (f.key === "clinic.group_sessions") expect(f.orgScope, f.key).toBeUndefined(); // 1.62.0 FC-WC: every clinic
      expect(f.key, f.key).not.toMatch(/pay|controlled|erx|tax|eta|zatca/);
    }
    expect(FLAG_CATALOGUE.find((f) => f.key === "clinic.field_offline")).toMatchObject({ orgScope: { editions: ["NURSE"], packs: ["pack_physio"] } });
  });
});

describe("1.56.0 shared types, events and the verticals API fragment", () => {
  const dir = new URL("../types/", import.meta.url);
  const types = readdirSync(dir).filter((f) => f.endsWith(".schema.json"));
  const ajv = new (Ajv2020 as unknown as new (o: object) => any)({ strict: false, allErrors: true });
  (addFormats as unknown as (a: unknown) => void)(ajv);
  it("seven shared type schemas compile and their examples validate; payers are MANUAL/MOCK/REAL with REAL gated; forms are provider-authored", () => {
    const wave0 = types.filter((f) => !f.startsWith("provider-")); // 1.72.0 provider-domain and provider-policy-pack have their own test (provider-onboarding-1.72)
    expect(wave0.sort()).toEqual(["credential", "form-submission", "form-template", "gs1-serial", "insurance-claim", "insurance-eligibility", "insurance-preauthorisation"].map((n) => `${n}.schema.json`));
    for (const f of wave0) {
      const s = JSON.parse(readFileSync(new URL(f, dir), "utf8"));
      const v = ajv.compile(s);
      for (const ex of s.examples) expect(v(ex), `${f}: ${JSON.stringify(v.errors)}`).toBe(true);
    }
    const tpl = JSON.parse(readFileSync(new URL("form-template.schema.json", dir), "utf8"));
    expect(tpl.properties.authoredBy.enum).toEqual(["PROVIDER"]);
    const elg = JSON.parse(readFileSync(new URL("insurance-eligibility.schema.json", dir), "utf8"));
    expect(elg.properties.payer.properties.mode.enum).toEqual(["MANUAL", "MOCK", "REAL"]);
  });
  it("no tax-authority, live-payment or controlled-drug content in the new types, events or API fragment (ADR-011, rules 2 and 5)", () => {
    const blobs = [...types.map((f) => readFileSync(new URL(f, dir), "utf8")), readFileSync(new URL("../openapi/kiorly-verticals.v1.openapi.json", import.meta.url), "utf8"),
      ...["VerticalBookingHeld", "VerticalBookingHoldResolved", "FormSubmitted", "InsuranceClaimStateChanged", "SerialDispensed", "AssessmentScored"].map((t) => readFileSync(new URL(`../events/${t}.schema.json`, import.meta.url), "utf8"))];
    for (const b of blobs) expect(b).not.toMatch(/\b(ETA|ZATCA|FTA|e-?invoic|tax authority|tax filing|controlled drug|narcotic|DEA)\b/i);
  });
  it("the six events are cross-product, PHI-free (ids, states, opaque patient keys, hashes) and indexed", () => {
    const idx = JSON.parse(readFileSync(new URL("../events/index.json", import.meta.url), "utf8"));
    const cls = JSON.parse(readFileSync(new URL("../events/classification.json", import.meta.url), "utf8")).events;
    for (const t of ["VerticalBookingHeld", "VerticalBookingHoldResolved", "FormSubmitted", "InsuranceClaimStateChanged", "SerialDispensed", "AssessmentScored"]) {
      expect(idx.events.some((e: any) => e.type === t), t).toBe(true);
      expect(cls[t].scope, t).toBe("CROSS_PRODUCT");
      const s = JSON.parse(readFileSync(new URL(`../events/${t}.schema.json`, import.meta.url), "utf8"));
      const fields = Object.keys(s.properties.data.properties);
      expect(fields.filter((k) => /answers$|score$|finding|diagnos|name|phone|email|notes?$/i.test(k)), t).toEqual([]);
    }
  });
  it("the API fragment references only the shared types and its own components, every operation is draft and answers 403 FEATURE_DISABLED", () => {
    const api = JSON.parse(readFileSync(new URL("../openapi/kiorly-verticals.v1.openapi.json", import.meta.url), "utf8"));
    const refs = JSON.stringify(api).match(/"\$ref":"[^"]+"/g) ?? [];
    for (const r of refs) expect(r).toMatch(/"\$ref":"(#\/components\/schemas\/[A-Za-z]+|\.\.\/types\/[a-z0-9-]+\.schema\.json)"/);
    for (const r of refs.filter((x) => x.includes("../types/"))) expect(types).toContain(r.split("/").pop()!.replace('"', ""));
    for (const [, item] of Object.entries<any>(api.paths)) for (const [, o] of Object.entries<any>(item)) { expect(o["x-status"]).toBe("draft"); expect(o.responses["403"]).toBeTruthy(); }
  });
});
