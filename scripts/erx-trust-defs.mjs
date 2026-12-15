// WP9 / EVT-01 (1.85.0, additive): e-Prescription and Digital Trust domain events, spec section 34.
// Every event is NO_PATIENT_REFERENCE and carries opaque ids, closed codes and times only. No patient reference, no drug names, no free text, no clinical content,
// no tokens, keys or document bytes. Clinical content is fetched by an authorised caller through the protected reference (`prescriptionId`), never from the stream.
// Existing events keep their wire names: PrescriptionIssued, PrescriptionSuperseded stay as they are; PRESCRIPTION_SHARED, PrescriptionCancelled and DispenseCompleted
// stay and are co-emitted with their new Kiorly-named counterpart until a reviewed major retires them (see the workspace event catalogue).
const ID = { type: "string", minLength: 1, maxLength: 128 };
const TS = { type: "string", format: "date-time" };
const CODE = { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,63}$" };
const COUNTRY = { type: "string", pattern: "^[A-Z]{2}$" };
const ROLE = { enum: ["PRESCRIBER", "PHARMACIST", "PATIENT", "SYSTEM", "OPS", "ADMIN", "PROVIDER", "NATIONAL_GATEWAY"], description: "Closed actor role class; never a name." };
const AGG = {
  aggregateType: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
  aggregateId: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
};
const COMMON = {
  eventVersion: { type: "integer", minimum: 1, description: "Schema version of this event's data. Starts at 1; a breaking change is a new event type or a major." },
  tenantId: { ...ID, description: "Organisation (tenant) that owns the record." },
  country: { ...COUNTRY, description: "ISO 3166-1 alpha-2 country of the policy context." },
  correlationId: { ...ID, description: "Carries one business transaction across services and traces." },
  actorRole: ROLE,
  actorRef: { ...ID, description: "Opaque id of the acting user or system; never a name." },
  policyVersion: { type: "string", minLength: 1, maxLength: 64, description: "Country policy version in force when the action was decided." },
  evidenceRef: { ...ID, description: "Opaque pointer to the evidence record in the owning product; resolvable only by an authorised reader." },
};
const RX = { prescriptionId: { ...ID, description: "Protected reference. Resolving it needs an authorised, audited call to the owning product." } };
const REASON = { reasonCode: CODE };
const PROVIDER = { providerId: { ...ID, description: "Digital trust provider id from the provider registry." } };

