// Source of truth for the single communication layer (ADR-101, contracts 1.28.0, additive):
//   openapi/kiorex-communications.v1.openapi.json  (ingress, status, cancel, opt-out, usage, purpose catalogue; product-side webhooks)
//   src/generated/communications.ts                 (purpose catalogue, codes, headers, request JSON Schema as typed constants)
// Run `npm run generate` after editing. The Communication* EVENTS live in scripts/event-defs.mjs like every other event.
// Rules: products send a template key plus variables, never a rendered body; events carry opaque ids only; nothing here renames an existing wire name.

export const COMMS_API_VERSION = "1.1.0"; // 1.1.0: WEB_PUSH channel and recipient.webPush (contracts 1.40.0)
export const COMMS_BASE_PATH = "/api/v1/comms/v1";

/** Delivery channels the hub can route to. INAPP is not a hub channel: the in-app inbox and staff dashboard stay in each product (local fallback). */
/** WEB_PUSH (1.40.0, additive): browser Web Push to a subscription the product registered (staff dashboard, patient web app). Behind kiorex.comms_web_push (launch-locked). */
export const COMMS_CHANNELS = ["WHATSAPP", "SMS", "EMAIL", "PUSH", "WEB_PUSH"];
/** Message classes. SAFETY is new (additive) next to the four failover classes the platform hub already knows. */
export const COMMS_CLASSES = ["TRANSACTIONAL", "REMINDER", "SECURITY", "SAFETY", "MARKETING"];
/** kiorex-account (Kiorex Passport, 1.44.0): sign-in codes and account security only. */
export const COMMS_PRODUCTS = ["kiorex", "kiorly-clinic", "kiorly-pharmacy", "kiorly-lab", "kiorly-radiology", "kiorly-dental", "kiorex-account"];
const ALL = COMMS_PRODUCTS.filter((p) => p !== "kiorex-account");
const WITH_PASSPORT = COMMS_PRODUCTS;
const KIORLY = COMMS_PRODUCTS.filter((p) => p !== "kiorex" && p !== "kiorex-account");

/**
 * Purpose catalogue. A purpose decides the class (consent basis, failover), the default fallback chain, quiet-hours behaviour, the default expiry and whether
 * the sending product MUST also keep a local fallback (safety). The hub's routing policy may narrow a chain per market or org (config), never widen it.
 *  consent: TRANSACTIONAL_BASIS (no opt-in needed, opt-out honoured where the law allows) | OPT_IN_REQUIRED | SECURITY_BASIS | SAFETY_BASIS
 */
