import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  CONTRACTS_VERSION, SUPPLIER_LINK_TTL_DAYS, checkTemplateVariables, newSupplierLinkId, parseSupplierLink, signSupplierLink, supplierLinkExpiry,
  validateCommunicationRequest, validateSupplierOrderResponse, validateSupplierOrderResponseResult, validateSupplierOrderView, verifySupplierLink,
} from "../src/index.js";
import * as S from "../src/supplier-link.js";
// @ts-expect-error plain ESM helper shared with the generator
import { buildSupplierLinkOpenApi } from "../scripts/supplier-link-openapi.mjs";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const NOW = new Date("2026-12-03T10:00:00Z");
const claims = () => ({ linkId: newSupplierLinkId(), orgId: "org_1", documentRef: "po_01JF9B", expiresAt: supplierLinkExpiry(NOW) });
const SECRET = "supplier_link_test_secret", OLD = "supplier_link_previous_secret";

describe("1.43.0 (additive): supplier order link", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(4[3-9]|[5-9]\d|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); });

  it("a signed token is well formed, fits the hub's linkToken variable and verifies with the current or the previous secret", () => {
    const c = claims(); const token = signSupplierLink({ ...c, secret: SECRET });
    expect(token).toMatch(/^sl1[A-Za-z0-9_-]{65}$/);
    expect(parseSupplierLink(token)?.linkId).toBe(c.linkId);
    expect(verifySupplierLink({ ...c, token, secrets: [SECRET], now: NOW })).toEqual({ ok: true, linkId: c.linkId });
    const old = signSupplierLink({ ...c, secret: OLD });
    expect(verifySupplierLink({ ...c, token: old, secrets: [SECRET, OLD], now: NOW }).ok).toBe(true);
    expect(checkTemplateVariables("pharmacy.supplier_order", "SUPPLIER_ORDER", { org: "Delta Pharmacy", reference: "PO-1042", link: token, date: "2026-12-10" })).toBeNull();
  });

  it("expired: refused at and after the expiry instant, never before", () => {
    const c = claims(); const token = signSupplierLink({ ...c, secret: SECRET });
    expect(verifySupplierLink({ ...c, token, secrets: [SECRET], now: new Date(new Date(c.expiresAt).getTime() - 1000) }).ok).toBe(true);
    expect(verifySupplierLink({ ...c, token, secrets: [SECRET], now: new Date(c.expiresAt) })).toMatchObject({ ok: false, code: "LINK_EXPIRED" });
  });

  it("tampered: any changed character, another link id, organisation, document or expiry, or an unknown secret is LINK_INVALID", () => {
    const c = claims(); const token = signSupplierLink({ ...c, secret: SECRET });
    const flip = (t: string, i: number) => t.slice(0, i) + (t[i] === "A" ? "B" : "A") + t.slice(i + 1);
    for (const i of [3, 10, 30, 40, 67]) expect(verifySupplierLink({ ...c, token: flip(token, i), secrets: [SECRET], now: NOW })).toMatchObject({ ok: false, code: "LINK_INVALID" });
    expect(verifySupplierLink({ ...c, orgId: "org_2", token, secrets: [SECRET], now: NOW })).toMatchObject({ ok: false, reason: "BAD_SIGNATURE" });
    expect(verifySupplierLink({ ...c, documentRef: "po_other", token, secrets: [SECRET], now: NOW })).toMatchObject({ ok: false, reason: "BAD_SIGNATURE" });
    expect(verifySupplierLink({ ...c, expiresAt: new Date(new Date(c.expiresAt).getTime() + 86_400_000), token, secrets: [SECRET], now: NOW })).toMatchObject({ ok: false, reason: "BAD_SIGNATURE" });
    expect(verifySupplierLink({ ...c, token, secrets: ["another"], now: NOW })).toMatchObject({ ok: false, reason: "BAD_SIGNATURE" });
    for (const bad of ["", "sl1", token.slice(0, -1), token + "A", "sl2" + token.slice(3), token.replace(/.$/, ".")]) expect(parseSupplierLink(bad)).toBeNull();
  });

  it("reused: the token itself is stateless, so single use is the product's row; the contract fixes the codes (LINK_USED 409, LINK_REVOKED 410)", () => {
    expect(S.SUPPLIER_LINK_ERROR_CODES).toMatchObject({ LINK_USED: 409, LINK_REVOKED: 410, LINK_EXPIRED: 410, LINK_INVALID: 404 });
    const c = claims(); const token = signSupplierLink({ ...c, secret: SECRET });
    expect(verifySupplierLink({ ...c, token, secrets: [SECRET], now: NOW }).ok).toBe(true); // verifying twice is fine; recording twice is refused by the product
  });

  it("expiry is 7 days by default and clamped to 1..30", () => {
    expect(SUPPLIER_LINK_TTL_DAYS).toEqual({ default: 7, min: 1, max: 30 });
    const day = 86_400_000;
    expect(supplierLinkExpiry(NOW).getTime() - NOW.getTime()).toBe(7 * day);
    expect(supplierLinkExpiry(NOW, 0).getTime() - NOW.getTime()).toBe(day);
    expect(supplierLinkExpiry(NOW, 90).getTime() - NOW.getTime()).toBe(30 * day);
  });

  it("the order view carries business data only: any extra field (a patient, a prescription) is refused", () => {
    const view = { reference: "PO-1042", documentKind: "PURCHASE_ORDER", buyer: { name: "Delta Pharmacy", phone: "+201000000000" }, linkStatus: "ACTIVE", expiresAt: "2026-12-10T10:00:00Z", requestedDeliveryDate: "2026-12-08",
      deliveryAddress: { name: "Main branch", line1: "12 Nile St", city: "Cairo" }, currency: "EGP", total: "1250.00", lines: [{ lineId: "l1", description: "Amoxicillin 500 mg caps x 20", quantity: 50, unit: "pack", unitPrice: "25.00" }] };
    expect(validateSupplierOrderView(view)).toEqual({ valid: true, errors: [] });
    expect(validateSupplierOrderView({ ...view, patient: { name: "x" } }).valid).toBe(false);
    expect(validateSupplierOrderView({ ...view, lines: [{ ...view.lines[0], patientRef: "p1" }] }).valid).toBe(false);
    expect(validateSupplierOrderView({ ...view, response: { action: "PROPOSE_CHANGES", at: "2026-12-04T10:00:00Z", lines: [{ lineId: "l1", quantity: 40 }], decision: "PENDING" } }).valid).toBe(true);
  });

  it("the answer: ACCEPT bare, DECLINE needs a reason, PROPOSE_CHANGES needs lines or a date; errors never echo values", () => {
    const k = { idempotencyKey: "resp-0001-abc" };
    expect(validateSupplierOrderResponse({ ...k, action: "ACCEPT" }).valid).toBe(true);
    expect(validateSupplierOrderResponse({ ...k, action: "ACCEPT", lines: [{ lineId: "l1", quantity: 1 }] }).valid).toBe(false);
    expect(validateSupplierOrderResponse({ ...k, action: "DECLINE" }).valid).toBe(false);
    expect(validateSupplierOrderResponse({ ...k, action: "DECLINE", reason: "Out of stock" }).valid).toBe(true);
    expect(validateSupplierOrderResponse({ ...k, action: "PROPOSE_CHANGES" }).valid).toBe(false);
    expect(validateSupplierOrderResponse({ ...k, action: "PROPOSE_CHANGES", proposedDeliveryDate: "2026-12-12" }).valid).toBe(true);
    expect(validateSupplierOrderResponse({ ...k, action: "PROPOSE_CHANGES", lines: [{ lineId: "l1", quantity: -1 }] }).valid).toBe(false);
    expect(validateSupplierOrderResponse({ idempotencyKey: "short", action: "ACCEPT" }).valid).toBe(false);
    const bad = validateSupplierOrderResponse({ ...k, action: "DECLINE", reason: "x".repeat(501) });
    expect(bad.valid).toBe(false); expect(bad.errors.join(" ")).not.toContain("xxxx");
    expect(validateSupplierOrderResponseResult({ status: "DUPLICATE", response: { action: "ACCEPT", at: "2026-12-04T10:00:00Z" } }).valid).toBe(true);
  });

  it("the hub request for a supplier link is valid (SUPPLIER_ORDER, supplier recipient, link variable)", () => {
    const c = claims(); const link = signSupplierLink({ ...c, secret: SECRET });
    const r = { idempotencyKey: "pharm-ntf:po_01JF9B", orgId: "org_1", purpose: "SUPPLIER_ORDER", templateKey: "pharmacy.supplier_order", recipient: { ref: "supplier:s1", kind: "SUPPLIER", email: "orders@example.com" }, variables: { org: "Delta Pharmacy", reference: "PO-1042", link }, consent: { basis: "TRANSACTIONAL" }, channels: ["EMAIL"] };
    expect(validateCommunicationRequest(r, { product: "kiorly-pharmacy" }).valid).toBe(true);
  });

  it("the OpenAPI document matches the schemas (no drift) and pharmacy.supplier_order_link is catalogued launch-locked", () => {
    expect(json("openapi/kiorly-supplier-order-link.v1.openapi.json")).toEqual(buildSupplierLinkOpenApi(S, json("package.json").version));
    const f = json("flags/catalogue.json").flags.find((x: { key: string }) => x.key === "pharmacy.supplier_order_link");
    expect([f.product, f.launchLocked, f.class, f.dependsOn]).toEqual(["kiorly-pharmacy", true, "Launch-locked", ["pharmacy.module"]]);
  });
});

describe("1.45.0 (additive): the Lab adopts the same supplier order link", () => {
  it("lab.supplier_order_link is catalogued for kiorly-lab, launch-locked, depending on lab.module", () => {
    const f = json("flags/catalogue.json").flags.find((x: { key: string }) => x.key === "lab.supplier_order_link");
    expect([f.product, f.launchLocked, f.class, f.dependsOn]).toEqual(["kiorly-lab", true, "Launch-locked", ["lab.module"]]);
  });
});
