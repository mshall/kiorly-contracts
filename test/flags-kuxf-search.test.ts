import { describe, expect, it } from "vitest";
import { FLAG_CATALOGUE, SAFETY_NEVER_FLAGS } from "../src/index.js";

const f = FLAG_CATALOGUE.find((e) => e.key === "kuxf.search");

describe("contracts 2.8.0: KUXF search kill switch", () => {
  it("is registered once, as a default-ON module flag with no launch lock and no gate", () => {
    expect(FLAG_CATALOGUE.filter((e) => e.key === "kuxf.search")).toHaveLength(1);
    expect(f).toBeDefined();
    expect(f!.class).toBe("Module");
    expect(f!.product).toBe("all");
    expect(f!.launchLocked).toBe(false);
    expect(f!.gate).toBeNull();
    expect(f!.scopes).toEqual(["global", "market", "org"]);
    expect(f!.dependsOn).toEqual([]);
  });
  it("says what OFF does: each product keeps its own search, no data changes", () => {
    expect(f!.whenOff).toContain("each product keeps its own existing search");
    expect(f!.whenOff).toContain("no data is changed or lost");
  });
  it("is not a safety, readiness or money flag and hits no safety-never token (ADR-025)", () => {
    for (const s of SAFETY_NEVER_FLAGS) for (const t of s.forbiddenKeyTokens) expect(f!.key.includes(t), `${s.id}:${t}`).toBe(false);
  });
});
