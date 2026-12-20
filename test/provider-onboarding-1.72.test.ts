import { describe, expect, it } from "vitest";
import {
  CONTRACTS_VERSION, PROVIDER_DOMAIN_SCHEMA, PROVIDER_POLICY_PACK_MARKETS, evaluateFlag, providerPolicyPack, validateEvent, validateProviderDomain, validateProviderPolicyPack,
} from "../src/index.js";
import { readJson } from "./helpers.js";

/** 1.72.0 (additive): provider onboarding domain (OB-04), lifecycle events (OB-05), policy packs as data (OB-02), onboarding API, onboarding fence flags. */
describe("provider onboarding contracts 1.72.0", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(7[2-9]|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });

  it("OB-04: the nine business entities are distinct definitions with their own ids, referring to each other by id only", () => {
    const defs = PROVIDER_DOMAIN_SCHEMA.$defs as Record<string, any>;
    const nine = ["LegalEntity", "Facility", "Tenant", "Professional", "Employee", "Affiliation", "MarketplaceProvider", "BillingAccount", "SettlementBeneficiary"];
    for (const n of nine) expect(defs[n], n).toBeTruthy();
    const ids = nine.map((n) => defs[n].required[0]); expect(new Set(ids).size).toBe(9);
    expect(defs.Employee.properties.professionalId).toBeTruthy(); expect(defs.Professional.properties.tenantId).toBeUndefined(); // a professional is not an employee
    expect(defs.Facility.properties.legalEntityId).toBeTruthy(); expect(defs.Tenant.properties.legalEntityId).toBeTruthy(); expect(defs.LegalEntity.properties.facilityId).toBeUndefined();
    expect(defs.SettlementBeneficiary.properties.payoutDestinationRef).toBeTruthy(); expect(JSON.stringify(defs)).not.toMatch(/iban|accountNumber|nationalId|tax authority/i);
    expect(JSON.stringify(defs.LegalEntity)).toContain("ADR-011");
  });

  it("OB-04: objects validate; an embedded entity or an unknown field is refused", () => {
    const app = { applicationId: "pap_01JG2A0001", market: "EG", policyPackVersion: "eg-provider-onboarding-1.0.0", verticals: ["PHARMACY"], organizationType: "SINGLE_BRANCH", operatingMode: "KIORLY_MARKETPLACE", status: "SUBMITTED", verificationMode: "FIXTURE", tasks: [{ taskKey: "pharmacy_licence", kind: "CREDENTIAL", status: "REQUIRED", required: true }], createdAt: "2027-03-04T09:00:00.000Z", updatedAt: "2027-03-04T09:00:00.000Z" };
    expect(validateProviderDomain("ProviderApplication", app)).toEqual([]);
    expect(validateProviderDomain("ProviderApplication", { ...app, legalEntity: { legalName: "x" } }).length).toBeGreaterThan(0);
    expect(validateProviderDomain("ProviderApplication", { ...app, status: "APPROVED_BY_FIXTURE" }).length).toBeGreaterThan(0);
    expect(validateProviderDomain("Employee", { employeeId: "emp_01JG2A0001", tenantId: "org_1", personRef: "sub_1", role: "receptionist", status: "INVITED" })).toEqual([]);
  });

  it("OB-02: Egypt has a valid versioned pack; an unknown market fails closed (no fallback to Egypt)", () => {
    expect(PROVIDER_POLICY_PACK_MARKETS).toContain("EG");
    const eg = providerPolicyPack("eg");
    expect(eg?.version).toMatch(/^eg-provider-onboarding-\d+\.\d+\.\d+$/); expect(validateProviderPolicyPack(eg)).toEqual([]);
    expect(eg!.manualReviewWhen).toContain("FIXTURE_VERIFICATION");
    for (const m of ["SA", "ZY", "", null, undefined, "EGY", "__proto__"]) expect(providerPolicyPack(m as string)).toBeNull();
    expect(validateProviderPolicyPack({ ...eg, version: "1.0" }).length).toBeGreaterThan(0);
  });

  it("OB-05: three lifecycle events with correlation and causation ids, no PHI fields; examples validate", () => {
    for (const t of ["ProviderApplicationStatusChanged", "ProviderCredentialStatusChanged", "ProviderActivationChanged"]) {
      const ex = readJson(`events/examples/${t}.example.json`);
      expect(validateEvent(t, ex), t).toMatchObject({ valid: true });
      expect(ex.data.correlationId).toBeTruthy(); expect(ex.data.causationId).toBeTruthy();
      const schema = readJson(`events/${t}.schema.json`);
      expect(schema.properties.data.required).toEqual(expect.arrayContaining(["eventVersion", "correlationId"]));
      expect(JSON.stringify(schema.properties.data.properties)).not.toMatch(/"(name|phone|email|nationalId|licenceNumber|documentUrl)"/);
      const noCorr = structuredClone(ex); delete noCorr.data.correlationId; expect(validateEvent(t, noCorr)).toMatchObject({ valid: false });
    }
    const cls = readJson("events/classification.json");
    const row = (t: string) => (cls.events ?? cls)[t] ?? (cls.events ?? []).find?.((x: any) => x.type === t);
    expect(JSON.stringify(row("ProviderActivationChanged"))).toContain("NO_PATIENT_REFERENCE");
  });

  it("onboarding API: idempotent create (Idempotency-Key required), submit, evidence and activation gates", () => {
    const spec = readJson("openapi/kiorly-provider-onboarding.v1.openapi.json");
    const create = spec.paths["/provider-applications"].post;
    expect(create.parameters.find((p: any) => p.name === "Idempotency-Key").required).toBe(true);
    expect(Object.keys(create.responses)).toEqual(expect.arrayContaining(["200", "201", "409", "422"]));
    expect(spec.paths["/provider-applications/{applicationId}/activation-gates"].get.operationId).toBe("getProviderActivationGates");
    expect(spec.components.schemas.ActivationGate.properties.scope).toBeTruthy();
  });

  it("onboarding fence flags are launch-locked OFF with no snapshot", () => {
    for (const k of ["kiorly.onboarding_document_intelligence", "kiorly.onboarding_whatsapp"]) expect(evaluateFlag(null, k, { market: "EG" })).toMatchObject({ enabled: false, reason: "no_snapshot_launch_locked" });
  });
});
