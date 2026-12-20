import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE, readSurveyToken, signSurveyToken, verifySurveyToken } from "../src/index.js";

// 1.67.0: the patient feedback engine. Survey links may name the provider's public Kiorly listing; Kiorly tells products the public rating (ids and numbers only).
const SECRET = "whs_radiology_test_0123456789";
const claims = { product: "RADIOLOGY" as const, clientKey: "kp_rad_1", orgRef: "org_01JG0F0002", orgName: "Demo Imaging, Nasr City", surveyRef: "ex_01JG0F0000ABCDEFGH", expiresAt: "2030-01-15T00:00:00Z", locale: "en" as const };
const json = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));

describe("1.67.0 patient feedback", () => {
  it("version and flags: the engine ON (Module), the AI adapter OFF by class and dependent on the engine", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/);
    expect(FLAG_CATALOGUE.find((f) => f.key === "kiorly.patient_feedback")).toMatchObject({ product: "kiorly", class: "Module", launchLocked: false });
    expect(FLAG_CATALOGUE.find((f) => f.key === "kiorly.review_ai_moderation")).toMatchObject({ product: "kiorly", class: "AI", dependsOn: ["kiorly.patient_feedback"] });
  });
  it("sv1 accepts an optional providerRef; tokens without it are unchanged and still verify", () => {
    const plain = signSurveyToken(SECRET, claims);
    expect(Object.keys(JSON.parse(Buffer.from(plain.slice(3, plain.length - 43), "base64url").toString())).sort()).toEqual(["e", "k", "l", "n", "o", "p", "s"]);
    expect(readSurveyToken(plain)).not.toHaveProperty("providerRef");
    const t = signSurveyToken(SECRET, { ...claims, providerRef: "fac_01JG0F0001" });
    expect(verifySurveyToken(t, [SECRET], Date.parse("2030-01-01T00:00:00Z"))).toMatchObject({ ok: true, claims: { providerRef: "fac_01JG0F0001", surveyRef: claims.surveyRef } });
    expect(() => signSurveyToken(SECRET, { ...claims, providerRef: "has space" })).toThrow();
  });
  it("ProviderRatingUpdated: Kiorly produces it, no patient reference, numbers and ids only", () => {
    const s = json("../events/ProviderRatingUpdated.schema.json");
    expect(s["x-producer"]).toBe("kiorly");
    const d = s.properties.data;
    expect(d.additionalProperties).toBe(false);
    expect(Object.keys(d.properties).filter((k) => !["aggregateType", "aggregateId"].includes(k)).sort()).toEqual(["average", "count", "dimensions", "distribution", "lowScoreReviewRef", "orgRef", "providerRef", "providerType", "ratingId", "updatedAt"]);
    expect(d.properties.providerType.enum).toEqual(["CLINIC_DOCTOR", "NURSE", "PHYSIO", "PHARMACY", "LAB", "RADIOLOGY", "DENTAL"]);
    expect(JSON.stringify(d)).not.toMatch(/"(text|comment|patient\w*|name|phone|email)"\s*:/i);
    expect(json("../events/classification.json").events.ProviderRatingUpdated).toEqual({ privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT" });
  });
  it("the product callback POST /ratings carries the event data and its eventId only", () => {
    const o = json("../openapi/kiorly-verticals.v1.openapi.json").paths["/ratings"].post;
    expect(o).toMatchObject({ operationId: "verticalRecordProviderRating", "x-status": "draft", "x-contracts": "1.67.0" });
    const b = o.requestBody.content["application/json"].schema;
    expect(b.additionalProperties).toBe(false);
    expect(b.required).toEqual(["eventId", "ratingId", "providerType", "providerRef", "average", "count", "distribution", "dimensions", "updatedAt"]);
    expect(Object.keys(b.properties)).not.toContain("text");
  });
});