export const COMMS_PURPOSES = [
  { code: "OTP", class: "SECURITY", chain: ["WHATSAPP", "SMS"], quietHours: "BYPASS", ttlSeconds: 300, audience: "ANY", consent: "SECURITY_BASIS", products: WITH_PASSPORT, safetyCritical: false, localFallbackRequired: false, note: "One-time code. Products should use Passport sign-in instead of their own OTP; the code is a template variable of type `code`, purged when the provider accepts the message, never logged. Send it ONLY by signed request through the durable outbox (commsClient), never as CommunicationRequested: an event would carry the code (1.44.0; the hub refuses OTP on the event path)." },
  { code: "ACCOUNT_SECURITY", class: "SECURITY", chain: ["EMAIL", "SMS"], quietHours: "BYPASS", ttlSeconds: 3600, audience: "ANY", consent: "SECURITY_BASIS", products: WITH_PASSPORT, safetyCritical: false, localFallbackRequired: false, note: "Password reset, new device, e-mail verification." },
  { code: "APPOINTMENT_CONFIRMATION", class: "TRANSACTIONAL", chain: ["WHATSAPP", "SMS", "EMAIL"], quietHours: "BYPASS", ttlSeconds: 86400, audience: "PATIENT", consent: "TRANSACTIONAL_BASIS", products: ["kiorex", "kiorly-clinic", "kiorly-lab", "kiorly-radiology", "kiorly-dental"], safetyCritical: false, localFallbackRequired: false, note: "Sent right after the patient or front desk booked, so quiet hours do not defer it." },
  { code: "APPOINTMENT_REMINDER", class: "REMINDER", chain: ["WHATSAPP", "SMS"], quietHours: "RESPECT", ttlSeconds: 86400, audience: "PATIENT", consent: "TRANSACTIONAL_BASIS", products: ["kiorex", "kiorly-clinic", "kiorly-lab", "kiorly-radiology", "kiorly-dental"], safetyCritical: false, localFallbackRequired: false, note: "Set expiresAt to the appointment start; a reminder after the start is never sent." },
  { code: "APPOINTMENT_CHANGE", class: "TRANSACTIONAL", chain: ["WHATSAPP", "SMS", "EMAIL"], quietHours: "RESPECT", ttlSeconds: 86400, audience: "PATIENT", consent: "TRANSACTIONAL_BASIS", products: ["kiorex", "kiorly-clinic", "kiorly-lab", "kiorly-radiology", "kiorly-dental"], safetyCritical: false, localFallbackRequired: false, note: "Cancelled or rescheduled by either side; reschedule links are opaque tokens." },
  { code: "WAITLIST_OFFER", class: "TRANSACTIONAL", chain: ["WHATSAPP", "SMS"], quietHours: "RESPECT", ttlSeconds: 3600, audience: "PATIENT", consent: "TRANSACTIONAL_BASIS", products: ["kiorex", "kiorly-clinic", "kiorly-dental", "kiorly-radiology"], safetyCritical: false, localFallbackRequired: false, note: "Expires with the offer." },
  { code: "RESULT_READY", class: "TRANSACTIONAL", chain: ["PUSH", "WEB_PUSH", "WHATSAPP", "SMS", "EMAIL"], quietHours: "RESPECT", ttlSeconds: 172800, audience: "PATIENT", consent: "TRANSACTIONAL_BASIS", products: ["kiorex", "kiorly-clinic", "kiorly-lab", "kiorly-radiology", "kiorly-dental"], safetyCritical: false, localFallbackRequired: false, note: "Says a result or report is ready and links to the app; never carries values, findings or the test name." },
  { code: "ORDER_UPDATE", class: "TRANSACTIONAL", chain: ["PUSH", "WEB_PUSH", "WHATSAPP", "SMS"], quietHours: "RESPECT", ttlSeconds: 86400, audience: "PATIENT", consent: "TRANSACTIONAL_BASIS", products: ["kiorex", "kiorly-pharmacy", "kiorly-lab"], safetyCritical: false, localFallbackRequired: false, note: "Pharmacy order ready or out for delivery, home collection on the way. No drug or test names." },
  { code: "PRESCRIPTION_UPDATE", class: "TRANSACTIONAL", chain: ["PUSH", "WEB_PUSH", "WHATSAPP", "SMS"], quietHours: "RESPECT", ttlSeconds: 86400, audience: "PATIENT", consent: "TRANSACTIONAL_BASIS", products: ["kiorex", "kiorly-clinic", "kiorly-pharmacy", "kiorly-dental"], safetyCritical: false, localFallbackRequired: false, note: "eRx issued, sent to the chosen pharmacy, cancelled. No drug names." },
  { code: "SAFETY_ALERT", class: "SAFETY", chain: ["PUSH", "WEB_PUSH", "SMS", "WHATSAPP"], quietHours: "BYPASS", ttlSeconds: 900, audience: "STAFF", consent: "SAFETY_BASIS", products: KIORLY, safetyCritical: true, localFallbackRequired: true, note: "Critical lab value, critical radiology finding, unsafe home visit. The product writes its in-app/staff-dashboard alert FIRST and runs its own escalation ladder; the hub is an additional delivery path and never the only one." },
  { code: "STAFF_ALERT", class: "TRANSACTIONAL", chain: ["PUSH", "WEB_PUSH", "EMAIL"], quietHours: "RESPECT", ttlSeconds: 86400, audience: "STAFF", consent: "TRANSACTIONAL_BASIS", products: ALL, safetyCritical: false, localFallbackRequired: false, note: "Operational staff notices: stock expiry, new order, shift summary, subscription notice." },
  { code: "RECEIPT", class: "TRANSACTIONAL", chain: ["EMAIL", "WHATSAPP"], quietHours: "BYPASS", ttlSeconds: 604800, audience: "ANY", consent: "TRANSACTIONAL_BASIS", products: ALL, safetyCritical: false, localFallbackRequired: false, note: "Payment receipt or invoice link (signed, expiring link; never an attachment with clinical content)." },
  { code: "PAYMENT_REMINDER", class: "REMINDER", chain: ["WHATSAPP", "SMS", "EMAIL"], quietHours: "RESPECT", ttlSeconds: 259200, audience: "PATIENT", consent: "TRANSACTIONAL_BASIS", products: ALL, safetyCritical: false, localFallbackRequired: false, note: "Instalment or unpaid invoice reminder." },
  { code: "REPORT_DELIVERY", class: "TRANSACTIONAL", chain: ["EMAIL"], quietHours: "RESPECT", ttlSeconds: 604800, audience: "STAFF", consent: "TRANSACTIONAL_BASIS", products: ALL, safetyCritical: false, localFallbackRequired: false, note: "Scheduled reports and digests to owners and staff (aggregates only, signed links)." },
  { code: "FI_BRIEFING_DAILY", class: "TRANSACTIONAL", chain: ["EMAIL", "WHATSAPP"], quietHours: "RESPECT", ttlSeconds: 86400, audience: "STAFF", consent: "TRANSACTIONAL_BASIS", products: KIORLY, safetyCritical: false, localFallbackRequired: false, note: "Daily business briefing to the owner or a manager (a notice and a signed link; no figures or patient data in the message). 1.83.0, additive." },
  { code: "FI_BRIEFING_WEEKLY", class: "TRANSACTIONAL", chain: ["EMAIL", "WHATSAPP"], quietHours: "RESPECT", ttlSeconds: 259200, audience: "STAFF", consent: "TRANSACTIONAL_BASIS", products: KIORLY, safetyCritical: false, localFallbackRequired: false, note: "Weekly business briefing to the owner or a manager (a notice and a signed link; no figures or patient data in the message). 1.83.0, additive." },
  { code: "RECALL_REMINDER", class: "REMINDER", chain: ["WHATSAPP", "SMS"], quietHours: "RESPECT", ttlSeconds: 604800, audience: "PATIENT", consent: "OPT_IN_REQUIRED", products: ["kiorly-clinic", "kiorly-pharmacy", "kiorly-dental", "kiorly-radiology"], safetyCritical: false, localFallbackRequired: false, note: "Dental recall, refill reminder, care-plan follow-up. Opt-in only." },
  { code: "FAMILY_UPDATE", class: "TRANSACTIONAL", chain: ["WHATSAPP", "SMS", "EMAIL"], quietHours: "RESPECT", ttlSeconds: 86400, audience: "ANY", consent: "OPT_IN_REQUIRED", products: ["kiorex", "kiorly-clinic"], safetyCritical: false, localFallbackRequired: false, note: "Home-care and nurse visit updates to a family member the patient authorised." },
  { code: "CONVERSATIONAL_REPLY", class: "TRANSACTIONAL", chain: ["WHATSAPP"], quietHours: "BYPASS", ttlSeconds: 600, audience: "PATIENT", consent: "TRANSACTIONAL_BASIS", products: ["kiorex", "kiorly-clinic"], safetyCritical: false, localFallbackRequired: false, note: "Reply inside an open WhatsApp session (assistant, booking flow). Free-form only while the 24 h window is open, else the template." },
  { code: "SUPPLIER_ORDER", class: "TRANSACTIONAL", chain: ["EMAIL", "WHATSAPP"], quietHours: "RESPECT", ttlSeconds: 604800, audience: "SUPPLIER", consent: "TRANSACTIONAL_BASIS", products: ["kiorly-pharmacy", "kiorly-lab", "kiorly-dental"], safetyCritical: false, localFallbackRequired: false, note: "Business messages to a supplier or dental lab: purchase order, request for quotation, work order. Business contact only; never patient data (1.32.0, additive)." },
  { code: "REVIEW_INVITATION", class: "MARKETING", chain: ["WHATSAPP"], quietHours: "RESPECT", ttlSeconds: 604800, audience: "PATIENT", consent: "OPT_IN_REQUIRED", products: ["kiorex", "kiorly-clinic", "kiorly-dental", "kiorly-radiology", "kiorly-pharmacy"], safetyCritical: false, localFallbackRequired: false, note: "Marketing class: one channel, no failover, opt-in per channel." },
  { code: "MARKETING", class: "MARKETING", chain: ["WHATSAPP"], quietHours: "RESPECT", ttlSeconds: 604800, audience: "PATIENT", consent: "OPT_IN_REQUIRED", products: ["kiorex", "kiorly-clinic", "kiorly-pharmacy", "kiorly-lab", "kiorly-dental"], safetyCritical: false, localFallbackRequired: false, note: "Campaigns. One channel (the request's `channels[0]` or the chain head), never fails over, opt-in per channel, List-Unsubscribe on e-mail." },
];

