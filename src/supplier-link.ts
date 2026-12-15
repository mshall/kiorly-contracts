/**
 * Supplier order link (1.43.0, additive). A product (Kiorly Pharmacy first; Lab and Dental may reuse it) sends a supplier, through the Kiorex hub as
 * purpose SUPPLIER_ORDER (template variable `link`), a signed, expiring link to a read-only order page. The supplier can accept, decline with a
 * reason, or propose quantity and date changes; proposals go back to the buyer for approval. The page carries business data only: never a patient,
 * a prescription or anything that identifies one.
 *
 * Token: "sl1" + linkId (22 base64url chars, 16 random bytes) + signature (43 base64url chars, HMAC-SHA256). The signature binds the link id, the
 * organisation, the document reference and the expiry, so a tampered or forged token fails without a database lookup of anything secret. The
 * product stores the link row (id, organisation, document, expiry, status) and enforces single use, revocation and reissue; this module only signs,
 * parses and verifies. Secrets rotate: verify with the current and the previous secret.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import type { ErrorObject } from "ajv";

export const SUPPLIER_LINK_PREFIX = "sl1";
export const SUPPLIER_LINK_TOKEN_PATTERN = "^sl1[A-Za-z0-9_-]{65}$";
/** Expiry in days: default 7, configurable per organisation within [min, max]. */
export const SUPPLIER_LINK_TTL_DAYS = { default: 7, min: 1, max: 30 } as const;
/** Closed error codes of the link API (HTTP status in the value). */
export const SUPPLIER_LINK_ERROR_CODES = {
  LINK_INVALID: 404, // malformed, unknown, forged or tampered: indistinguishable on purpose
  LINK_EXPIRED: 410,
  LINK_REVOKED: 410, // revoked or replaced by a reissued link
  LINK_USED: 409, // a different response was already recorded (single use); the same idempotency key replays the first answer
  VALIDATION_FAILED: 422,
  FEATURE_DISABLED: 403,
} as const;
export type SupplierLinkErrorCode = keyof typeof SUPPLIER_LINK_ERROR_CODES;
export const SUPPLIER_RESPONSE_ACTIONS = ["ACCEPT", "DECLINE", "PROPOSE_CHANGES"] as const;
export type SupplierResponseAction = (typeof SUPPLIER_RESPONSE_ACTIONS)[number];

const ID_LEN = 22, SIG_LEN = 43;
export const newSupplierLinkId = (): string => randomBytes(16).toString("base64url");
const canonical = (i: { linkId: string; orgId: string; documentRef: string; expiresAt: Date | string }) =>
  [SUPPLIER_LINK_PREFIX, i.linkId, i.orgId, i.documentRef, String(Math.floor(new Date(i.expiresAt).getTime() / 1000))].join("\n");
const mac = (secret: string, c: string) => createHmac("sha256", secret).update(c).digest("base64url");

