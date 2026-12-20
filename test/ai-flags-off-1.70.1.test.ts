import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, evaluateFlag } from "../src/index.js";

/** 1.70.1 (patch): AI-class flags never evaluate ON by default. Founder rule: clinical AI is OFF until the founder approves each feature (gate recorded in a Kiorly snapshot). */
const cat = JSON.parse(readFileSync("flags/catalogue.json", "utf8")) as { flags: Array<{ key: string; class: string; launchLocked: boolean; gate: string | null }> };
const ai = cat.flags.filter((f) => f.class === "AI");

describe("AI-class flags are OFF by default (1.70.1)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(70\.[1-9]|7[1-9]\.|[89]\d\.)/); });
  it("the catalogue has AI-class flags, and each is launch-locked with a written gate", () => {
    expect(ai.length).toBeGreaterThanOrEqual(7);
    for (const f of ai) { expect(f.launchLocked, f.key).toBe(true); expect((f.gate ?? "").length, f.key).toBeGreaterThan(10); }
  });
  it("with no snapshot every AI-class flag evaluates OFF, for any market and organisation", () => {
    for (const f of ai) for (const ctx of [{}, { market: "EG" }, { market: "EG", orgId: "org_1", entitled: true }]) {
      const d = evaluateFlag(null, f.key, ctx);
      expect(d.enabled, `${f.key} ${JSON.stringify(ctx)}`).toBe(false);
      expect(d.reason).toBe("no_snapshot_launch_locked");
    }
  });
  it("a snapshot that lists the key without its gate keeps it OFF; only a satisfied gate turns it on", () => {
    for (const f of ai) {
      expect(evaluateFlag({ flags: [{ key: f.key, launchLocked: true, values: {} }] } as never, f.key, {}).enabled, f.key).toBe(false);
    }
    const one = ai.find((f) => f.key === "clinic.ai_scribe")!;
    expect(evaluateFlag({ flags: [{ key: one.key, launchLocked: true, gateSatisfied: true, values: {} }] } as never, one.key, {}).enabled).toBe(true);
  });
});