const X = {
  tenantId: "ten_01JF3Z0001", country: "EG", correlationId: "cor_01JF3ZC001", eventVersion: 1, actorRole: "SYSTEM", prescriptionId: "rx_01JF3ZC000",
};
/** [type, aggregateType, producer, stage, description, extra properties, extra required, extra example] */
const defs = [
  ["PrescriptionCreated", "Prescription", "kiorly-clinic", "AUTHORING", "A draft prescription was created.", { versionNo: { type: "integer", minimum: 1 } }, ["versionNo"], { versionNo: 1 }],
  ["PrescriptionUpdated", "Prescription", "kiorly-clinic", "AUTHORING", "A draft prescription was changed. A signed prescription is never updated: a change creates a new version that supersedes it.", { versionNo: { type: "integer", minimum: 1 } }, ["versionNo"], { versionNo: 2 }],
  ["PrescriptionClinicalReviewCompleted", "Prescription", "kiorly-clinic", "AUTHORING", "Clinical safety review finished for a version. Counts and a closed outcome only.", { versionNo: { type: "integer", minimum: 1 }, reviewOutcome: { enum: ["CLEAR", "ALERTS_ACKNOWLEDGED", "ALERTS_OVERRIDDEN", "BLOCKED", "UNKNOWN"], description: "UNKNOWN is never treated as clear." }, alertCount: { type: "integer", minimum: 0 }, overrideCount: { type: "integer", minimum: 0 } }, ["versionNo", "reviewOutcome", "alertCount"], { versionNo: 1, reviewOutcome: "CLEAR", alertCount: 0, overrideCount: 0 }],
  ["PrescriptionReadyForSignature", "Prescription", "kiorly-clinic", "SIGNING", "The version is complete and waiting for the prescriber to sign.", { versionNo: { type: "integer", minimum: 1 }, digestSha256: { type: "string", pattern: "^[a-f0-9]{64}$" } }, ["versionNo", "digestSha256"], { versionNo: 1, digestSha256: "a".repeat(64) }],
  ["PrescriptionSignatureRequested", "SigningSession", "kiorly-clinic", "SIGNING", "A signing session was opened with a trust provider.", { signingSessionId: ID, ...PROVIDER, assuranceLevel: CODE, versionNo: { type: "integer", minimum: 1 } }, ["signingSessionId", "providerId", "versionNo"], { signingSessionId: "sgn_01JF3ZC100", providerId: "prov_mock", assuranceLevel: "ADVANCED", versionNo: 1 }],
  ["PrescriptionSignatureCompleted", "SigningSession", "kiorly-clinic", "SIGNING", "The provider returned a valid signature. Evidence stays in the owning product.", { signingSessionId: ID, ...PROVIDER, assuranceLevel: CODE, digestSha256: { type: "string", pattern: "^[a-f0-9]{64}$" }, signedAt: TS }, ["signingSessionId", "providerId", "digestSha256", "signedAt"], { signingSessionId: "sgn_01JF3ZC100", providerId: "prov_mock", assuranceLevel: "ADVANCED", digestSha256: "a".repeat(64), signedAt: "2027-03-04T09:12:00.000Z" }],
  ["PrescriptionSignatureFailed", "SigningSession", "kiorly-clinic", "SIGNING", "A signing attempt failed. Closed failure code, no provider message.", { signingSessionId: ID, ...PROVIDER, failureCode: CODE, retryable: { type: "boolean" } }, ["signingSessionId", "failureCode", "retryable"], { signingSessionId: "sgn_01JF3ZC100", providerId: "prov_mock", failureCode: "PROVIDER_TIMEOUT", retryable: true }],
  ["PrescriptionShared", "Prescription", "kiorly-clinic", "ISSUED", "The prescription was shared with the patient or a chosen pharmacy. Kiorly name for PRESCRIPTION_SHARED, which is co-emitted until retired.", { audience: { enum: ["PATIENT", "PHARMACY", "OTHER_AUTHORISED"] }, channel: { enum: ["KIORLY_APP", "LINK", "QR", "PRINT", "RELAY"] } }, ["audience"], { audience: "PATIENT", channel: "KIORLY_APP" }],
  ["PrescriptionVerified", "Prescription", "kiorly-platform", "VERIFICATION", "A verification returned a positive verdict. The verifier is a class, never a person.", { verdict: CODE, callerClass: { enum: ["PUBLIC", "PHARMACY", "PROFESSIONAL", "NATIONAL_GATEWAY"] }, latencyMs: { type: "integer", minimum: 0 } }, ["verdict", "callerClass"], { verdict: "VALID", callerClass: "PHARMACY", latencyMs: 120 }],
  ["PrescriptionVerificationFailed", "Prescription", "kiorly-platform", "VERIFICATION", "A verification did not return a valid verdict (not found, expired, revoked, modified, signature or policy failure).", { verdict: CODE, callerClass: { enum: ["PUBLIC", "PHARMACY", "PROFESSIONAL", "NATIONAL_GATEWAY"] }, suspicious: { type: "boolean", description: "True when the pattern matched a scan-abuse rule." } }, ["verdict", "callerClass"], { verdict: "SIGNATURE_INVALID", callerClass: "PUBLIC", suspicious: false }],
  ["PrescriptionRevoked", "Prescription", "kiorly-clinic", "LIFECYCLE", "The prescriber revoked the prescription. Kiorly name for PrescriptionCancelled, which is co-emitted until retired. A dispense that already happened is not undone.", { versionNo: { type: "integer", minimum: 1 }, revokedAt: TS }, ["versionNo", "revokedAt"], { versionNo: 1, revokedAt: "2027-03-05T13:00:00.000Z", reasonCode: "ISSUED_IN_ERROR" }, REASON, ["reasonCode"]],
  ["PrescriptionExpired", "Prescription", "kiorly-clinic", "LIFECYCLE", "The validity window ended without full dispensing.", { expiredAt: TS }, ["expiredAt"], { expiredAt: "2027-04-03T00:00:00.000Z" }],
  ["PharmacyPrescriptionAccepted", "PharmacyOrder", "kiorly-pharmacy", "PHARMACY", "A pharmacy accepted the prescription for fulfilment.", { pharmacyId: ID, acceptedAt: TS }, ["pharmacyId", "acceptedAt"], { pharmacyId: "ph_01JF3ZC200", acceptedAt: "2027-03-04T10:00:00.000Z" }],
  ["PharmacyPrescriptionRejected", "PharmacyOrder", "kiorly-pharmacy", "PHARMACY", "A pharmacy rejected the prescription. Closed reason code only.", { pharmacyId: ID }, ["pharmacyId", "reasonCode"], { pharmacyId: "ph_01JF3ZC200", reasonCode: "OUT_OF_STOCK" }, REASON, ["reasonCode"]],
  ["PharmacistClarificationRequested", "Clarification", "kiorly-pharmacy", "PHARMACY", "The pharmacist asked the prescriber a question. The text stays in the product; only a topic code travels.", { clarificationId: ID, pharmacyId: ID, topic: { enum: ["DOSE", "QUANTITY", "ALLERGY_OR_INTERACTION", "SUBSTITUTION", "ILLEGIBLE_OR_INCOMPLETE", "OTHER"] } }, ["clarificationId", "pharmacyId", "topic"], { clarificationId: "clr_01JF3ZC300", pharmacyId: "ph_01JF3ZC200", topic: "DOSE" }],
  ["MedicationAvailabilityConfirmed", "PharmacyOrder", "kiorly-pharmacy", "PHARMACY", "The pharmacy confirmed which lines it can supply. Counts only.", { pharmacyId: ID, linesTotal: { type: "integer", minimum: 1 }, linesAvailable: { type: "integer", minimum: 0 } }, ["pharmacyId", "linesTotal", "linesAvailable"], { pharmacyId: "ph_01JF3ZC200", linesTotal: 3, linesAvailable: 3 }],
  ["MedicationReserved", "DispensingReservation", "kiorly-pharmacy", "DISPENSING", "A dispensing entitlement was reserved (ledger reserve).", { reservationId: ID, pharmacyId: ID, expiresAt: TS, idempotencyKey: { type: "string", minLength: 8, maxLength: 128 } }, ["reservationId", "pharmacyId", "expiresAt"], { reservationId: "res_01JF3ZC400", pharmacyId: "ph_01JF3ZC200", expiresAt: "2027-03-04T12:00:00.000Z" }],
  ["MedicationReservationExpired", "DispensingReservation", "kiorly-pharmacy", "DISPENSING", "A reservation expired without commit and the entitlement was released.", { reservationId: ID, pharmacyId: ID }, ["reservationId", "pharmacyId"], { reservationId: "res_01JF3ZC400", pharmacyId: "ph_01JF3ZC200" }],
  ["MedicationSubstitutionApproved", "Substitution", "kiorly-pharmacy", "DISPENSING", "A substitution was approved by the permitted party under policy. Never decided by AI.", { substitutionId: ID, pharmacyId: ID, approvedByRole: { enum: ["PRESCRIBER", "PHARMACIST", "PATIENT"] }, linesAffected: { type: "integer", minimum: 1 } }, ["substitutionId", "pharmacyId", "approvedByRole", "linesAffected"], { substitutionId: "sub_01JF3ZC500", pharmacyId: "ph_01JF3ZC200", approvedByRole: "PHARMACIST", linesAffected: 1 }],
  ["MedicationDispensingAuthorized", "DispensingReservation", "kiorly-pharmacy", "DISPENSING", "Dispensing was authorised after the verification and ledger checks passed.", { reservationId: ID, pharmacyId: ID }, ["reservationId", "pharmacyId"], { reservationId: "res_01JF3ZC400", pharmacyId: "ph_01JF3ZC200" }],
  ["MedicationPartiallyDispensed", "DispensingRecord", "kiorly-pharmacy", "DISPENSING", "Part of the prescription was dispensed. Remaining entitlement stays on the ledger.", { dispensingId: ID, pharmacyId: ID, linesDispensed: { type: "integer", minimum: 1 }, linesRemaining: { type: "integer", minimum: 1 }, dispensedAt: TS }, ["dispensingId", "pharmacyId", "linesDispensed", "linesRemaining", "dispensedAt"], { dispensingId: "dsp_01JF3ZC600", pharmacyId: "ph_01JF3ZC200", linesDispensed: 1, linesRemaining: 2, dispensedAt: "2027-03-04T11:00:00.000Z" }],
  ["MedicationFullyDispensed", "DispensingRecord", "kiorly-pharmacy", "DISPENSING", "The prescription was fully dispensed. Co-emitted with DispenseCompleted.", { dispensingId: ID, pharmacyId: ID, dispensedAt: TS }, ["dispensingId", "pharmacyId", "dispensedAt"], { dispensingId: "dsp_01JF3ZC601", pharmacyId: "ph_01JF3ZC200", dispensedAt: "2027-03-04T11:30:00.000Z" }],
  ["MedicationDispensingCorrected", "DispensingRecord", "kiorly-pharmacy", "DISPENSING", "A committed dispense was corrected through the ledger correct operation. The original record stays.", { dispensingId: ID, pharmacyId: ID, correctionId: ID }, ["dispensingId", "pharmacyId", "correctionId", "reasonCode"], { dispensingId: "dsp_01JF3ZC601", pharmacyId: "ph_01JF3ZC200", correctionId: "cor_01JF3ZC700", reasonCode: "QUANTITY_ERROR" }, REASON, ["reasonCode"]],
  ["MedicationPickupCompleted", "DispensingRecord", "kiorly-pharmacy", "FULFILMENT", "The patient or an authorised person collected the medication.", { dispensingId: ID, pharmacyId: ID, pickedUpAt: TS }, ["dispensingId", "pharmacyId", "pickedUpAt"], { dispensingId: "dsp_01JF3ZC601", pharmacyId: "ph_01JF3ZC200", pickedUpAt: "2027-03-04T14:00:00.000Z" }],
  ["MedicationDeliveryCompleted", "DispensingRecord", "kiorly-pharmacy", "FULFILMENT", "An authorised delivery completed.", { dispensingId: ID, pharmacyId: ID, deliveredAt: TS }, ["dispensingId", "pharmacyId", "deliveredAt"], { dispensingId: "dsp_01JF3ZC601", pharmacyId: "ph_01JF3ZC200", deliveredAt: "2027-03-04T16:00:00.000Z" }],
  ["MedicationReminderScheduled", "Reminder", "kiorly-clinic", "FOLLOW_UP", "A medication reminder schedule was created. Delivery goes through the Messaging Hub; no schedule content travels here.", { reminderPlanId: ID, reminderCount: { type: "integer", minimum: 1 } }, ["reminderPlanId", "reminderCount"], { reminderPlanId: "rpl_01JF3ZC800", reminderCount: 14 }],
  ["PrescriptionRefillRequested", "Refill", "kiorly-clinic", "FOLLOW_UP", "A refill was requested.", { refillId: ID, requestedByRole: { enum: ["PATIENT", "PHARMACIST"] } }, ["refillId", "requestedByRole"], { refillId: "rfl_01JF3ZC900", requestedByRole: "PATIENT" }],
  ["PrescriptionRefillAuthorized", "Refill", "kiorly-clinic", "FOLLOW_UP", "The prescriber authorised a refill. Only the prescriber can; AI cannot.", { refillId: ID, newPrescriptionId: ID }, ["refillId", "newPrescriptionId"], { refillId: "rfl_01JF3ZC900", newPrescriptionId: "rx_01JF3ZCA00" }],
  ["DigitalCertificateExpiring", "Certificate", "kiorly-platform", "TRUST", "A signing certificate expires soon. Subject is an opaque id.", { certificateRef: ID, ...PROVIDER, expiresAt: TS, daysLeft: { type: "integer", minimum: 0 } }, ["certificateRef", "providerId", "expiresAt", "daysLeft"], { certificateRef: "crt_01JF3ZCB00", providerId: "prov_mock", expiresAt: "2027-04-01T00:00:00.000Z", daysLeft: 28 }],
  ["DigitalCertificateRevoked", "Certificate", "kiorly-platform", "TRUST", "A signing certificate was revoked. New signings with it stop at once; earlier signatures follow the provider's revocation semantics.", { certificateRef: ID, ...PROVIDER, revokedAt: TS }, ["certificateRef", "providerId", "revokedAt", "reasonCode"], { certificateRef: "crt_01JF3ZCB00", providerId: "prov_mock", revokedAt: "2027-03-04T09:00:00.000Z", reasonCode: "KEY_COMPROMISE" }, REASON, ["reasonCode"]],
  ["SigningProviderUnavailable", "Provider", "kiorly-platform", "TRUST", "A signing provider is unavailable (circuit open or health check failed).", { ...PROVIDER, since: TS, circuit: { enum: ["OPEN", "HALF_OPEN", "CLOSED"] } }, ["providerId", "since", "circuit"], { providerId: "prov_mock", since: "2027-03-04T09:00:00.000Z", circuit: "OPEN" }],
  ["NationalPrescriptionSubmissionRequested", "NationalSubmission", "kiorly-platform", "NATIONAL", "A submission to a national gateway was requested. Only emitted when a country policy enables a gateway; none is assumed.", { submissionId: ID, gatewayId: ID, attempt: { type: "integer", minimum: 1 } }, ["submissionId", "gatewayId", "attempt"], { submissionId: "nat_01JF3ZCC00", gatewayId: "gw_mock", attempt: 1 }],
  ["NationalPrescriptionAcknowledged", "NationalSubmission", "kiorly-platform", "NATIONAL", "The national gateway acknowledged a submission.", { submissionId: ID, gatewayId: ID, acknowledgedAt: TS }, ["submissionId", "gatewayId", "acknowledgedAt"], { submissionId: "nat_01JF3ZCC00", gatewayId: "gw_mock", acknowledgedAt: "2027-03-04T09:05:00.000Z" }],
  ["NationalPrescriptionRejected", "NationalSubmission", "kiorly-platform", "NATIONAL", "The national gateway rejected a submission. Closed code only; gateway text stays in the product.", { submissionId: ID, gatewayId: ID }, ["submissionId", "gatewayId", "reasonCode"], { submissionId: "nat_01JF3ZCC00", gatewayId: "gw_mock", reasonCode: "SCHEMA_REJECTED" }, REASON, ["reasonCode"]],
];