export interface SupplierLinkClaims { linkId: string; orgId: string; documentRef: string; expiresAt: Date | string }
export function signSupplierLink(i: SupplierLinkClaims & { secret: string }): string {
  if (!/^[A-Za-z0-9_-]{22}$/.test(i.linkId)) throw new Error("linkId must be 22 base64url characters (newSupplierLinkId)");
  if (!i.secret) throw new Error("secret required");
  return `${SUPPLIER_LINK_PREFIX}${i.linkId}${mac(i.secret, canonical(i))}`;
}
/** The link id of a well-formed token (to load the link row), or null. Says nothing about validity. */
export function parseSupplierLink(token: unknown): { linkId: string; signature: string } | null {
  if (typeof token !== "string" || !new RegExp(SUPPLIER_LINK_TOKEN_PATTERN).test(token)) return null;
  return { linkId: token.slice(3, 3 + ID_LEN), signature: token.slice(3 + ID_LEN, 3 + ID_LEN + SIG_LEN) };
}
export type SupplierLinkVerdict = { ok: true; linkId: string } | { ok: false; code: "LINK_INVALID" | "LINK_EXPIRED"; reason: "MALFORMED" | "BAD_SIGNATURE" | "EXPIRED" };
/** Signature (any of `secrets`, current first) then expiry. Single use, revocation and reissue are the product's link row. */
export function verifySupplierLink(i: SupplierLinkClaims & { token: string; secrets: string[]; now?: Date }): SupplierLinkVerdict {
  const p = parseSupplierLink(i.token);
  if (!p || p.linkId !== i.linkId) return { ok: false, code: "LINK_INVALID", reason: "MALFORMED" };
  const want = Buffer.from(p.signature);
  const good = i.secrets.filter(Boolean).some((s) => { const got = Buffer.from(mac(s, canonical(i))); return got.length === want.length && timingSafeEqual(got, want); });
  if (!good) return { ok: false, code: "LINK_INVALID", reason: "BAD_SIGNATURE" };
  if ((i.now ?? new Date()).getTime() >= new Date(i.expiresAt).getTime()) return { ok: false, code: "LINK_EXPIRED", reason: "EXPIRED" };
  return { ok: true, linkId: p.linkId };
}
/** Expiry for a TTL in days, clamped to SUPPLIER_LINK_TTL_DAYS. */
export function supplierLinkExpiry(from: Date, ttlDays?: number): Date {
  const d = Math.min(SUPPLIER_LINK_TTL_DAYS.max, Math.max(SUPPLIER_LINK_TTL_DAYS.min, Math.floor(ttlDays ?? SUPPLIER_LINK_TTL_DAYS.default)));
  return new Date(from.getTime() + d * 86_400_000);
}

const DATE = { type: "string", format: "date" } as const;
const TEXT = (max: number) => ({ type: "string", minLength: 1, maxLength: max }) as const;
const MONEY = { type: "string", pattern: "^-?\\d{1,12}(\\.\\d{1,2})?$" } as const;
const LINE_ID = { type: "string", minLength: 1, maxLength: 64 } as const;
const PROPOSED_LINES = { type: "array", minItems: 1, maxItems: 500, items: { type: "object", additionalProperties: false, required: ["lineId", "quantity"], properties: { lineId: LINE_ID, quantity: { type: "integer", minimum: 0, maximum: 1_000_000 } } } } as const;

/** What the supplier's page shows: business data only (additionalProperties false everywhere, so nothing else can leak). */
export const SUPPLIER_ORDER_VIEW_SCHEMA = {
  $id: "https://contracts.kiorex.com/supplier-link/SupplierOrderView.json",
  type: "object", additionalProperties: false,
  required: ["reference", "buyer", "linkStatus", "expiresAt", "lines"],
  properties: {
    reference: TEXT(40),
    documentKind: { enum: ["PURCHASE_ORDER", "REQUEST_FOR_QUOTATION", "WORK_ORDER"] },
    buyer: { type: "object", additionalProperties: false, required: ["name"], properties: { name: TEXT(120), phone: TEXT(32), email: TEXT(254) } },
    linkStatus: { enum: ["ACTIVE", "RESPONDED"] },
    expiresAt: { type: "string", format: "date-time" },
    issuedAt: { type: "string", format: "date-time" },
    requestedDeliveryDate: { anyOf: [DATE, { type: "null" }] },
    deliveryAddress: { type: "object", additionalProperties: false, required: ["name"], properties: { name: TEXT(120), line1: TEXT(200), city: TEXT(80), phone: TEXT(32) } },
    currency: { type: "string", pattern: "^[A-Z]{3}$" },
    total: MONEY,
    notes: TEXT(500),
    lines: { type: "array", maxItems: 500, items: { type: "object", additionalProperties: false, required: ["lineId", "description", "quantity"], properties: {
      lineId: LINE_ID, description: TEXT(200), quantity: { type: "integer", minimum: 0, maximum: 1_000_000 }, unit: TEXT(32), unitPrice: MONEY } } },
    response: { $ref: "#/$defs/responseView" },
  },
  $defs: {
    responseView: { type: "object", additionalProperties: false, required: ["action", "at"], properties: {
      action: { enum: [...SUPPLIER_RESPONSE_ACTIONS] }, at: { type: "string", format: "date-time" }, reason: TEXT(500), proposedDeliveryDate: DATE, lines: PROPOSED_LINES,
      decision: { enum: ["PENDING", "APPROVED", "REJECTED"], description: "Buyer's decision on PROPOSE_CHANGES; ACCEPT and DECLINE need none." } } },
  },
} as const;

