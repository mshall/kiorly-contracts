import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE, evaluateFlag, type FlagCatalogueEntry } from "../src/index.js";

// 1.64.0: one consistent switch per product for emitting the six cross-product vertical events (1.56.0) to Kiorly, replacing product-local switches
// (Pharmacy KX_EMIT_VERTICAL_EVENTS, Dental's own dental.vertical_events). Launch-locked OFF until the wc-e2e suite proves the Kiorly consumers (1.59.0) and the founder approves.
const KEYS = ["dental.vertical_events", "radiology.vertical_events", "pharmacy.vertical_events", "clinic.vertical_events"];
const f = (k: string) => FLAG_CATALOGUE.find((x) => x.key === k) as FlagCatalogueEntry | undefined;
describe("1.64.0 vertical-event emission flags", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("one launch-locked flag per emitting product, gate VE-WC, OFF without a snapshot", () => {
    for (const k of KEYS) {
      expect(f(k), k).toMatchObject({ class: "Launch-locked", launchLocked: true, gateIds: ["VE-WC"] });
      expect(f(k)!.gate, k).toMatch(/wc-e2e.*Kiorly consumers.*founder/);
      expect(evaluateFlag(null, k, { edition: "NURSE", packs: ["pack_physio"] }).enabled, k).toBe(false);
    }
    expect(f("clinic.vertical_events")!.orgScope).toBeUndefined(); // the Clinic emits for Nurse and Physio organisations; the event names the product
    expect(f("kiorly.vertical_events")).toMatchObject({ class: "Module", launchLocked: false }); // the consumer side stays ON
  });
});
