import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, evaluateFlag } from "../src/index.js";

/** 1.71.0: flags for the founder-approved Clinic modifications. Each is OFF with no snapshot and for every organisation until its gate is recorded. */
const KEYS = { "clinic.branch_hours_v2": "CM03", "clinic.patient_profile_v2": "CM04", "clinic.insurance_v2": "CM06", "clinic.invoice_lifecycle": "CM07", "clinic.accountant_export": "CM10" } as const;
const cat = JSON.parse(readFileSync("flags/catalogue.json", "utf8")) as { flags: Array<Record<string, any>> };

describe("Clinic modification flags 1.71.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(7[1-9]|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("five Clinic flags, org-scopable, no dependencies, launch-locked with a gate", () => {
    for (const [k, cm] of Object.entries(KEYS)) {
      const f = cat.flags.find((x) => x.key === k)!;
      expect(f, k).toMatchObject({ product: "kiorly-clinic", scopes: ["global", "market", "org"], dependsOn: [], launchLocked: true, class: "Launch-locked" });
      expect(f.note).toContain(cm); expect(f.gate.length).toBeGreaterThan(20); expect(f.whenOff.length).toBeGreaterThan(10);
    }
  });
  it("default OFF: no snapshot, any market and organisation", () => {
    for (const k of Object.keys(KEYS)) for (const ctx of [{}, { market: "EG", orgId: "org_1" }]) expect(evaluateFlag(null, k, ctx), k).toMatchObject({ enabled: false, reason: "no_snapshot_launch_locked" });
  });
  it("ON only through a snapshot whose gate is satisfied; an org OFF still wins", () => {
    const k = "clinic.invoice_lifecycle";
    const snap = (values: object) => ({ flags: [{ key: k, launchLocked: true, gateSatisfied: true, values }] }) as never;
    expect(evaluateFlag(snap({}), k, { orgId: "org_1" }).enabled).toBe(true);
    expect(evaluateFlag(snap({ orgs: { org_1: "OFF" } }), k, { orgId: "org_1" }).enabled).toBe(false);
  });
});
