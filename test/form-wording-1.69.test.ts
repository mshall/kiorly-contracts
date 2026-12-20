import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION } from "../src/index.js";

// 1.69.0: a form template can carry its wording (KVF 1.10.0 `body`, in the signed templateDigest), so worded forms such as consent reach the patient app.
// Optional; both languages when present, at most 20000 characters each. `requiresLegalReview` (KVF 1.10.0) travels too.
const schema = JSON.parse(readFileSync(new URL("../types/form-template.schema.json", import.meta.url), "utf8"));
const ajv = new Ajv2020({ strict: false, allErrors: true }); addFormats(ajv);
const validate = ajv.compile(schema);
const base = { templateRef: "consent-mri", version: 2, product: "RADIOLOGY", orgRef: "org_1", kind: "CONSENT", title: { en: "MRI consent", ar: "موافقة الرنين" }, fields: [{ id: "agree", kind: "YES_NO", label: { en: "I agree", ar: "أوافق" } }], status: "PUBLISHED", authoredBy: "PROVIDER" };
describe("1.69.0 form-template wording body", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("a template without a body still validates (unchanged)", () => { expect(validate(base), JSON.stringify(validate.errors)).toBe(true); });
  it("a body in both languages validates, long text included; requiresLegalReview may travel", () => {
    expect(validate({ ...base, body: { en: "I agree to the examination. ".repeat(600), ar: "أوافق على الفحص. ".repeat(600) }, requiresLegalReview: true }), JSON.stringify(validate.errors)).toBe(true);
  });
  it("one language only, empty text or over 20000 characters is refused", () => {
    expect(validate({ ...base, body: { en: "x" } })).toBe(false);
    expect(validate({ ...base, body: { en: "", ar: "ن" } })).toBe(false);
    expect(validate({ ...base, body: { en: "x".repeat(20001), ar: "ن" } })).toBe(false);
  });
});
