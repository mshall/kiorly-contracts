import { describe, expect, it } from "vitest";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, EVENT_SCHEMAS } from "../src/index.js";
// @ts-expect-error plain ESM generator shared with the test
import { buildKiorlyPayOpenApi, ERROR_CODES, ERROR_CODES_BY_STATUS, INTENT_STATUS } from "../scripts/kiorly-pay-openapi.mjs";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const spec = json("openapi/kiorly-pay.v1.openapi.json");

describe("1.46.0 (additive) and 1.47.0 (aligned with the served API): Kiorly Pay product payment API and payment events", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(4[6-9]|[5-9]\d|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); });

  it("the committed OpenAPI equals the generator output (no drift)", () => {
    expect(spec).toEqual(JSON.parse(JSON.stringify(buildKiorlyPayOpenApi(spec.info["x-contracts-version"]))));
  });

  it("base path, product-key HMAC security, unique operation ids, Idempotency-Key required on every mutating call", () => {
    expect(spec.servers[0].url).toBe("/api/v1/kiorly-pay/v1");
    expect(spec.components.securitySchemes.productKeyHmac.name).toBe("X-Kiorly-Product-Key");
    const ids: string[] = [];
    for (const [path, item] of Object.entries<any>(spec.paths)) for (const [method, op] of Object.entries<any>(item)) {
      ids.push(op.operationId);
      if (method !== "get") expect(op.parameters.find((p: any) => p.name === "Idempotency-Key")?.required, `${method} ${path}`).toBe(true);
      if (path !== "/payment-intents" && path !== "/payment-links" && path !== "/saved-methods") { const inQuery = op.parameters.some((p: any) => p.name === "orgId"); const inBody = !!op.requestBody && JSON.stringify(spec.components.schemas[op.requestBody.content["application/json"].schema.$ref.split("/").pop()].required).includes("orgId"); expect(inQuery || inBody, `orgId on ${method} ${path}`).toBe(true); }
    }
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.entries<any>(spec.paths).filter(([, i]) => Object.values<any>(i).some((o) => o["x-kiorly-status"] === "planned")).map(([p]) => p)).toEqual([]); // 1.52.0: links and saved methods are served
    expect(ids).toEqual(expect.arrayContaining(["getPaymentLink", "cancelPaymentLink", "chargeSavedMethod", "revokeSavedMethod", "listPaymentMethods", "createPaymentIntent", "getPaymentIntent", "confirmPaymentIntent", "capturePaymentIntent", "cancelPaymentIntent", "createRefund", "getRefund", "listSavedMethods", "createPaymentLink"]));
  });

  it("schemas compile; amounts are integers; no provider field; actions and errors validate", () => {
    const ajv = new Ajv({ strict: false, allErrors: true }); addFormats(ajv);
    ajv.addSchema({ $id: "pay", components: spec.components });
    const v = (n: string) => ajv.getSchema(`pay#/components/schemas/${n}`)!;
    expect(v("Money")({ amountMinor: 15000, currency: "EGP" })).toBe(true);
    expect(v("Money")({ amountMinor: 150.5, currency: "EGP" })).toBe(false);
    const create = { merchantRef: { product: "clinic", orgId: "o" }, subject: { type: "appointment", id: "a" }, amount: { amountMinor: 1, currency: "EGP" }, returnUrl: "https://x.test/r", method: "card" };
    expect(v("CreatePaymentIntentRequest")(create)).toBe(true);
    expect(v("CreatePaymentIntentRequest")({ ...create, provider: "paymob" })).toBe(false);
    expect(v("CreatePaymentIntentRequest")({ ...create, method: { family: "card" } })).toBe(false);
    const minimal = { merchantRef: { orgId: "org_1" }, subject: { type: "Appointment", id: "apt_01:x" }, amount: { amountMinor: 1, currency: "EGP" }, country: "EG", channel: "ios" };
    expect(v("CreatePaymentIntentRequest")(minimal)).toBe(true); // 1.48.0: product and returnUrl optional, country and channel accepted
    expect(v("CreatePaymentIntentRequest")({ ...minimal, channel: "front_desk" })).toBe(false);
    expect(v("CreatePaymentIntentRequest")({ ...minimal, subject: { type: "appt-1", id: "a" } })).toBe(false);
    expect(v("CreatePaymentIntentRequest")({ ...minimal, subject: { type: "appointment", id: "a b" } })).toBe(false);
    const props = spec.components.schemas.CreatePaymentIntentRequest.properties;
    expect(Object.keys(props).filter((k) => props[k]["x-kiorly-status"] === "planned").sort()).toEqual(["context", "customerRef", "expiresAt"]);
    expect(v("CheckoutAction")({ type: "cash_reference", reference: "123", amountMinor: 100, currency: "EGP", instructions: { en: "e", ar: "ع" } })).toBe(true);
    expect(v("CheckoutAction")({ type: "teleport" })).toBe(false);
    expect(v("Error")({ code: "IDEMPOTENCY_KEY_REUSED", message: "m" })).toBe(true);
    expect(v("Error")({ code: "NO_ELIGIBLE_PROVIDER", decisionId: "rd_1", candidates: [{ reasons: ["CURRENCY_NOT_SUPPORTED"] }] })).toBe(true);
    expect(v("PaymentIntent")({ id: "pi_1", status: "REQUIRES_ACTION", amount: { amountMinor: 15000, currency: "EGP" }, refundedMinor: 0, captureMode: "AUTO", method: "card", nextAction: { type: "redirect", url: "https://pay.test/x" }, subject: { type: "appointment", id: "a" }, createdAt: "2026-12-03T10:00:00Z", attempts: [{ seq: 1, operation: "createPayment", state: "SUBMITTED", failureClass: null }] })).toBe(true);
    expect(v("Refund")({ id: "rf_1", paymentId: "pi_1", amountMinor: 500, status: "SUCCEEDED" })).toBe(true);
    expect(v("PaymentLink")({ id: "pl_1", url: "https://pay.test/l/1", qr: { kind: "LINK", content: "https://pay.test/l/1" }, expiresAt: "2026-12-05T10:00:00Z", status: "CANCELLED", amount: { amountMinor: 500, currency: "EGP" }, subject: { type: "invoice", id: "inv_1" }, paymentId: "pi_1" })).toBe(true);
    expect(v("CreatePaymentLinkRequest")({ merchantRef: { orgId: "o" }, subject: { type: "invoice", id: "i" }, amount: { amountMinor: 1, currency: "EGP" }, expiresInSec: 299 })).toBe(false);
    const charge = { orgId: "o", customer: { kiorlyPatientRef: "kxpr_01" }, amount: { amountMinor: 1, currency: "EGP" }, initiator: "MIT", subject: { type: "renewal", id: "r1" } };
    expect(v("ChargeSavedMethodRequest")(charge)).toBe(true);
    expect(v("ChargeSavedMethodRequest")({ ...charge, customer: { kiorlyPatientRef: "kxpr_01", orgRef: "org_2" } })).toBe(false);
    expect(v("ChargeSavedMethodRequest")({ ...charge, customer: { ownerRef: "x" } })).toBe(false);
    expect(v("SavedMethodList")({ savedMethods: [{ id: "sm_1", methodFamily: "card", brand: "visa", last4: "4242", expMonth: 12, expYear: 2029, mitAllowed: true, status: "ACTIVE", createdAt: "2026-12-04T00:00:00Z" }] })).toBe(true);
    expect(ERROR_CODES_BY_STATUS[503]).toEqual(["PAY_ENVIRONMENT_REFUSED"]); expect(ERROR_CODES_BY_STATUS[422]).toContain("MERCHANT_AMBIGUOUS");
    expect(v("AvailableMethodsResponse")({ methods: [{ method: "wallet", brandingRequired: ["wallet.apple_pay"] }] })).toBe(true);
    expect(JSON.stringify(spec)).not.toMatch(/paymob|fawry|stripe/i);
    expect(ERROR_CODES).toContain("REFUND_EXCEEDS_CAPTURE"); expect(ERROR_CODES_BY_STATUS[422]).toContain("NO_ELIGIBLE_PROVIDER"); expect(INTENT_STATUS).toContain("UNKNOWN");
  });

  it("payment events: registered, examples validate, integer amounts, no payer or clinical fields, intent statuses match the API", () => {
    for (const t of ["PaymentIntentStatusChanged", "PaymentRefundStatusChanged"]) {
      const s = json(`events/${t}.schema.json`); const ex = json(`events/examples/${t}.example.json`);
      expect(EVENT_SCHEMAS).toHaveProperty(t);
      const ajv = new Ajv({ strict: false }); addFormats(ajv); ajv.addSchema(json("events/envelope.schema.json")); expect(ajv.validate(s, ex), JSON.stringify(ajv.errors)).toBe(true);
      const data = s.properties.data;
      expect(data.properties.amountMinor.type).toBe("integer"); expect(data.additionalProperties).toBe(false);
      expect(Object.keys(data.properties).join(",")).not.toMatch(/name|phone|email|address|diagnos|card|pan|token|provider/i);
    }
    expect(json("events/PaymentIntentStatusChanged.schema.json").properties.data.properties.status.enum).toEqual(INTENT_STATUS);
  });
});
