import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import { CONTRACTS_VERSION } from "../src/index";

const schema = JSON.parse(readFileSync(new URL("../identity/passport-org-claims.schema.json", import.meta.url), "utf8"));

describe("Passport products 1.55.0 (additive: radiology and dental)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("kx_orgs: the 1.54 shape still validates; products may list radiology and dental; anything else is refused", () => {
    const v = new (Ajv2020 as unknown as new (o: object) => { compile: (s: object) => ((d: unknown) => boolean) })({ strict: false }).compile(schema);
    expect(v([{ org_id: "o1", role_hint: "owner" }])).toBe(true);
    expect(v([{ org_id: "o1", role_hint: "radiologist", products: ["radiology"] }, { org_id: "o2", role_hint: "dentist", products: ["dental", "clinic"] }])).toBe(true);
    expect(v([{ org_id: "o1", role_hint: "nurse", products: ["nurse"] }])).toBe(false); // the edition never travels in the token
    expect(v([{ org_id: "o1", role_hint: "owner", edition: "NURSE" }])).toBe(false);
    expect(schema["x-product-ref-claims"]).toMatchObject({ radiology: "kiorly_radiology_tenant_id", dental: "kiorly_dental_tenant_id" });
  });
});