/** HTTP error codes of the ingress (`Error.code`). Closed list: a new code is a minor version. */
export const COMMS_ERROR_CODES = {
  VALIDATION_FAILED: { http: 400, retryable: false, text: "Body does not match the schema; `details` lists paths only, never values." },
  IDEMPOTENCY_KEY_MISMATCH: { http: 400, retryable: false, text: "The Idempotency-Key header differs from body.idempotencyKey." },
  PRODUCT_KEY_REQUIRED: { http: 401, retryable: false, text: "X-Kiorex-Product-Key missing." },
  UNKNOWN_PRODUCT_KEY: { http: 401, retryable: false, text: "Product key not registered." },
  HMAC_MISSING_HEADERS: { http: 401, retryable: false, text: "Timestamp, nonce or signature header missing." },
  HMAC_STALE_TIMESTAMP: { http: 401, retryable: true, text: "Timestamp outside the 5 minute window; resign with a fresh timestamp." },
  HMAC_BAD_SIGNATURE: { http: 401, retryable: false, text: "Signature does not match." },
  NONCE_REUSED: { http: 401, retryable: true, text: "Nonce seen inside the replay window; resign with a fresh nonce." },
  SOURCE_NOT_ALLOWED: { http: 403, retryable: false, text: "Caller IP not in the product key's allow-list." },
  ORG_NOT_ALLOWED: { http: 403, retryable: false, text: "The product key may not send for this organisation." },
  PURPOSE_NOT_ALLOWED: { http: 403, retryable: false, text: "The purpose is not allowed for this product (catalogue `products`)." },
  CHANNEL_NOT_ALLOWED: { http: 403, retryable: false, text: "A requested channel is outside the purpose chain." },
  COMMS_DISABLED: { http: 403, retryable: false, text: "kiorex.comms_ingress is off for this market or organisation; keep the row in the outbox." },
  COMMUNICATION_NOT_FOUND: { http: 404, retryable: false, text: "Unknown communicationId (or another product's)." },
  TEMPLATE_UNKNOWN: { http: 404, retryable: false, text: "No such template key (or version) in the hub registry." },
  IDEMPOTENCY_KEY_REUSED: { http: 409, retryable: false, text: "Same idempotency key with a different body." },
  NOT_CANCELLABLE: { http: 409, retryable: false, text: "Already handed to a provider or final." },
  PAYLOAD_TOO_LARGE: { http: 413, retryable: false, text: "Body over 32 KiB." },
  TEMPLATE_VARIABLE_MISSING: { http: 422, retryable: false, text: "A variable the template requires is absent." },
  TEMPLATE_VARIABLE_NOT_ALLOWED: { http: 422, retryable: false, text: "A variable the template does not declare (templates declare every variable they accept)." },
  PHI_NOT_ALLOWED: { http: 422, retryable: false, text: "A variable failed the PHI guard (clinical content, identifiers or free text where a typed value is expected)." },
  CONSENT_REQUIRED: { http: 422, retryable: false, text: "The purpose needs OPTED_IN consent and the request asserts another basis." },
  RECIPIENT_UNREACHABLE: { http: 422, retryable: false, text: "No address for any channel the purpose allows." },
  EXPIRED: { http: 422, retryable: false, text: "expiresAt is in the past (or before notBefore)." },
  RATE_LIMITED: { http: 429, retryable: true, text: "Per product or per organisation budget exceeded; honour Retry-After." },
  HUB_UNAVAILABLE: { http: 503, retryable: true, text: "Hub degraded; keep the row in the outbox and retry with jitter." },
};

/** Why a communication ended without delivery (CommunicationFailed.failureCode and the status read). Closed list. */
export const COMMS_FAILURE_CODES = [
  "RECIPIENT_OPTED_OUT", "NO_CONSENT", "NO_ROUTE", "ADDRESS_INVALID", "ADDRESS_SUPPRESSED", "TEMPLATE_NOT_APPROVED", "WHATSAPP_WINDOW_CLOSED",
  "ALL_CHANNELS_FAILED", "PROVIDER_REJECTED", "EXPIRED", "CANCELLED", "REAL_MODE_NOT_APPROVED", "TEST_MODE_RECIPIENT_BLOCKED", "RATE_LIMITED_EXHAUSTED", "SAMPLE_RECIPIENT",
];
/** Accept outcomes of POST /requests (202 body `status`). */
export const COMMS_ACCEPT_STATUSES = ["ACCEPTED", "SCHEDULED", "SUPPRESSED", "DUPLICATE"];
/** Lifecycle of one communication as the status read returns it. Forward-only; FAILED, SUPPRESSED, CANCELLED and EXPIRED are final. */
export const COMMS_STATES = ["ACCEPTED", "SCHEDULED", "IN_PROGRESS", "SENT", "DELIVERED", "READ", "FAILED", "SUPPRESSED", "CANCELLED", "EXPIRED"];
export const COMMS_CONSENT_BASES = ["TRANSACTIONAL", "OPTED_IN", "SECURITY", "SAFETY", "LEGAL_OBLIGATION"];
export const COMMS_RECIPIENT_KINDS = ["PATIENT", "GUARDIAN", "FAMILY_MEMBER", "STAFF", "EXTERNAL_CLINICIAN", "PROSPECT", "SUPPLIER"];
export const COMMS_DEEP_LINK_KINDS = ["NONE", "APPOINTMENT", "RESULT", "REPORT", "ORDER", "PRESCRIPTION", "INVOICE", "ALERT", "CONVERSATION", "ACCOUNT", "SURVEY"]; // SURVEY (1.61.0): ref = opaque signed survey token; the hub puts it in the review invitation link
export const COMMS_OPT_OUT_SOURCES = ["STOP_KEYWORD", "UNSUBSCRIBE_LINK", "BOUNCE", "COMPLAINT", "PRODUCT", "OPS"];
export const COMMS_OPT_OUT_SCOPES = ["MARKETING", "ALL_NON_ESSENTIAL"];
export const COMMS_HEADERS = {
  productKey: "X-Kiorex-Product-Key",
  timestamp: "X-Kiorly-Timestamp",
  nonce: "X-Kiorly-Nonce",
  signature: "X-Kiorly-Signature",
  idempotencyKey: "Idempotency-Key",
  contractVersion: "X-Kiorex-Contract-Version",
  correlationId: "X-Correlation-Id",
};
/**
 * Template catalogue (1.33.0, additive). ONE template per purpose per product; the hub picks the channel rendition (WhatsApp template, SMS, e-mail, push), so a key never
 * carries a channel suffix. Key = `<prefix>.<template>` (templateKeyFor). Mirrors the hub's built-in registry (kiorex-platform comms-templates.ts) exactly; the hub's
 * maker-checker table may add versions and wording, never other variable names. Internal ids (appointment, order, report) go in `deepLink.ref`, never in variables.
 * MARKETING and CONVERSATIONAL_REPLY templates are registered per campaign or flow by ops (COMMS_OPS_REGISTERED_PURPOSES), so they are not listed here.
 */
