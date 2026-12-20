import { describe, it, expect } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE } from "../src/index.js";

/** 1.50.0 (additive): Kiorly Pay WS5 flags for Kiorly Radiology and Kiorly Dental. */
describe("Kiorly Pay WS5 flags 1.50.0", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(5\d|6\d|7\d|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  for (const [key, product] of [["radiology.kiorly_pay", "kiorly-radiology"], ["dental.kiorly_pay", "kiorly-dental"]] as const) {
    it(`${key}: launch-locked, owned by ${product}, gated by a human decision, and keeps existing payments serviceable when off`, () => {
      const f = FLAG_CATALOGUE.find((x) => x.key === key)!;
      expect(f).toBeTruthy(); expect(f.product).toBe(product); expect(f.launchLocked).toBe(true); expect(f.class).toBe("Launch-locked");
      expect(String(f.gate)).toMatch(/NEEDS_HUMAN/); expect(String(f.whenOff)).toMatch(/stay serviceable/); expect(String((f as { note?: string }).note)).toMatch(/signed .*callbacks/);
    });
  }
});