/** Events with no prescription id: certificate, provider. */
const NO_RX = new Set(["DigitalCertificateExpiring", "DigitalCertificateRevoked", "SigningProviderUnavailable"]);

function exampleFor(type, aggregateType, example, extraProps) {
  const aggId = NO_RX.has(type) ? example.certificateRef ?? example.providerId : X.prescriptionId;
  const data = { ...X, ...(NO_RX.has(type) ? {} : { prescriptionId: X.prescriptionId }), ...example, aggregateType, aggregateId: aggId };
  if (NO_RX.has(type)) delete data.prescriptionId;
  return { aggregateId: aggId, data };
}
export const ERX_TRUST_EVENT_STAGES = Object.fromEntries(defs.map((d) => [d[0], d[3]]));
export const ERX_TRUST_EVENTS = defs.map(([type, aggregateType, producer, stage, description, props, required, example, extraProps = {}, extraReq = []]) => {
  const rx = NO_RX.has(type) ? {} : RX;
  return {
    type, ...(type === "PrescriptionShared" ? { file: "PrescriptionShared.v1" } : {}), // file differs only to keep the generated TS type name apart from PRESCRIPTION_SHARED
    producer, aggregateType, status: "v2-draft", group: "erx-trust", scope: "CROSS_PRODUCT", privacy: "NO_PATIENT_REFERENCE",
    description: `${description} (1.85.0, additive; e-Prescription and Digital Trust, spec section 34). Identifiers, closed codes and times only: no patient reference, no drug names, no free text, no clinical content, no tokens or keys. Idempotent on eventId.`,
    data: {
      properties: { ...COMMON, ...rx, ...props, ...extraProps, ...AGG },
      required: [...new Set(["eventVersion", "tenantId", "country", "correlationId", ...(NO_RX.has(type) ? [] : ["prescriptionId"]), ...required, ...extraReq])],
      additionalProperties: false,
    },
    example: exampleFor(type, aggregateType, example, extraProps),
  };
});