export const COMMS_TEMPLATE_PREFIX = { kiorex: "kiorex", "kiorly-clinic": "clinic", "kiorly-pharmacy": "pharmacy", "kiorly-lab": "lab", "kiorly-radiology": "radiology", "kiorly-dental": "dental", "kiorex-account": "account" };
export const COMMS_VARIABLE_TYPES = {
  date: { pattern: "^.{1,40}$", note: "Display date as the product formats it for the recipient's locale (e.g. 4 March 2027)." },
  time: { pattern: "^.{1,20}$", note: "Display time (e.g. 10:30)." },
  datetime: { pattern: "^.{1,60}$", note: "Display date and time." },
  money: { pattern: "^.{1,40}$", note: "Formatted amount with currency (e.g. EGP 250.00)." },
  orgName: { pattern: "^.{1,120}$", note: "Public name of the organisation or branch." },
  professionalName: { pattern: "^.{1,120}$", note: "Display name of the clinician (professional identity, never the patient)." },
  code: { pattern: "^[0-9A-Za-z]{4,10}$", note: "One-time code; purged at provider acceptance, never logged." },
  count: { pattern: "^[0-9]{1,6}$", note: "Whole number." },
  linkToken: { pattern: "^[A-Za-z0-9_-]{8,512}$", note: "Opaque signed link token (up to 512 characters since 1.68.0; self-contained survey tokens with Arabic names)." },
  reference: { pattern: "^[A-Za-z0-9-]{1,40}$", note: "Business document reference such as a purchase order number (supplier messages only)." },
};
export const COMMS_OPS_REGISTERED_PURPOSES = ["MARKETING", "CONVERSATIONAL_REPLY"];
const ORG = { org: "orgName" }; const APPT = { org: "orgName", clinician: "professionalName", date: "date", time: "time" };
export const COMMS_TEMPLATE_CATALOGUE = [
  { purpose: "OTP", template: "otp", variables: { code: "code" }, required: ["code"] },
  { purpose: "ACCOUNT_SECURITY", template: "account_security", variables: { at: "datetime" }, required: [] },
  { purpose: "APPOINTMENT_CONFIRMATION", template: "appointment_confirmation", variables: APPT, required: ["org", "date", "time"] },
  { purpose: "APPOINTMENT_REMINDER", template: "appointment_reminder", variables: APPT, required: ["org", "date", "time"] },
  { purpose: "APPOINTMENT_CHANGE", template: "appointment_change", variables: { org: "orgName", date: "date", time: "time" }, required: ["org"] },
  { purpose: "WAITLIST_OFFER", template: "waitlist_offer", variables: { org: "orgName", date: "date", time: "time" }, required: ["org", "date", "time"] },
  { purpose: "RESULT_READY", template: "result_ready", variables: ORG, required: ["org"] },
  { purpose: "ORDER_UPDATE", template: "order_update", variables: ORG, required: ["org"] },
  { purpose: "PRESCRIPTION_UPDATE", template: "prescription_update", variables: ORG, required: ["org"] },
  { purpose: "SAFETY_ALERT", template: "safety_alert", variables: { org: "orgName", count: "count" }, required: ["org"] },
  { purpose: "STAFF_ALERT", template: "staff_alert", variables: { org: "orgName", count: "count" }, required: ["org"] },
  { purpose: "RECEIPT", template: "receipt", variables: { org: "orgName", money: "money", date: "date" }, required: ["org", "money"] },
  { purpose: "PAYMENT_REMINDER", template: "payment_reminder", variables: { org: "orgName", money: "money", date: "date" }, required: ["org"] },
  { purpose: "REPORT_DELIVERY", template: "report_delivery", variables: { org: "orgName", date: "date" }, required: ["org"] },
  { purpose: "FI_BRIEFING_DAILY", template: "fi_briefing_daily", variables: { org: "orgName", date: "date", link: "linkToken" }, required: ["org"] },
  { purpose: "FI_BRIEFING_WEEKLY", template: "fi_briefing_weekly", variables: { org: "orgName", date: "date", link: "linkToken" }, required: ["org"] },
  { purpose: "RECALL_REMINDER", template: "recall_reminder", variables: ORG, required: ["org"] },
  { purpose: "FAMILY_UPDATE", template: "family_update", variables: { org: "orgName", date: "date", time: "time" }, required: ["org"] },
  { purpose: "REVIEW_INVITATION", template: "review_invitation", variables: { org: "orgName", link: "linkToken" }, required: ["org"] }, // 1.61.0: optional survey link (signed token, or deepLink SURVEY); without it the wording is unchanged
  { purpose: "SUPPLIER_ORDER", template: "supplier_order", variables: { org: "orgName", reference: "reference", link: "linkToken", date: "date" }, required: ["org", "reference"] }, // 1.43.0: optional signed order link (supplier-link.ts) and requested delivery date
];

