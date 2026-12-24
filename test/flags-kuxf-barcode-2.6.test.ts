import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE, FLAGS, evaluateFlag, type FlagSnapshotShape } from "../src/index.js";

const f = FLAG_CATALOGUE.find((e) => e.key === "kuxf.barcode")!;

describe("contracts 2.6.0: kuxf.barcode kill switch", () => {
  it("is registered once, default ON: Module, not launch-locked, no gate, all three scopes", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.(6|[7-9]|\d{2,})\.\d+$/);
    expect(FLAG_CATALOGUE.filter((e) => e.key === "kuxf.barcode")).toHaveLength(1);
    expect(f.product).toBe("all");
    expect(f.class).toBe("Module");
    expect(f.launchLocked).toBe(false);
    expect(f.gate).toBeNull();
    expect(f.scopes).toEqual(["global", "market", "org"]);
    expect(f.dependsOn).toEqual([]);
    expect(f.keyPattern).toBe(false);
  });
  it("whenOff keeps data visible and names the typing fallback", () => {
    expect(f.whenOff).toContain("typing the code");
    expect(f.whenOff).toContain("no data is hidden");
  });
  it("is exported as a typed constant; evaluates ON by default and OFF only when explicitly set", () => {
    expect((FLAGS as Record<string, string>).KUXF_BARCODE).toBe("kuxf.barcode");
    const row = { key: "kuxf.barcode", class: "Module" as const, scopes: ["global", "market", "org"] as const, dependsOn: [], launchLocked: false, gateSatisfied: false };
    const snap = (values: object): FlagSnapshotShape => ({ product: "kiorly-clinic", version: 1, generatedAt: "2027-01-01T00:00:00.000Z", flags: [{ ...row, scopes: [...row.scopes], values }] } as FlagSnapshotShape);
    expect(evaluateFlag(snap({}), "kuxf.barcode", { market: "EG", orgId: "o1" }).enabled).toBe(true);
    expect(evaluateFlag(snap({ global: "OFF" }), "kuxf.barcode", { market: "EG", orgId: "o1" }).enabled).toBe(false);
  });
});
