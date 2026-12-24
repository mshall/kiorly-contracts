import { describe, expect, it } from "vitest";
import { FLAG_CATALOGUE, SAFETY_NEVER_FLAGS } from "../src/index.js";

const f = FLAG_CATALOGUE.find((e) => e.key === "kuxf.signature");

describe("contracts 2.8.0: KUXF signature kill switch", () => {
  it("is registered once, as a default-ON module flag with no launch lock and no gate", () => {
    expect(FLAG_CATALOGUE.filter((e) => e.key === "kuxf.signature")).toHaveLength(1);
    expect(f).toBeDefined();
    expect(f!.class).toBe("Module");
    expect(f!.product).toBe("all");
    expect(f!.launchLocked).toBe(false);
    expect(f!.gate).toBeNull();
    expect(f!.scopes).toEqual(["global", "market", "org"]);
    expect(f!.dependsOn).toEqual([]);
  });
  it("says what OFF does and that withdrawal is never gated", () => {
    expect(f!.whenOff).toContain("withdrawal is never gated by this flag");
  });
  it("is not a safety, readiness or money flag and hits no safety-never token (ADR-025)", () => {
    for (const s of SAFETY_NEVER_FLAGS) for (const t of s.forbiddenKeyTokens) expect(f!.key.includes(t), `${s.id}:${t}`).toBe(false);
  });
});
