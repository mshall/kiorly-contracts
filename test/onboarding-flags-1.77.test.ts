import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, evaluateFlag } from "../src/index.js";

/** 1.77.0: the applicant portal and the AI consultant are OFF with no snapshot; the consultant also needs the portal. */
describe("onboarding flags 1.77.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(7[7-9]|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("both OFF by default; the consultant stays OFF while the portal is OFF even with its own gate", () => {
    for (const k of ["kiorly.provider_applicant_portal", "kiorly.onboarding_ai_consultant"]) expect(evaluateFlag(null, k, { market: "EG" }), k).toMatchObject({ enabled: false, reason: "no_snapshot_launch_locked" });
    const snap = (portal: boolean) => ({ flags: [{ key: "kiorly.onboarding_ai_consultant", launchLocked: true, gateSatisfied: true, dependsOn: ["kiorly.provider_applicant_portal"], values: {} }, { key: "kiorly.provider_applicant_portal", launchLocked: true, gateSatisfied: portal, values: {} }] }) as never;
    expect(evaluateFlag(snap(false), "kiorly.onboarding_ai_consultant", {}).enabled).toBe(false);
    expect(evaluateFlag(snap(true), "kiorly.onboarding_ai_consultant", {}).enabled).toBe(true);
  });
});
