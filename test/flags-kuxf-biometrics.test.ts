import { describe, expect, it } from "vitest";
import { FLAG_CATALOGUE, SAFETY_NEVER_FLAGS } from "../src/index.js";

const f = FLAG_CATALOGUE.find((e) => e.key === "kuxf.biometrics");

describe("contracts 2.11.0: KUXF biometrics kill switch", () => {
  it("is registered once, as a default-ON module flag with no launch lock and no gate", () => {
    expect(FLAG_CATALOGUE.filter((e) => e.key === "kuxf.biometrics")).toHaveLength(1);
    expect(f).toBeDefined();
    expect(f!.class).toBe("Module");
    expect(f!.product).toBe("all");
    expect(f!.launchLocked).toBe(false);
    expect(f!.gate).toBeNull();
    expect(f!.scopes).toEqual(["global", "market", "org"]);
    expect(f!.dependsOn).toEqual([]);
  });
  it("says OFF only switches the local lock and that server enforcement is unchanged", () => {
    expect(f!.whenOff).toContain("server step-up requirements");
    expect(f!.whenOff).toContain("still enforced by the server");
    expect(f!.note).toContain("never relaxes or replaces a server step-up or MFA requirement");
  });
  it("is not a safety or MFA flag and hits no safety-never token (ADR-025)", () => {
    for (const s of SAFETY_NEVER_FLAGS) for (const t of s.forbiddenKeyTokens) expect(f!.key.includes(t), `${s.id}:${t}`).toBe(false);
  });
});