export const COMMS_LIMITS = { maxBodyBytes: 32768, maxVariables: 20, maxVariableLength: 200, maxPushDevices: 10, maxWebPushSubscriptions: 10, replayWindowMs: 300000, idempotencyRetentionDays: 30, minDedupeWindowSeconds: 60, maxDedupeWindowSeconds: 604800 };

// ------------------------------------------------------------------------------------------------ schemas
const ID = { type: "string", minLength: 1, maxLength: 128 };
const TS = { type: "string", format: "date-time" };
const CHANNEL = { enum: COMMS_CHANNELS };
const IDEM = { type: "string", minLength: 8, maxLength: 128, pattern: "^[A-Za-z0-9._:-]+$", description: "Product-chosen key, unique per (product key, orgId). Derive it from the source fact, e.g. `appt_123:reminder:24h`. Same key and same body = same communication (DUPLICATE); same key and another body = 409." };
const VAR_KEY = "^[a-zA-Z][a-zA-Z0-9_]{0,39}$";

export const SCHEMAS = {
  CommunicationRequest: {
    type: "object", additionalProperties: false,
    description: "One logical message to one recipient. The hub chooses channel and provider, renders the template, enforces consent, opt-out, quiet hours, dedupe and rate limits, and reports status by signed callback.",
    required: ["idempotencyKey", "orgId", "purpose", "templateKey", "recipient", "consent"],
    properties: {
      idempotencyKey: IDEM,
      orgId: { ...ID, description: "The sending product's organisation id (tenant). The product key must be bound to it." },
      branchId: { ...ID, description: "Branch or site, for sender identity and cost attribution." },
      market: { type: "string", pattern: "^[A-Z]{2}$", description: "ISO 3166-1 alpha-2; default is the organisation's market." },
      purpose: { enum: COMMS_PURPOSES.map((p) => p.code) },
      templateKey: { type: "string", pattern: "^[a-z][a-z0-9_]*(\\.[a-z0-9_]+){1,4}$", maxLength: 120, description: "Hub template registry key, e.g. `clinic.appointment_reminder`. Templates are EN/AR, per channel, versioned, and declare every variable they accept." },
      templateVersion: { type: "integer", minimum: 1, description: "Pin a version; default is the active version." },
      locale: { enum: ["ar", "en", "fr", "es"], description: "Default: the recipient preference held by the hub, else the market default (ar for EG)." },
      recipient: { $ref: "#/components/schemas/Recipient" },
      variables: { type: "object", maxProperties: COMMS_LIMITS.maxVariables, propertyNames: { pattern: VAR_KEY }, additionalProperties: { anyOf: [{ type: "string", maxLength: COMMS_LIMITS.maxVariableLength }, { type: "number" }] }, description: "Typed template values (dates, times, organisation and professional names, amounts, opaque link tokens, the OTP code). Never clinical content: no results, findings, diagnoses or drug names." },
      consent: { $ref: "#/components/schemas/ConsentAssertion" },
      channels: { type: "array", items: CHANNEL, minItems: 1, maxItems: 4, uniqueItems: true, description: "Restrict and order the chain (must be a subset of the purpose chain). MARKETING uses only channels[0]." },
      notBefore: { ...TS, description: "Do not send before this instant (scheduled reminders)." },
      expiresAt: { ...TS, description: "Never send after this instant (OTP expiry, appointment start). Default: now + purpose ttlSeconds." },
      dedupe: { type: "object", additionalProperties: false, required: ["key"], properties: { key: { type: "string", minLength: 1, maxLength: 128 }, windowSeconds: { type: "integer", minimum: COMMS_LIMITS.minDedupeWindowSeconds, maximum: COMMS_LIMITS.maxDedupeWindowSeconds, default: 86400 } }, description: "Same (org, recipient, purpose, key) inside the window is SUPPRESSED even with another idempotency key." },
      deepLink: { type: "object", additionalProperties: false, required: ["kind"], properties: { kind: { enum: COMMS_DEEP_LINK_KINDS }, ref: { type: "string", maxLength: 128, description: "Opaque id; the app resolves it after sign-in." } } },
      correlationId: { type: "string", maxLength: 128 },
      causationId: { type: "string", maxLength: 128 },
      dryRun: { type: "boolean", default: false, description: "Shadow mode: validate, route and render, record the decision, send nothing. The response carries the decision." },
    },
  },
  Recipient: {
    type: "object", additionalProperties: false, required: ["ref", "kind"],
    description: "Contact data travels only in this signed request (TLS), is stored encrypted, is purged after the retention window, and never appears in events or logs (masked only).",
    properties: {
      ref: { ...ID, description: "Opaque product-side id of the person (patient, staff user). Echoed in status events." },
      kind: { enum: COMMS_RECIPIENT_KINDS },
      subjectRef: { ...ID, description: "Kiorex Passport subject when linked; lets the hub use Passport-held contact points and preferences." },
      phone: { type: "string", pattern: "^\\+[1-9][0-9]{6,14}$", description: "E.164." },
      email: { type: "string", format: "email", maxLength: 254 },
      push: { type: "array", maxItems: COMMS_LIMITS.maxPushDevices, items: { type: "object", additionalProperties: false, required: ["deviceRef", "token", "platform"], properties: { deviceRef: ID, token: { type: "string", minLength: 8, maxLength: 4096 }, platform: { enum: ["ios", "android", "expo", "web"] }, app: { type: "string", maxLength: 64, description: "Bundle id, e.g. com.kiorly.app." } } } },
      webPush: { type: "array", maxItems: COMMS_LIMITS.maxWebPushSubscriptions, description: "Browser Web Push subscriptions (1.40.0). Sent only in this signed request; stored encrypted and purged like other contact points; events and logs carry only subscriptionRef.", items: { type: "object", additionalProperties: false, required: ["subscriptionRef", "endpoint", "keys"], properties: { subscriptionRef: { ...ID, description: "Opaque product-side id of the subscription row; the only thing that ever appears in events (deadSubscriptionRefs)." }, endpoint: { type: "string", format: "uri", pattern: "^https://", maxLength: 2048 }, keys: { type: "object", additionalProperties: false, required: ["p256dh", "auth"], properties: { p256dh: { type: "string", pattern: "^[A-Za-z0-9_-]{40,120}={0,2}$" }, auth: { type: "string", pattern: "^[A-Za-z0-9_-]{12,40}={0,2}$" } } } } } },
      contactRef: { ...ID, description: "Instead of addresses: the hub fetches contact points from the product's signed recipient lookup (async path)." },
      firstName: { type: "string", maxLength: 60, description: "Optional greeting name, rendered as {recipient.firstName}; not stored after rendering." },
      preferredChannels: { type: "array", items: CHANNEL, uniqueItems: true, description: "The recipient's own ordered preference as the product holds it." },
      quietHours: { type: "object", additionalProperties: false, properties: { start: { type: "string", pattern: "^[0-2][0-9]:[0-5][0-9]$" }, end: { type: "string", pattern: "^[0-2][0-9]:[0-5][0-9]$" }, timezone: { type: "string", maxLength: 64 } } },
    },
  },
  ConsentAssertion: {
    type: "object", additionalProperties: false, required: ["basis"],
    description: "What the product (consent owner, E19) asserts. The hub also applies its own suppression list (STOP, unsubscribe, bounces) and wins on a conflict.",
    properties: { basis: { enum: COMMS_CONSENT_BASES }, consentRef: { type: "string", maxLength: 128 }, capturedAt: TS },
  },
  AcceptedResponse: {
    type: "object", required: ["communicationId", "idempotencyKey", "status"],
    properties: {
      communicationId: ID, idempotencyKey: IDEM, status: { enum: COMMS_ACCEPT_STATUSES },
      plannedChannels: { type: "array", items: CHANNEL }, scheduledFor: TS,
      suppressedReason: { enum: COMMS_FAILURE_CODES.concat(["DEDUPED"]) },
      dryRun: { type: "boolean" }, contractVersion: { type: "string" },
    },
  },
  CommunicationStatus: {
    type: "object", required: ["communicationId", "idempotencyKey", "orgId", "purpose", "state", "updatedAt"],
    properties: {
      communicationId: ID, idempotencyKey: IDEM, orgId: ID, purpose: { enum: COMMS_PURPOSES.map((p) => p.code) }, state: { enum: COMMS_STATES },
      failureCode: { enum: COMMS_FAILURE_CODES },
      attempts: { type: "array", items: { type: "object", required: ["channel", "status", "at"], properties: { channel: CHANNEL, provider: { type: "string", maxLength: 32 }, status: { enum: ["QUEUED", "SENT", "DELIVERED", "READ", "FAILED", "SKIPPED"] }, at: TS, failureCode: { enum: COMMS_FAILURE_CODES } } } },
      updatedAt: TS,
    },
  },
  OptOutRequest: {
    type: "object", additionalProperties: false, required: ["orgId", "recipient", "channel", "scope", "source"],
    description: "The product recorded an opt-out (E19 owner) and tells the hub so it suppresses too. The hub emits CommunicationOptOutRecorded for opt-outs it captures itself (STOP, unsubscribe link, bounce).",
    properties: {
      orgId: ID, market: { type: "string", pattern: "^[A-Z]{2}$" },
      recipient: { type: "object", additionalProperties: false, required: ["ref"], properties: { ref: ID, phone: { type: "string", pattern: "^\\+[1-9][0-9]{6,14}$" }, email: { type: "string", format: "email" } } },
      channel: { enum: [...COMMS_CHANNELS, "ALL"] }, scope: { enum: COMMS_OPT_OUT_SCOPES }, source: { enum: COMMS_OPT_OUT_SOURCES }, lifted: { type: "boolean", default: false, description: "true re-subscribes (only with a fresh opt-in captured by the product)." },
    },
  },
  UsageReport: {
    type: "object", required: ["orgId", "from", "to", "lines"],
    properties: { orgId: ID, from: TS, to: TS, lines: { type: "array", items: { type: "object", required: ["channel", "purpose", "messages", "units"], properties: { channel: CHANNEL, purpose: { type: "string" }, provider: { type: "string" }, messages: { type: "integer", minimum: 0 }, units: { type: "integer", minimum: 0, description: "Billable units: SMS segments, WhatsApp conversations, e-mails, pushes." }, costMinor: { type: "integer", minimum: 0, description: "Provider cost in minor units when the provider reports it; absent = unknown (never invented)." }, currency: { type: "string", pattern: "^[A-Z]{3}$" } } } } },
  },
  RecipientLookup: {
    type: "object", additionalProperties: false, required: ["ref"],
    description: "What a product returns to the hub's signed recipient lookup (async path). Contact points only; 404 when the person is gone or the consent was withdrawn.",
    properties: { ref: ID, phone: { type: "string" }, email: { type: "string" }, push: { $ref: "#/components/schemas/Recipient/properties/push" }, webPush: { $ref: "#/components/schemas/Recipient/properties/webPush" }, firstName: { type: "string", maxLength: 60 }, locale: { enum: ["ar", "en", "fr", "es"] }, preferredChannels: { type: "array", items: CHANNEL } },
  },
  InboundReply: {
    type: "object", required: ["communicationId", "orgId", "channel", "receivedAt"],
    description: "A reply to a hub-sent message, forwarded ONLY to the product that sent it, by signed REST (contains contact data and free text; never an event).",
    properties: { communicationId: ID, orgId: ID, recipientRef: ID, channel: CHANNEL, buttonPayload: { type: "string", maxLength: 256 }, text: { type: "string", maxLength: 4096 }, from: { type: "string", description: "E.164 of the sender." }, receivedAt: TS },
  },
  StatusEventEnvelope: {
    type: "object", required: ["eventId", "type", "aggregateType", "aggregateId", "occurredAt", "data"],
    description: "Standard event envelope (events/envelope.schema.json); `data` validates against events/<type>.schema.json (validateEvent in @kiorly/contracts).",
    properties: { eventId: { type: "string" }, type: { enum: ["CommunicationDelivered", "CommunicationRead", "CommunicationFailed", "CommunicationOptOutRecorded"] }, aggregateType: { type: "string" }, aggregateId: { type: "string" }, occurredAt: TS, data: { type: "object" } },
  },
  PurposeCatalogue: { type: "object", required: ["version", "purposes"], properties: { version: { type: "string" }, purposes: { type: "array", items: { type: "object" } } } },
  Error: { type: "object", required: ["code", "message"], properties: { code: { enum: Object.keys(COMMS_ERROR_CODES) }, message: { type: "string" }, retryable: { type: "boolean" }, details: { type: "array", items: { type: "string" } }, requestId: { type: "string" } } },
};

