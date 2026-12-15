// Builds the supplier order link OpenAPI document from the schemas in src/supplier-link.ts (shared by the generator and the drift test).
const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === "$id" ? undefined : v)).replaceAll("#/$defs/responseView", "#/components/schemas/SupplierOrderResponseView"));
export function buildSupplierLinkOpenApi(S, version) {
  const view = strip(S.SUPPLIER_ORDER_VIEW_SCHEMA); const defs = view.$defs; delete view.$defs;
  const err = (codes, desc) => ({ description: desc, content: { "application/json": { schema: { $ref: "#/components/schemas/LinkError" }, examples: Object.fromEntries(codes.map((c) => [c, { value: { statusCode: S.SUPPLIER_LINK_ERROR_CODES[c], code: c } }])) } } });
  const token = { name: "token", in: "path", required: true, schema: { type: "string", pattern: S.SUPPLIER_LINK_TOKEN_PATTERN }, description: "Signed link token (sl1 + link id + HMAC). Never logged." };
  return {
    openapi: "3.1.0",
    info: { title: "Kiorly supplier order link", version: "1.0.0", description: `Introduced in contracts 1.43.0 (additive). A buyer product (Kiorly Pharmacy; reusable by Lab and Dental) sends its supplier, through the Kiorex hub as purpose SUPPLIER_ORDER (template variable \`link\`), a signed, expiring, single-use link to this read-only order page. No authentication besides the token; no patient data at all. Expiry default ${S.SUPPLIER_LINK_TTL_DAYS.default} days, configurable ${S.SUPPLIER_LINK_TTL_DAYS.min} to ${S.SUPPLIER_LINK_TTL_DAYS.max}. The supplier answers once (ACCEPT, DECLINE with a reason, or PROPOSE_CHANGES to quantities and date, which the buyer approves or rejects); the same idempotencyKey replays the first answer. The buyer can revoke or reissue the link (the old one then answers LINK_REVOKED). Every view, answer, revoke and reissue is audited by the buyer product. Behind the buyer's flag (pharmacy.supplier_order_link, OFF).` },
    servers: [{ url: "https://{productHost}/api/v1/public", variables: { productHost: { default: "pharmacy.kiorly.example" } } }],
    paths: {
      "/supplier-orders/{token}": { get: { operationId: "getSupplierOrder", summary: "Read-only order page data", parameters: [token],
        responses: { 200: { description: "The order (business data only)", content: { "application/json": { schema: { $ref: "#/components/schemas/SupplierOrderView" } } } }, 403: err(["FEATURE_DISABLED"], "Link feature off for this organisation"), 404: err(["LINK_INVALID"], "Malformed, unknown, forged or tampered"), 410: err(["LINK_EXPIRED", "LINK_REVOKED"], "Expired, revoked or replaced") } } },
      "/supplier-orders/{token}/responses": { post: { operationId: "respondToSupplierOrder", summary: "The supplier's one answer", parameters: [token],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/SupplierOrderResponse" } } } },
        responses: { 200: { description: "Recorded, or the replay of the same idempotencyKey", content: { "application/json": { schema: { $ref: "#/components/schemas/SupplierOrderResponseResult" } } } }, 403: err(["FEATURE_DISABLED"], "Link feature off"), 404: err(["LINK_INVALID"], "Malformed, unknown, forged or tampered"), 409: err(["LINK_USED"], "Another answer was already recorded"), 410: err(["LINK_EXPIRED", "LINK_REVOKED"], "Expired, revoked or replaced"), 422: err(["VALIDATION_FAILED"], "Body does not match the schema or names a line not on the order") } } },
    },
    components: { schemas: {
      SupplierOrderView: view,
      SupplierOrderResponseView: defs.responseView,
      SupplierOrderResponse: strip(S.SUPPLIER_ORDER_RESPONSE_SCHEMA),
      SupplierOrderResponseResult: strip(S.SUPPLIER_ORDER_RESPONSE_RESULT_SCHEMA),
      LinkError: { type: "object", required: ["statusCode", "code"], properties: { statusCode: { type: "integer" }, code: { enum: Object.keys(S.SUPPLIER_LINK_ERROR_CODES) }, message: { type: "string" } } },
    } },
  };
}
