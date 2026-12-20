import { describe, expect, it } from "vitest";
import { COMMS_VARIABLE_TYPES, CONTRACTS_VERSION, readSurveyToken, signSurveyToken, verifySurveyToken } from "../src/index.js";

// 1.68.0 (wc-pharmacy report): real names did not fit. Arabic is ~2.7 token characters per letter, so a 30-letter Arabic pharmacy name or any providerRef
// with cuid ids overflowed 256. The limit is now 512 and the name is optional (Kiorly shows the listing or registration name when the token carries none).
// Tokens signed before 1.68.0 still verify.
const SECRET = "whs_pharmacy_test_0123456789";
const cuid = (c: string) => `c${c.repeat(24)}`; // 25 characters, like a cuid
const base = { product: "PHARMACY" as const, clientKey: "kc_1a2b3c4d", orgRef: cuid("o"), surveyRef: cuid("s"), expiresAt: "2030-01-15T00:00:00Z" };
const NOW = Date.parse("2030-01-01T00:00:00Z");
describe("1.68.0 survey token fits real names", () => {
  it("version and limits", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/);
    expect(COMMS_VARIABLE_TYPES.linkToken.pattern).toBe("^[A-Za-z0-9_-]{8,512}$");
  });
  it("a 60-letter Arabic name plus providerRef with cuid ids fits and verifies", () => {
    const orgName = "صيدلية الشفاء الكبرى فرع مدينة نصر الحي السابع شارع مكرم عبيد".slice(0, 60);
    const t = signSurveyToken(SECRET, { ...base, orgName, providerRef: cuid("p"), locale: "ar" });
    expect(t.length).toBeLessThanOrEqual(512);
    expect(t).toMatch(new RegExp(COMMS_VARIABLE_TYPES.linkToken.pattern));
    expect(verifySurveyToken(t, [SECRET], NOW)).toMatchObject({ ok: true, claims: { orgName, providerRef: cuid("p") } });
  });
  it("the name is optional: without it the token is short and the page shows the listing or registration name", () => {
    const t = signSurveyToken(SECRET, { ...base, providerRef: cuid("p") });
    expect(t.length).toBeLessThan(256);
    const v = verifySurveyToken(t, [SECRET], NOW);
    expect(v.ok && v.claims.orgName).toBeUndefined();
    expect(readSurveyToken(t)).toMatchObject({ orgRef: base.orgRef, providerRef: cuid("p") });
  });
  it("tokens signed the 1.63.0 way (name inside, under 256) still verify", () => {
    const t = signSurveyToken(SECRET, { ...base, orgName: "Demo Pharmacy" });
    expect(t.length).toBeLessThanOrEqual(256);
    expect(verifySurveyToken(t, [SECRET], NOW)).toMatchObject({ ok: true, claims: { orgName: "Demo Pharmacy" } });
  });
});
