import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const sig = { contentSha256: "c".repeat(64), jws: "eyJhbGciOiJFUzI1NiJ9..c2ln", kid: "kms-abc", alg: "ES256", digestSha256: "a".repeat(64), version: 1, issuer: "clinic_1", signedAt: "2027-03-05T11:12:00.000Z", jwksUrl: "https://clinic.example/.well-known/kiorly-erx/jwks.json", trustLevel: "L2" };

describe("eRx signature 1.22.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); expect(json("package.json").version).toMatch(/^2\.\d+\.\d+$|^1\.(22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); });
  it("1.21 payload (no signature) still validates", () => {
    expect(validateEvent("PrescriptionIssued", json("events/examples/PrescriptionIssued.example.json")).valid).toBe(true);
  });
  it("optional signature validates and its required parts are enforced", () => {
    const ex = json("events/examples/PrescriptionIssued.example.json");
    expect(validateEvent("PrescriptionIssued", { ...ex, data: { ...ex.data, signature: sig } }).valid).toBe(true);
    for (const k of ["jws", "kid", "alg", "digestSha256", "version", "issuer", "signedAt"]) {
      const { [k]: _o, ...rest } = sig as Record<string, unknown>;
      expect(validateEvent("PrescriptionIssued", { ...ex, data: { ...ex.data, signature: rest } }).valid, `without ${k}`).toBe(false);
    }
    expect(validateEvent("PrescriptionIssued", { ...ex, data: { ...ex.data, signature: { ...sig, alg: "none" } } }).valid).toBe(false);
    expect(validateEvent("PrescriptionIssued", { ...ex, data: { ...ex.data, signature: { ...sig, digestSha256: "xyz" } } }).valid).toBe(false);
    expect(validateEvent("PrescriptionIssued", { ...ex, data: { ...ex.data, signature: { ...sig, trustLevel: "L9" } } }).valid).toBe(false);
    expect(validateEvent("PrescriptionIssued", { ...ex, data: { ...ex.data, signature: { ...sig, contentSha256: "nope" } } }).valid).toBe(false);
    const { contentSha256: _c, ...noContent } = sig;
    expect(validateEvent("PrescriptionIssued", { ...ex, data: { ...ex.data, signature: noContent } }).valid, "contentSha256 is optional").toBe(true);
  });
});
