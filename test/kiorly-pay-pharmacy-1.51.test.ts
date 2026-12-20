import { describe, it, expect } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE } from "../src/index.js";

/** 1.51.0 (additive): Kiorly Pay WS5 flag for Kiorly Pharmacy. */
describe("Kiorly Pay WS5 flag 1.51.0", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(5\d|6\d|7\d|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("pharmacy.kiorly_pay: launch-locked, owned by kiorly-pharmacy, gated by a human decision, keeps existing payments serviceable and cash local", () => {
    const f = FLAG_CATALOGUE.find((x) => x.key === "pharmacy.kiorly_pay")!;
    expect(f).toBeTruthy(); expect(f.product).toBe("kiorly-pharmacy"); expect(f.launchLocked).toBe(true); expect(f.class).toBe("Launch-locked");
    expect(f.dependsOn).toEqual(["pharmacy.module"]);
    expect(String(f.gate)).toMatch(/NEEDS_HUMAN/); expect(String(f.whenOff)).toMatch(/stay serviceable/); expect(String(f.whenOff)).toMatch(/Cash and POS-terminal recording stay local/);
    expect(String((f as { note?: string }).note)).toMatch(/signed .*callbacks/); expect(String((f as { note?: string }).note)).toMatch(/nothing clinical/);
  });
});