// ------------------------------------------------------------------------------------------------ OpenAPI
const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const json = (schema) => ({ "application/json": { schema } });
const err = (codes) => ({ description: codes.join(", "), content: json(ref("Error")) });
const SIGNED = [{ $ref: "#/components/parameters/ProductKey" }, { $ref: "#/components/parameters/Timestamp" }, { $ref: "#/components/parameters/Nonce" }, { $ref: "#/components/parameters/Signature" }, { $ref: "#/components/parameters/ContractVersion" }];
const AUTH_ERR = { 401: err(["PRODUCT_KEY_REQUIRED", "UNKNOWN_PRODUCT_KEY", "HMAC_MISSING_HEADERS", "HMAC_STALE_TIMESTAMP", "HMAC_BAD_SIGNATURE", "NONCE_REUSED"]), 403: err(["SOURCE_NOT_ALLOWED", "ORG_NOT_ALLOWED", "COMMS_DISABLED"]), 429: { ...err(["RATE_LIMITED"]), headers: { "Retry-After": { schema: { type: "integer" } } } }, 503: err(["HUB_UNAVAILABLE"]) };
const idParam = { name: "communicationId", in: "path", required: true, schema: ID };
const WEBHOOK_HEADERS = [
  { name: "X-Kiorly-Timestamp", in: "header", required: true, schema: { type: "string" }, description: "Unix SECONDS." },
  { name: "X-Kiorly-Signature", in: "header", required: true, schema: { type: "string", pattern: "^sha256=[0-9a-f]{64}$" }, description: "sha256=hex(HMAC-SHA256(commsWebhookSecret, `${timestamp}.${rawBody}`)) (signWebhook in @kiorly/contracts). Verify on the RAW body; accept the current and the previous secret during rotation." },
  { name: "X-Kiorly-Event", in: "header", required: false, schema: { type: "string" } },
  { name: "X-Kiorly-Event-Id", in: "header", required: false, schema: { type: "string" }, description: "De-duplicate on it (at-least-once)." },
];

