import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, evaluateFlag } from "../src/index.js";

/** 1.75.0: Lab credential register (OB-27) and credential events (OB-28) are OFF with no snapshot, for every organisation; events depend on the register. */
describe("Lab credential flags 1.75.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(7[5-9]|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("default OFF until a snapshot records the gate", () => {
    for (const k of ["lab.credential_register", "lab.credential_events"]) {
      expect(evaluateFlag(null, k, { market: "EG", orgId: "org_1" }), k).toMatchObject({ enabled: false });
    }
    const on = (keys: string[]) => ({ flags: keys.map((key) => ({ key, launchLocked: true, gateSatisfied: true, values: {} })) }) as never;
    expect(evaluateFlag(on(["lab.credential_register"]), "lab.credential_register", { orgId: "org_1" }).enabled).toBe(true);
    expect(evaluateFlag(on(["lab.credential_register", "lab.credential_events"]), "lab.credential_events", { orgId: "org_1" }).enabled).toBe(true);
    expect(evaluateFlag(on(["lab.credential_events"]), "lab.credential_events", { orgId: "org_1" }).enabled, "events need the register").toBe(false);
  });
});
