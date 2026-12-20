import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE, FLAGS, SAFETY_NEVER_FLAGS } from "../src/index.js";

const KEYS = ["dental.enabled", "dental.marketplace", "dental.imaging", "dental.lab_work_orders", "dental.staff_app", "dental.messaging", "dental.erx_handoff", "dental.patient_app", "dental.ai"] as const;
const ORDINARY = ["dental.lab_work_orders", "dental.staff_app"];
const by = (k: string) => FLAG_CATALOGUE.find((f) => f.key === k) as any;

describe("Kiorly Dental flags 1.20.0 (additive, ADR-095)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });

  it("exactly the nine dental keys exist; vendor, regulator and counsel dependent ones are launch-locked, the two ordinary capabilities are not", () => {
    expect(FLAG_CATALOGUE.filter((f) => f.key.startsWith("dental.") && f.key !== "dental.comms_via_hub" /* ADR-101 (1.28.0) cross-product flag, tested in communications-1.28 */ && f.key !== "dental.kiorly_pay" /* Kiorly Pay WS5 (1.50.0), tested in kiorly-pay-radiology-dental-1.50 */ && f.key !== "dental.vertical_events" /* 1.64.0, tested in vertical-events-emit-1.64 */ && !/World-class gap/.test((f as { note?: string }).note ?? "") /* 1.56.0 wave 0, tested in vertical-wave0-1.56 */).map((f) => f.key).sort()).toEqual([...KEYS].sort());
    for (const k of KEYS) {
      const f = by(k);
      expect(f.product).toBe("kiorly-dental");
      if (ORDINARY.includes(k)) { expect(f.class).toBe("Module"); expect(f.launchLocked).toBe(false); expect(f.gate).toBeNull(); }
      else { expect(f.launchLocked).toBe(true); expect(String(f.gate)).toMatch(/NEEDS_HUMAN/); for (const g of f.gateIds ?? []) expect(f.gate).toContain(g); }
      expect(f.whenOff).toMatch(/readable|honoured|unaffected|queued|stay in Kiorly Dental|hidden/);
    }
    expect(FLAGS.DENTAL_ENABLED).toBe("dental.enabled");
  });

  it("dependencies and gates", () => {
    expect(by("dental.enabled").dependsOn).toEqual([]);
    expect(by("dental.enabled").gateIds).toEqual(["GDN1"]);
    expect(by("dental.marketplace").dependsOn).toEqual(["kiorly.marketplace", "dental.enabled"]);
    expect(by("dental.marketplace").gateIds).toEqual(["GDN2"]);
    for (const k of ["dental.imaging", "dental.lab_work_orders", "dental.staff_app", "dental.messaging", "dental.erx_handoff", "dental.patient_app"]) expect(by(k).dependsOn).toEqual(["dental.enabled"]);
    for (const k of ["dental.imaging", "dental.erx_handoff"]) expect(by(k).gateIds).toEqual(["GDN1"]);
    expect(by("dental.ai").dependsOn).toEqual(["dental.enabled", "ai_assistant"]);
    expect(by("ai_assistant")).toBeTruthy();
  });

  it("no dental key matches a safety-never-flag token", () => {
    for (const k of KEYS) for (const s of SAFETY_NEVER_FLAGS) for (const t of s.forbiddenKeyTokens) expect(k.includes(t), `${k} vs ${s.id}:${t}`).toBe(false);
  });

  it("no dental key names sterilization, disinfection or consent", () => {
    for (const f of FLAG_CATALOGUE.filter((x) => x.key.startsWith("dental."))) expect(f.key).not.toMatch(/steril|disinfect|consent/i);
  });
});
