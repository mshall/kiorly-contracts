// KUXF-WALLET-SIGN-1 (contracts 2.23.0, additive): wallet pass lifecycle events. Design: Clinic `_docs/kuxf/WALLET_AND_NATIVE_PLATFORM_DESIGN.md` sections 3, 4 and 7.
// Both events are NO_PATIENT_REFERENCE: an opaque revocable pass reference, closed codes, template ids and times only. No name, phone, diagnosis, clinic, doctor, location text,
// amount, barcode value, distribution token, key, certificate or provider message ever travels. Nothing here signs, issues or installs a pass.
const ID = { type: "string", minLength: 1, maxLength: 128 };
const TS = { type: "string", format: "date-time" };
const CODE = { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,63}$" };
export const WALLET_TEMPLATE_IDS = ["patient_identity_ref", "passport_ref", "appointment", "membership", "loyalty", "provider_identification", "facility_access", "event_service", "queue_ticket"];
export const WALLET_PASS_STATES = ["DRAFTED", "AUTHORIZED", "SIGNED", "DISTRIBUTED", "INSTALL_REPORTED", "ACTIVE", "UPDATED", "EXPIRED", "REVOKED", "REPLACED", "FAILED"];
export const WALLET_PROVIDERS = ["apple", "google", "huawei", "fake"];
const AGG = {
  aggregateType: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
  aggregateId: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
};
const COMMON = {
  eventVersion: { type: "integer", minimum: 1, description: "Schema version of this event's data. Starts at 1; a breaking change is a new event type or a major." },
  tenantId: { ...ID, description: "Organisation (tenant) that owns the pass." },
  country: { type: "string", pattern: "^[A-Z]{2}$", description: "ISO 3166-1 alpha-2 country of the issuing context." },
  correlationId: { ...ID, description: "Carries one business transaction across services and traces." },
  actorRole: { enum: ["PATIENT", "STAFF", "SYSTEM", "OPS", "ADMIN", "PROVIDER"], description: "Closed actor role class; never a name." },
  actorRef: { ...ID, description: "Opaque id of the acting user or system; never a name." },
  passRef: { ...ID, description: "Opaque, revocable pass reference. Never a medical record number, name, phone or national id; resolves server side after authorization." },
  templateId: { enum: WALLET_TEMPLATE_IDS, description: "Closed pass template id (design section 3)." },
  templateVersion: { type: "integer", minimum: 1 },
  provider: { enum: WALLET_PROVIDERS, description: "Issuer adapter that handled the pass. `fake` only exists in tests and TEST." },
};
const X = { tenantId: "ten_01JF3Z0001", country: "EG", correlationId: "cor_01JF3ZW001", eventVersion: 1, actorRole: "SYSTEM", passRef: "kq2_01JF3ZW000", templateId: "appointment", templateVersion: 1, provider: "fake" };
/** [type, producer, description, extra properties, extra required, example] */
const defs = [
  ["WalletPassStateChanged", "kiorly-platform", "A wallet pass moved between lifecycle states. `fromState` is absent when the pass is created. A client report of installation is a claim, not proof: INSTALL_REPORTED stays distinct from ACTIVE.", {
    fromState: { enum: WALLET_PASS_STATES },
    toState: { enum: WALLET_PASS_STATES },
    revision: { type: "integer", minimum: 1, description: "Pass revision; increases with every update." },
    reasonCode: CODE,
    changedAt: TS,
  }, ["toState", "revision", "changedAt"], { fromState: "AUTHORIZED", toState: "SIGNED", revision: 1, changedAt: "2027-03-04T09:00:00.000Z" }],
  ["WalletPassRevoked", "kiorly-platform", "A wallet pass was revoked: the opaque reference joined the authoritative revocation list first, then the provider void was attempted. Redemption checks the server, so a stale pass on a phone is useless.", {
    revokedAt: TS,
    reasonCode: CODE,
    providerVoid: { enum: ["PENDING", "DONE", "UNSUPPORTED", "FAILED"], description: "Outcome of the provider-side void or expire call. UNSUPPORTED is explicit, never silent success." },
    replacedByRef: { ...ID, description: "Opaque reference of the replacement pass, when the revocation is part of a replace." },
  }, ["revokedAt", "reasonCode", "providerVoid"], { revokedAt: "2027-03-04T09:05:00.000Z", reasonCode: "CONSENT_WITHDRAWN", providerVoid: "PENDING" }],
];
export const WALLET_ISSUANCE_EVENTS = defs.map(([type, producer, description, props, required, example]) => ({
  type, producer, aggregateType: "WalletPass", status: "v2-draft", group: "wallet-issuance", scope: "CROSS_PRODUCT", privacy: "NO_PATIENT_REFERENCE",
  description: `${description} (2.23.0, additive; KUXF-WALLET-SIGN-1). Opaque reference, closed codes, template ids and times only: no patient reference, no names, no free text, no barcode value, no tokens, keys or provider messages. Idempotent on eventId.`,
  data: {
    properties: { ...COMMON, ...props, ...AGG },
    required: [...new Set(["eventVersion", "tenantId", "country", "correlationId", "passRef", "templateId", "templateVersion", "provider", ...required])],
    additionalProperties: false,
  },
  example: { aggregateId: X.passRef, data: { ...X, ...example, aggregateType: "WalletPass", aggregateId: X.passRef } },
}));
