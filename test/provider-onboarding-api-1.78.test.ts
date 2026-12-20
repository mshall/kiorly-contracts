import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, validateEvent, validateProviderDomain } from "../src/index.js";
import { readJson } from "./helpers.js";

/** 1.78.0: the onboarding API matches what the platform serves (found by the Clinic's signed client against 1.72.0). */
const app = {
  applicationId: "pap_mx98sxzb3e2087a76d8cd905", orgRef: "org_1", market: "EG", policyPackVersion: "EG/*/*/*/*@1.1.0+EG/CLINIC/*/*/*@1.1.0+EG/LAB/*/*/*@1.1.0+EG/PHARMACY/*/*/*@1.1.0",
  verticals: ["CLINIC", "LAB", "PHARMACY"], organizationType: "MULTI_VERTICAL", operatingMode: "KIORLY_MARKETPLACE", status: "DRAFT", verificationMode: "FIXTURE", revision: 3,
  tasks: [{ taskKey: "moh_facility", kind: "CREDENTIAL", status: "REQUIRED", required: true, evidenceRefs: [], verificationSource: "FIXTURE", dependsOn: ["facility_licence"], expiresOn: null }],
  riskSignals: ["KYC_REVIEW"], restrictedCapabilities: [], createdAt: "2026-12-04T10:00:00.000Z", updatedAt: "2026-12-04T10:00:00.000Z", expiresAt: "2027-03-04T10:00:00.000Z",
};

describe("provider onboarding API 1.78.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(7[8-9]|8\d|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("ProviderApplication carries orgRef, revision, expiresAt, risk signals, restrictions and task dependencies; a long composed policy version fits", () => {
    expect(app.policyPackVersion.length).toBeGreaterThan(60);
    expect(validateProviderDomain("ProviderApplication", app)).toEqual([]);
    expect(validateProviderDomain("ProviderApplication", { ...app, policyPackVersion: "x".repeat(256) }).length).toBeGreaterThan(0);
  });
  it("activation gates answer the decision object", () => {
    const d = { applicationId: app.applicationId, risk: { tier: "MEDIUM", reasons: ["FIXTURE_VERIFICATION"], forceManualReview: true }, unmetMandatory: ["moh_facility"], restrictedCapabilities: [],
      gates: [{ gate: "MARKETPLACE_PARTICIPATION", scope: { level: "ORGANISATION", ref: "org_1" }, open: false, blockedBy: ["NOT_PRODUCTION_VERIFIED"], policyPackVersion: app.policyPackVersion, evaluatedAt: "2026-12-04T10:00:00.000Z" }] };
    expect(validateProviderDomain("ActivationDecision", d)).toEqual([]);
    const spec = readJson("openapi/kiorly-provider-onboarding.v1.openapi.json");
    expect(spec.paths["/provider-applications/{applicationId}/activation-gates"].get.responses["200"].content["application/json"].schema.$ref).toBe("#/components/schemas/ActivationDecision");
    expect(spec.servers[0].url).toBe("/api/v1/partners/v1");
    expect(spec.components.schemas.CreateProviderApplication.properties.orgRef).toBeUndefined(); // the organisation is the authenticated one
  });
  it("ProviderApplicationStatusChanged accepts the composed version up to 255 characters", () => {
    const ex = readJson("events/examples/ProviderApplicationStatusChanged.example.json");
    ex.data.policyPackVersion = app.policyPackVersion;
    expect(validateEvent("ProviderApplicationStatusChanged", ex)).toMatchObject({ valid: true });
  });
});
