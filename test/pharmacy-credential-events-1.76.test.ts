import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, evaluateFlag, FLAG_CATALOGUE } from "../src/index.js";

/** 1.76.0: pharmacy.credential_events is launch-locked and OFF with no snapshot, like clinic.credential_events. */
describe("Pharmacy credential events flag 1.76.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(7[6-9]|[89]\d|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("is in the catalogue as launch-locked for kiorly-pharmacy", () => {
    const f = FLAG_CATALOGUE.find((x) => x.key === "pharmacy.credential_events")!;
    expect(f).toBeTruthy(); expect(f.product).toBe("kiorly-pharmacy"); expect(f.class).toBe("Launch-locked"); expect(f.launchLocked).toBe(true);
    const clinic = FLAG_CATALOGUE.find((x) => x.key === "clinic.credential_events")!;
    expect(f.dependsOn).toEqual(clinic.dependsOn); expect(f.scopes).toEqual(clinic.scopes);
  });
  it("is OFF with no snapshot and OFF with a snapshot whose gate is not satisfied", () => {
    expect(evaluateFlag(null, "pharmacy.credential_events", { orgId: "o1", market: "EG" }).enabled).toBe(false);
    const snap = { product: "kiorly-pharmacy", version: 1, generatedAt: "2026-12-04T00:00:00Z", flags: [{ key: "pharmacy.credential_events", class: "Launch-locked", scopes: ["global", "market", "org"] as const, dependsOn: [], launchLocked: true, gateSatisfied: false, values: {} }] };
    expect(evaluateFlag(snap, "pharmacy.credential_events", { orgId: "o1" }).reason).toBe("awaiting_gate");
  });
});
