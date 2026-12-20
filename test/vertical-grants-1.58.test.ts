import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE } from "../src/index.js";

// 1.58.0 (wave 2, N04): products verify a Kiorly family grant before answering the family view. No PHI in either direction.
const api = JSON.parse(readFileSync(new URL("../openapi/kiorly-vertical-grants.v1.openapi.json", import.meta.url), "utf8"));
const verticals = JSON.parse(readFileSync(new URL("../openapi/kiorly-verticals.v1.openapi.json", import.meta.url), "utf8"));

describe("1.58.0 vertical family-grant verification", () => {
  it("version and flag", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/);
    expect(FLAG_CATALOGUE.find((f) => f.key === "kiorly.vertical_grant_verify")).toMatchObject({ product: "kiorly", class: "Module", launchLocked: false });
    expect(FLAG_CATALOGUE.find((f) => f.key === "kiorly.vertical_events")).toMatchObject({ product: "kiorly", class: "Module", launchLocked: false }); // 1.59.0
  });
  it("the route is signed, flag-gated, Kiorly-hosted and answers status and scopes only", () => {
    expect(api.servers).toEqual([{ url: "/api/v1/vertical" }]);
    const o = api.paths["/grants/verify"].post;
    expect(o).toMatchObject({ operationId: "kiorlyVerifyFamilyGrant", "x-status": "draft", "x-flag": "kiorly.vertical_grant_verify" });
    for (const h of ["X-Kiorly-Client-Key", "X-Kiorly-Timestamp", "X-Kiorly-Nonce", "X-Kiorly-Signature"]) expect(o.parameters.find((p: { name: string }) => p.name === h).required).toBe(true);
    expect(o.responses["403"]).toBeTruthy();
    const req = api.components.schemas.GrantVerifyRequest, res = api.components.schemas.GrantVerifyResult;
    expect(req.required).toEqual(["grantRef", "orgRef", "patientRef"]);
    expect(req.properties.grantRef.pattern).toBe("^kx_cf_[A-Za-z0-9_-]{4,60}$");
    expect(Object.keys(res.properties).sort()).toEqual(["checkedAt", "expiresAt", "grantRef", "scopes", "status"]); // nothing about the member or the patient
    expect(res.properties.status.enum).toEqual(["ACTIVE", "PENDING", "EXPIRED", "REVOKED", "UNKNOWN"]);
    expect(res.additionalProperties).toBe(false);
  });
  it("the family view points at the verification and fails closed", () => {
    expect(verticals.paths["/patients/{patientRef}/family-view"].get.description).toMatch(/grants\/verify[\s\S]*409 GRANT_NOT_ACTIVE/);
  });
});
