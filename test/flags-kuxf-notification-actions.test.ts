import { describe, expect, it } from "vitest";
import { FLAG_CATALOGUE, SAFETY_NEVER_FLAGS } from "../src/index.js";

for (const key of ["kuxf.notification_actions"] as const) {
  const f = FLAG_CATALOGUE.find((e) => e.key === key);
  describe(`contracts: KUXF kill switch ${key}`, () => {
    it("is registered once, as a default-ON module flag with no launch lock and no gate", () => {
      expect(FLAG_CATALOGUE.filter((e) => e.key === key)).toHaveLength(1);
      expect(f).toBeDefined();
      expect(f!.class).toBe("Module");
      expect(f!.product).toBe("all");
      expect(f!.launchLocked).toBe(false);
      expect(f!.gate).toBeNull();
      expect(f!.scopes).toEqual(["global", "market", "org"]);
      expect(f!.dependsOn).toEqual([]);
    });
    it("says what OFF does and that nothing is recalled or auto-acknowledged", () => {
      expect(f!.whenOff.length).toBeGreaterThan(40);
      expect(f!.whenOff).toMatch(/nothing/);
      expect(f!.whenOff).toMatch(/no acknowledgement is sent/);
    });
    it("is not a safety, readiness or money flag and hits no safety-never token (ADR-025)", () => {
      for (const s of SAFETY_NEVER_FLAGS) for (const t of s.forbiddenKeyTokens) expect(f!.key.includes(t), `${s.id}:${t}`).toBe(false);
    });
  });
}