export function buildOpenApi(contractsVersion) {
  return {
    openapi: "3.1.0",
    "x-status": "draft",
    info: {
      title: "Kiorex Communications API (single communication layer)",
      version: COMMS_API_VERSION,
      description: `ADR-101 (first published in contracts 1.28.0; template catalogue 1.33.0; WEB_PUSH channel 1.40.0). This label is fixed on purpose so a contracts release does not rewrite it. The Kiorex MessagingHub is the ONLY sender of SMS, WhatsApp, e-mail and push for every product. Products call it with a signed request (or emit CommunicationRequested through their outbox), keep a durable outbox so they work while Kiorex is unreachable, and keep a LOCAL in-app/staff-dashboard fallback for SAFETY_ALERT. Signing is the existing product-key scheme (signControlPlaneRequest in @kiorly/contracts; @kiorex/engines commsClient): base64url(HMAC-SHA256(secret, TIMESTAMP\\nNONCE\\nMETHOD\\nPATH\\nsha256hex(BODY))), PATH without the query string, the secret never sent; 5 minute window; nonces are single-use. Status callbacks to the product use the webhook scheme (signWebhook). Products send a template key and typed variables, never rendered text or clinical content; events carry opaque ids only. Provider accounts and secrets exist in exactly one place: the hub's per-environment channel document and secret store.`,
    },
    servers: [{ url: "http://localhost:4000/api/v1", description: "Local Kiorex API" }],
    tags: [{ name: "communications" }, { name: "product-receiver", description: "Implemented by each product, called by the hub (see webhooks)." }],
    security: [{ productKeyHmac: [] }],
    paths: {
      "/comms/v1/requests": {
        post: {
          tags: ["communications"], operationId: "commsCreateRequest", summary: "Request one communication (idempotent)",
          description: "202 for ACCEPTED, SCHEDULED (quiet hours or notBefore) and SUPPRESSED (opted out, deduped: not an error, nothing will be sent); 200 for DUPLICATE (same key and body, the original id is returned). With dryRun=true nothing is sent (shadow mode).",
          parameters: [...SIGNED, { name: "Idempotency-Key", in: "header", required: true, schema: IDEM, description: "Must equal body.idempotencyKey." }, { name: "X-Correlation-Id", in: "header", required: false, schema: { type: "string" } }],
          requestBody: { required: true, content: json(ref("CommunicationRequest")) },
          responses: {
            200: { description: "DUPLICATE", content: json(ref("AcceptedResponse")) }, 202: { description: "ACCEPTED, SCHEDULED or SUPPRESSED", content: json(ref("AcceptedResponse")) },
            400: err(["VALIDATION_FAILED", "IDEMPOTENCY_KEY_MISMATCH"]), ...AUTH_ERR, 403: err(["SOURCE_NOT_ALLOWED", "ORG_NOT_ALLOWED", "PURPOSE_NOT_ALLOWED", "CHANNEL_NOT_ALLOWED", "COMMS_DISABLED"]),
            404: err(["TEMPLATE_UNKNOWN"]), 409: err(["IDEMPOTENCY_KEY_REUSED"]), 413: err(["PAYLOAD_TOO_LARGE"]),
            422: err(["TEMPLATE_VARIABLE_MISSING", "TEMPLATE_VARIABLE_NOT_ALLOWED", "PHI_NOT_ALLOWED", "CONSENT_REQUIRED", "RECIPIENT_UNREACHABLE", "EXPIRED"]),
          },
        },
      },
      "/comms/v1/requests/{communicationId}": {
        get: { tags: ["communications"], operationId: "commsGetRequest", summary: "Status of one communication (own product only)", parameters: [idParam, ...SIGNED], responses: { 200: { description: "Status", content: json(ref("CommunicationStatus")) }, 404: err(["COMMUNICATION_NOT_FOUND"]), ...AUTH_ERR } },
      },
      "/comms/v1/requests/by-key/{idempotencyKey}": {
        get: { tags: ["communications"], operationId: "commsGetRequestByKey", summary: "Status by idempotency key (outbox reconciliation after a timeout)", parameters: [{ name: "idempotencyKey", in: "path", required: true, schema: IDEM }, { name: "orgId", in: "query", required: true, schema: ID }, ...SIGNED], responses: { 200: { description: "Status", content: json(ref("CommunicationStatus")) }, 404: err(["COMMUNICATION_NOT_FOUND"]), ...AUTH_ERR } },
      },
      "/comms/v1/requests/{communicationId}/cancel": {
        post: { tags: ["communications"], operationId: "commsCancelRequest", summary: "Cancel before hand-off (appointment cancelled, result revoked)", parameters: [idParam, ...SIGNED], responses: { 200: { description: "CANCELLED", content: json(ref("CommunicationStatus")) }, 404: err(["COMMUNICATION_NOT_FOUND"]), 409: err(["NOT_CANCELLABLE"]), ...AUTH_ERR } },
      },
      "/comms/v1/opt-outs": {
        post: { tags: ["communications"], operationId: "commsRecordOptOut", summary: "Record (or lift) an opt-out the product captured", parameters: SIGNED, requestBody: { required: true, content: json(ref("OptOutRequest")) }, responses: { 204: { description: "Recorded (idempotent)" }, 400: err(["VALIDATION_FAILED"]), ...AUTH_ERR } },
      },
      "/comms/v1/purposes": {
        get: { tags: ["communications"], operationId: "commsListPurposes", summary: "Purpose catalogue with the effective chains for a market", parameters: [{ name: "market", in: "query", required: false, schema: { type: "string", pattern: "^[A-Z]{2}$" } }, ...SIGNED], responses: { 200: { description: "Catalogue", content: json(ref("PurposeCatalogue")) }, ...AUTH_ERR } },
      },
      "/comms/v1/usage": {
        get: { tags: ["communications"], operationId: "commsGetUsage", summary: "Per-organisation usage and provider cost (cost attribution, billing)", parameters: [{ name: "orgId", in: "query", required: true, schema: ID }, { name: "from", in: "query", required: true, schema: TS }, { name: "to", in: "query", required: true, schema: TS }, ...SIGNED], responses: { 200: { description: "Usage", content: json(ref("UsageReport")) }, ...AUTH_ERR } },
      },
    },
    webhooks: {
      communicationStatus: {
        post: {
          tags: ["product-receiver"], operationId: "productReceiveCommunicationStatus", summary: "Hub -> product: CommunicationDelivered / CommunicationRead / CommunicationFailed / CommunicationOptOutRecorded envelope",
          description: "Body is a standard event envelope (events/Communication*.schema.json). Default product path: `/api/v1/webhooks/kiorex/communications` (configurable per product key). Return 2xx after storing; 4xx other than 409 is not retried; 5xx and timeouts are retried by the hub outbox with jitter.",
          parameters: WEBHOOK_HEADERS, requestBody: { required: true, content: json(ref("StatusEventEnvelope")) }, responses: { 200: { description: "Stored (or duplicate)" }, 401: { description: "Signature rejected" } },
        },
      },
      communicationReply: {
        post: { tags: ["product-receiver"], operationId: "productReceiveCommunicationReply", summary: "Hub -> product: an inbound reply to a message this product sent (signed REST, contains contact data and text)", description: "Default path `/api/v1/webhooks/kiorex/communications/replies`. STOP words are handled by the hub first (opt-out + CommunicationOptOutRecorded) and still forwarded with the text.", parameters: WEBHOOK_HEADERS, requestBody: { required: true, content: json(ref("InboundReply")) }, responses: { 200: { description: "Handled" }, 401: { description: "Signature rejected" } } },
      },
      recipientLookup: {
        get: { tags: ["product-receiver"], operationId: "productLookupRecipient", summary: "Hub -> product: contact points for a contactRef (async CommunicationRequested path)", description: "Signed by the HUB with the product-key scheme (X-Kiorex-Product-Key = the hub's key at the product). Default path `/api/v1/comms/recipients/{contactRef}`. 404 = gone or consent withdrawn: the hub fails the communication with NO_ROUTE.", parameters: [{ name: "contactRef", in: "path", required: true, schema: ID }, { name: "purpose", in: "query", required: true, schema: { type: "string" } }, ...SIGNED], responses: { 200: { description: "Contact points", content: json(ref("RecipientLookup")) }, 404: { description: "Unknown, gone or no consent" } } },
      },
    },
    components: {
      securitySchemes: { productKeyHmac: { type: "apiKey", in: "header", name: "X-Kiorly-Signature", description: "Product-key HMAC (see info.description). X-Kiorex-Product-Key identifies the product; the secret is resolved server-side and never sent." } },
      parameters: {
        ProductKey: { name: "X-Kiorex-Product-Key", in: "header", required: true, schema: { type: "string" } },
        Timestamp: { name: "X-Kiorly-Timestamp", in: "header", required: true, schema: { type: "string" }, description: "Unix epoch MILLISECONDS." },
        Nonce: { name: "X-Kiorly-Nonce", in: "header", required: true, schema: { type: "string", minLength: 16, maxLength: 64 } },
        Signature: { name: "X-Kiorly-Signature", in: "header", required: true, schema: { type: "string" } },
        ContractVersion: { name: "X-Kiorex-Contract-Version", in: "header", required: false, schema: { type: "string" }, description: "The @kiorly/contracts version the caller was built against (diagnostics)." },
      },
      schemas: SCHEMAS,
    },
  };
}
