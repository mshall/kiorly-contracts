import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, evaluateFlag } from "../src/index.js";

/** 1.74.0: Clinic onboarding flags are OFF with no snapshot, for every organisation. */
describe("Clinic onboarding flags 1.74.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(7[4-9]|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("default OFF until a snapshot records the gate", () => {
    for (const k of ["clinic.onboarding_engine", "clinic.credential_events", "clinic.org_import_receiver"]) {
      expect(evaluateFlag(null, k, { market: "EG", orgId: "org_1" }), k).toMatchObject({ enabled: false, reason: "no_snapshot_launch_locked" });
      expect(evaluateFlag({ flags: [{ key: k, launchLocked: true, gateSatisfied: true, values: {} }] } as never, k, { orgId: "org_1" }).enabled, k).toBe(true);
    }
  });
});
