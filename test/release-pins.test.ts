// D-F (W48): production dependencies and the build toolchain of the published tarball are exact versions; CONTRACTS_VERSION equals package.json.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION } from "../src/index";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string; dependencies: Record<string, string>; devDependencies: Record<string, string> };
const EXACT = /^\d+\.\d+\.\d+$/;

describe("release pins (D-F)", () => {
  it("production dependencies are exact", () => {
    for (const [name, range] of Object.entries(pkg.dependencies)) expect(range, name).toMatch(EXACT);
  });
  it("compiler and bundler that decide the tarball bytes are exact", () => {
    for (const name of ["typescript", "tsup"]) expect(pkg.devDependencies[name], name).toMatch(EXACT);
  });
  it("CONTRACTS_VERSION equals package.json", () => {
    expect(CONTRACTS_VERSION).toBe(pkg.version);
  });
});
