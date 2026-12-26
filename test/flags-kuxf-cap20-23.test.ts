import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE, FLAG_KEYS, SAFETY_NEVER_FLAGS, evaluateFlag } from "../src/index.js";
import { readJson } from "./helpers.js";

const EXPECTED_KEYS = ["kuxf.widgets", "kuxf.medical_devices", "kuxf.health_data", "kuxf.wearables"] as const;
const safety = readJson("flags/safety-never-flags.json") as { items: Array<{ id: string; forbiddenKeyTokens: string[] }> };

type SnapshotArg = Parameters<typeof evaluateFlag>[0];
const snapshotOff = (key: string): SnapshotArg => ({ flags: [{ key, values: { global: "OFF" } }] }) as unknown as SnapshotArg;
const snapshotMarketOff = (key: string, market: string): SnapshotArg => ({ flags: [{ key, values: { markets: { [market]: "OFF" } } }] }) as unknown as SnapshotArg;

describe("contracts 2.28.0: four default-ON KUXF Module kill switches", () => {
  it("CONTRACTS_VERSION is 2.28.0", () => {
    expect(CONTRACTS_VERSION).toBe("2.28.0");
  });

  for (const key of EXPECTED_KEYS) {
    const f = FLAG_CATALOGUE.find((e) => e.key === key);
    describe(key, () => {
      it("is in FLAG_KEYS and registered once with Module default-ON shape and no gate or launch lock", () => {
        expect(FLAG_KEYS.filter((k) => k === key)).toHaveLength(1);
        expect(FLAG_CATALOGUE.filter((e) => e.key === key)).toHaveLength(1);
        expect(f).toBeDefined();
        expect(f!.class).toBe("Module");
        expect(f!.product).toBe("all");
        expect(f!.launchLocked).toBe(false);
        expect(f!.gate).toBeNull();
        expect(f!.keyPattern).toBe(false);
        expect(f!.scopes).toEqual(["global", "market", "org"]);
        expect(f!.dependsOn).toEqual([]);
      });

      it("evaluates default ON with no snapshot and OFF when explicitly switched off", () => {
        const def = evaluateFlag(null, key);
        expect(def.enabled).toBe(true);
        const off = evaluateFlag(snapshotOff(key), key);
        expect(off.enabled).toBe(false);
        expect(off.reason).toBe("global_off");
        const mOff = evaluateFlag(snapshotMarketOff(key, "EG"), key, { market: "EG" });
        expect(mOff.enabled).toBe(false);
        expect(mOff.reason).toBe("market_off");
        expect(evaluateFlag(snapshotMarketOff(key, "EG"), key, { market: "SA" }).enabled).toBe(true);
      });

      it("describes off behaviour preserving stored records and hits no safety-never token (ADR-025)", () => {
        expect(f!.whenOff.length).toBeGreaterThan(40);
        expect(f!.whenOff).toMatch(/untouched|not deleted|deleted/);
        const note = (f as unknown as { note?: string } | undefined)?.note ?? "";
        expect(note).toContain("2.28.0");
        expect(note).toContain("Default ON");
        for (const s of safety.items) {
          expect(key).not.toBe(s.id);
          for (const token of s.forbiddenKeyTokens) expect(key.includes(token), `${key} vs ${s.id}:${token}`).toBe(false);
        }
        for (const s of SAFETY_NEVER_FLAGS) {
          for (const token of s.forbiddenKeyTokens) expect(key.includes(token), `${key} vs generated ${s.id}:${token}`).toBe(false);
        }
      });
    });
  }
});