/** The supplier's one answer. DECLINE needs a reason; PROPOSE_CHANGES needs lines or a date; ACCEPT carries neither. */
export const SUPPLIER_ORDER_RESPONSE_SCHEMA = {
  $id: "https://contracts.kiorex.com/supplier-link/SupplierOrderResponse.json",
  type: "object", additionalProperties: false,
  required: ["idempotencyKey", "action"],
  properties: {
    idempotencyKey: { type: "string", pattern: "^[A-Za-z0-9._:-]{8,128}$" },
    action: { enum: [...SUPPLIER_RESPONSE_ACTIONS] },
    reason: TEXT(500),
    proposedDeliveryDate: DATE,
    lines: PROPOSED_LINES,
  },
  allOf: [
    { if: { properties: { action: { const: "DECLINE" } } }, then: { required: ["reason"], not: { anyOf: [{ required: ["lines"] }, { required: ["proposedDeliveryDate"] }] } } },
    { if: { properties: { action: { const: "ACCEPT" } } }, then: { not: { anyOf: [{ required: ["lines"] }, { required: ["proposedDeliveryDate"] }] } } },
    { if: { properties: { action: { const: "PROPOSE_CHANGES" } } }, then: { anyOf: [{ required: ["lines"] }, { required: ["proposedDeliveryDate"] }] } },
  ],
} as const;

export const SUPPLIER_ORDER_RESPONSE_RESULT_SCHEMA = {
  $id: "https://contracts.kiorex.com/supplier-link/SupplierOrderResponseResult.json",
  type: "object", additionalProperties: false, required: ["status", "response"],
  properties: { status: { enum: ["RECORDED", "DUPLICATE"] }, response: SUPPLIER_ORDER_VIEW_SCHEMA.$defs.responseView },
} as const;

const AjvCtor = ((Ajv2020 as unknown as { default?: typeof Ajv2020 }).default ?? Ajv2020) as typeof Ajv2020;
const addFormatsFn = ((addFormats as unknown as { default?: typeof addFormats }).default ?? addFormats) as typeof addFormats;
type V = ReturnType<InstanceType<typeof AjvCtor>["compile"]>;
let compiled: { view: V; resp: V; result: V } | undefined;
function validators() {
  if (compiled) return compiled;
  const ajv = new AjvCtor({ allErrors: true, strict: true, strictTypes: false, strictRequired: false, useDefaults: false });
  addFormatsFn(ajv);
  compiled = { view: ajv.compile(SUPPLIER_ORDER_VIEW_SCHEMA as object), resp: ajv.compile(SUPPLIER_ORDER_RESPONSE_SCHEMA as object), result: ajv.compile(SUPPLIER_ORDER_RESPONSE_RESULT_SCHEMA as object) };
  return compiled;
}
/** Paths and keywords only, never values. */
const fmt = (e: ErrorObject) => `${e.instancePath || "/"} ${e.keyword}`;
export interface SupplierLinkCheck { valid: boolean; errors: string[] }
const run = (v: V, body: unknown): SupplierLinkCheck => (v(body) ? { valid: true, errors: [] } : { valid: false, errors: (v.errors ?? []).map(fmt) });
export const validateSupplierOrderView = (body: unknown) => run(validators().view, body);
export const validateSupplierOrderResponse = (body: unknown) => run(validators().resp, body);
export const validateSupplierOrderResponseResult = (body: unknown) => run(validators().result, body);
