import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE, evaluateFlag, type FlagCatalogueEntry } from "../src/index.js";

// 1.62.0: founder decision FC-WC (4 Dec 2026, relayed by the programme coordinator): "For the clinic gaps apply them as well for the new features".
// The general-clinic side of the clinic-affecting rows is ON by default, no gate; group sessions (T05) reach every clinic. Always-OFF items are unchanged.
const f = (k: string) => FLAG_CATALOGUE.find((x) => x.key === k)! as FlagCatalogueEntry;
const GENERAL = ["clinic.digital_forms", "clinic.feedback", "clinic.credential_alerts", "clinic.data_requests", "clinic.insurance_claims", "clinic.group_sessions"];
describe("1.62.0 FC-WC: clinic-affecting features ON for general clinics", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("ON by default, not launch-locked, no FC-WC gate, no org scope; the decision is recorded in the note", () => {
    for (const k of GENERAL) {
      expect(f(k), k).toMatchObject({ product: "kiorly-clinic", class: "Module", launchLocked: false, gate: null });
      expect(f(k).gateIds ?? [], k).not.toContain("FC-WC");
      expect(f(k).orgScope, k).toBeUndefined();
      expect(f(k).note, k).toMatch(/FC-WC.*apply them as well/);
      expect(evaluateFlag(null, k, { edition: "CLINIC", packs: [] }).enabled, k).toBe(true); // a general clinic
    }
    expect((FLAG_CATALOGUE as readonly FlagCatalogueEntry[]).some((x) => (x.gateIds ?? []).includes("FC-WC"))).toBe(false);
  });
  it("always-OFF items are unchanged", () => {
    for (const k of ["clinic.physio_dictation", "dental.dictation", "radiology.dictation", "nurse.dictation", "clinic.session_plans", "clinic.kiorly_pay_gateway", "dental.erx_handoff"]) expect(f(k)?.launchLocked, k).toBe(true);
    for (const k of ["clinic.physio_dictation", "clinic.session_plans"]) expect(evaluateFlag(null, k, { edition: "CLINIC", packs: ["pack_physio"] }).enabled, k).toBe(false);
  });
});
