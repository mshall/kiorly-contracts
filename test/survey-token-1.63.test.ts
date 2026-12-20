import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMMS_VARIABLE_TYPES, CONTRACTS_VERSION, FLAG_CATALOGUE, readSurveyToken, signSurveyToken, verifySurveyToken } from "../src/index.js";

// 1.63.0: the shared Kiorly survey page. Products sign a self-contained survey token with their webhook secret; Kiorly verifies it, shows the page and calls
// the product back (POST /vertical/v1/surveys/{surveyRef}/responses). No patient data in the token or the callback beyond the score and the patient's comment.
const SECRET = "whs_pharmacy_test_0123456789";
const claims = { product: "PHARMACY" as const, clientKey: "kp_pharm_1", orgRef: "org_01JG0D0001", orgName: "Demo Pharmacy, Maadi", surveyRef: "fb_01JG0D0000ABCDEFGH", expiresAt: "2030-01-15T00:00:00Z", locale: "ar" as const };
const verticals = JSON.parse(readFileSync(new URL("../openapi/kiorly-verticals.v1.openapi.json", import.meta.url), "utf8"));

describe("1.63.0 survey token and callback", () => {
  it("version, flag and the widened link type", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/);
    expect(FLAG_CATALOGUE.find((f) => f.key === "kiorly.survey_page")).toMatchObject({ product: "kiorly", class: "Module", launchLocked: false });
    expect(COMMS_VARIABLE_TYPES.linkToken.pattern).toMatch(/^\^\[A-Za-z0-9_-\]\{8,(256|512)\}\$$/); // widened to 512 in 1.68.0
  });
  it("signs a token that fits linkToken and verifies with the current or previous secret; tampering, a wrong secret and expiry fail", () => {
    const t = signSurveyToken(SECRET, claims);
    expect(t).toMatch(new RegExp(COMMS_VARIABLE_TYPES.linkToken.pattern));
    expect(verifySurveyToken(t, [SECRET], Date.parse("2030-01-01T00:00:00Z"))).toMatchObject({ ok: true, claims: { product: "PHARMACY", orgName: "Demo Pharmacy, Maadi", surveyRef: claims.surveyRef, locale: "ar" } });
    expect(verifySurveyToken(t, ["whs_new_secret_0123456789", SECRET], Date.parse("2030-01-01T00:00:00Z")).ok).toBe(true); // rotation
    expect(verifySurveyToken(t, ["whs_other_secret_0123456789"], Date.parse("2030-01-01T00:00:00Z"))).toEqual({ ok: false, reason: "INVALID" });
    expect(verifySurveyToken(t, [SECRET], Date.parse("2030-02-01T00:00:00Z"))).toEqual({ ok: false, reason: "EXPIRED" });
    const body = t.slice(3, t.length - 43); const forged = "sv1" + Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), s: "fb_someone_else" })).toString("base64url") + t.slice(-43);
    expect(verifySurveyToken(forged, [SECRET], Date.parse("2030-01-01T00:00:00Z"))).toEqual({ ok: false, reason: "INVALID" });
    expect(readSurveyToken("sv1short")).toBeNull();
    expect(() => signSurveyToken(SECRET, { ...claims, orgRef: "bad ref" })).toThrow();
    expect(() => signSurveyToken("short", claims)).toThrow();
  });
  it("the token carries no person: only product, client key, organisation, public name, survey reference, expiry, language", () => {
    const t = signSurveyToken(SECRET, claims);
    expect(Object.keys(JSON.parse(Buffer.from(t.slice(3, t.length - 43), "base64url").toString())).sort()).toEqual(["e", "k", "l", "n", "o", "p", "s"]);
  });
  it("the product callback is signed, idempotent, flag-gated and carries the score and comment only", () => {
    const o = verticals.paths["/surveys/{surveyRef}/responses"].post;
    expect(o).toMatchObject({ operationId: "verticalRecordSurveyResponse", "x-status": "draft", "x-contracts": "1.63.0" });
    expect(o.responses["403"]).toBeTruthy(); expect(o.responses["409"]).toBeTruthy();
    const b = o.requestBody.content["application/json"].schema;
    expect(b.required).toEqual(["responseId", "nps", "answeredAt"]);
    expect(Object.keys(b.properties).sort()).toEqual(["answeredAt", "comment", "nps", "responseId"]);
    expect(b.properties.nps).toMatchObject({ type: "integer", minimum: 0, maximum: 10 });
  });
});
