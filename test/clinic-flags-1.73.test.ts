import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, evaluateFlag, providerPolicyLayers, validateProviderPolicyLayers } from "../src/index.js";

/** 1.73.0: Clinic CM08, CM09 and the OB-22 onboarding gate are OFF with no snapshot, for every organisation. */
describe("Clinic flags 1.73.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(7[3-9]|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("default OFF until a snapshot records the gate", () => {
    for (const k of ["clinic.credential_expiry_v2", "clinic.data_retention_v2", "clinic.onboarding_provider_policy"]) {
      expect(evaluateFlag(null, k, { market: "EG", orgId: "org_1" }), k).toMatchObject({ enabled: false, reason: "no_snapshot_launch_locked" });
      expect(evaluateFlag({ flags: [{ key: k, launchLocked: true, gateSatisfied: true, values: {} }] } as never, k, { orgId: "org_1" }).enabled, k).toBe(true);
    }
  });
  it("OB-02 layers (engines 0.14.0 shape): EG validates, APPROVED needs two approvers, regulator mappings await counsel, unknown markets fail closed", () => {
    const eg = providerPolicyLayers("eg")!;
    expect(eg.layers.length).toBeGreaterThan(1); expect(validateProviderPolicyLayers(eg)).toEqual([]);
    expect(eg.layers.every((l) => l.meta.status !== "APPROVED" || l.meta.approvedBy.length >= 2)).toBe(true);
    expect(eg.layers.every((l) => l.meta.regulatoryReview === "NEEDS_COUNSEL_REVIEW")).toBe(true);
    const dental = eg.layers.find((l) => (l.scope as { vertical?: string }).vertical === "DENTAL")!;
    expect(JSON.stringify(dental.patch)).toContain("DENTAL_SYNDICATE"); // N-5: dentists are not on the Medical Syndicate
    const one = structuredClone(eg); (one.layers[0]!.meta as unknown as { approvedBy: string[] }).approvedBy = ["only-one"];
    expect(validateProviderPolicyLayers(one).length).toBeGreaterThan(0);
    for (const m of ["SA", "", null, "__proto__"]) expect(providerPolicyLayers(m as string)).toBeNull();
  });
});
