// Source of truth for events/*.schema.json and events/examples/*.example.json.
// Run `npm run generate` after editing. Payload fields mirror what Kiorly Clinic emits today
// (clinics-management/apps/api/src/messaging/*, marketplace/*, kiorly/*); where KX-09 differs, the code wins (see CHANGELOG).

const S = { type: "string" };
const ID = { type: "string", minLength: 1 };
const TS = { type: "string", format: "date-time" };
const NSTR = { type: ["string", "null"] };
const APPT_STATUS = { enum: ["SCHEDULED", "CONFIRMED", "CHECKED_IN", "COMPLETED", "CANCELLED", "NO_SHOW"] };
const BOOKING_SOURCE = {
  enum: ["FRONT_DESK", "PHONE", "WALK_IN", "CLINIC_LINK", "KIORLY_MARKETPLACE", "KIORLY_WHATSAPP", "INTEGRATION", "IMPORT"],
};
const LISTING_STATUS = { enum: ["DRAFT", "PENDING_VERIFICATION", "LIVE", "PAUSED"] };
const LAB_SOURCE = { enum: ["KIORLY_BOOKING", "KIORLY_CLINIC"] };
// 1.6.0: Kiorly Nurse is an EDITION of Kiorly Clinic (ADR-031), so nurse-collected orders keep source KIORLY_CLINIC and add this optional marker.
const LAB_ORIGIN_EDITION = { enum: ["NURSE"], description: "Present when the order was collected by Kiorly Nurse (KIORLY_NURSE inbound client); source stays KIORLY_CLINIC (ADR-031). Additive in 1.6.0." };
/** eRx P0-5 (contracts 1.15.0, additive): who signed the prescription. Names and licence are professional identity, never patient data. Absent = the issuer did not send it; consumers must show "unknown", never a placeholder. */
const PRESCRIBER = { type: "object", description: "Prescriber identity as the issuing Clinic holds it (additive, 1.15.0).", properties: { id: S, name: { type: "string", maxLength: 200 }, nameAr: { type: "string", maxLength: 200 }, licenceNo: { type: "string", maxLength: 80, description: "Professional licence or syndicate number as entered and verified in the Clinic." }, licenceVerified: { type: "boolean", description: "True only when the Clinic verified the licence (VERIFIED status)." }, profession: S, specialty: S, facility: { type: "object", properties: { id: S, name: { type: "string", maxLength: 200 }, nameAr: { type: "string", maxLength: 200 } } } } };
const ORIGIN_EDITION = { enum: ["CLINIC", "NURSE"], description: "Edition that produced the hand-off (ADR-031). Additive in 1.6.0." };
const LAB_ORDER_STATUS = { enum: ["DRAFT", "AWAITING_COLLECTION", "COLLECTED", "IN_LAB", "PARTIALLY_RESULTED", "AWAITING_VALIDATION", "VALIDATED", "RELEASED", "CANCELLED"] };
const PROFESSION = { enum: ["PHYSICIAN", "DENTIST", "PHYSIOTHERAPIST", "NURSE"], description: "ADR-029. Market packs may extend the list in a later additive minor." };
const SERVICE_LOCATION = { enum: ["IN_CLINIC", "HOME"] };
// Rev 2.3: addresses, coordinates and phone numbers never travel in home-visit/safety/care-plan events (KX-09 §04, KX-08 §07 geostamp retention, ADR-013).
const NO_LOCATION = { visitAddress: false, address: false, line1: false, lat: false, lng: false, latitude: false, longitude: false, geostamp: false, phone: false };
// 1.10.0 growth engine (additive). Commission-relevant origin of a booking (ARCH section 6.1); see src/growth.ts.
const ACQ_ORIGIN = { enum: ["PROVIDER_LED", "MARKETPLACE", "UNATTRIBUTED"], description: "Commission-relevant acquisition origin decided by the Kiorly attribution function (additive in 1.10.0). Absent = UNATTRIBUTED and today's rules apply." };
const ACQ_DECISION_REF = { type: "string", minLength: 1, description: "Id of the Kiorly AttributionDecision (or the Clinic CommissionDecision) that explains the outcome. Additive in 1.10.0." };
const LINK_ORG_REF = { type: "string", minLength: 1, description: "Organisation (tenant) reference that owns the link code; the same value the signed `lt` carries as `o`. Additive in 1.11.0 on ReferralLinkCreated (optional there); required on ReferralLinkRevoked." };
const ACQ_POLICY_VERSION = { type: "string", minLength: 1, maxLength: 64, description: "Version id of the ATTRIBUTION_POLICY config that was ACTIVE at decision time. Additive in 1.10.0." };
// 1.12.0 (additive). Product discriminator for the partner link registry and acquisition facts (Phase 4). Absent = CLINIC.
const PRODUCT = { enum: ["CLINIC", "PHARMACY", "LAB", "NURSE"], description: "Product the link or fact belongs to. Absent means CLINIC (1.11.0 behaviour). Additive in 1.12.0." };
const REASON_CODE = { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,63}$" };
const MARKET = { type: "string", pattern: "^[A-Z]{2}$" };
const CAMPAIGN_STATUS = { enum: ["DRAFT", "PENDING_APPROVAL", "SCHEDULED", "ACTIVE", "PAUSED", "COMPLETED", "ARCHIVED"] };
const AGG = {
  aggregateType: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
  aggregateId: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
};

const apptBase = (nextStatus, extra = {}, required = []) => ({
  properties: {
    appointmentId: ID,
    clinicId: ID,
    previousStatus: APPT_STATUS,
    nextStatus: nextStatus ? { const: nextStatus } : APPT_STATUS,
    bookingSource: BOOKING_SOURCE,
    externalReference: { ...NSTR, description: "Kiorly booking reference (kx_bk_...) for marketplace bookings." },
    source: { type: "string", description: "e.g. waitlist_autofill" },
    // KX-09 §04 fields not emitted by Kiorly today (kept optional so producers may add them additively):
    clinicianId: { type: "string" },
    startsAt: TS,
    endsAt: TS,
    isNewPatientAtBooking: { type: "boolean" },
    version: { type: "integer", minimum: 0 },
    acquisitionOrigin: ACQ_ORIGIN,
    ...AGG,
    ...extra,
  },
  required: ["appointmentId", "clinicId", "previousStatus", "nextStatus", "bookingSource", ...required],
});

const apptExample = (next, prev, extra = {}) => ({
  appointmentId: "apt_01JF3Z8Q0K",
  clinicId: "clinic_01JF3Z7ZZZ",
  previousStatus: prev,
  nextStatus: next,
  bookingSource: "KIORLY_MARKETPLACE",
  externalReference: "kx_bk_01JF3Z8P2M",
  aggregateType: "Appointment",
  aggregateId: "apt_01JF3Z8Q0K",
  ...extra,
});

const cancelProps = (by) => ({
  cancelledBy: { enum: by },
  cancellationReason: { ...NSTR, description: "Shown to the patient. Required (min 3 chars) by Kiorly for clinic cancellations of Kiorly bookings." },
  depositRefundable: { type: ["boolean", "null"], description: "Kiorly Pay refunds automatically when true (KXMPAY02)." },
});

const chargeProps = {
  chargeId: ID,
  appointmentId: ID,
  amount: { type: "string", pattern: "^-?\\d+(\\.\\d{1,2})?$", description: "Decimal string, 2 dp." },
  currency: { type: "string", minLength: 3, maxLength: 3 },
  status: { enum: ["PENDING", "CONFIRMED", "DISPUTED", "REVERSED", "WAIVED", "BILLED"] },
  attendedAt: TS,
  // 1.10.0 (additive): why the charge exists, from the append-only CommissionDecision (CommissionAttributed in the founder's naming).
  decisionRef: ACQ_DECISION_REF,
  origin: ACQ_ORIGIN,
  policyVersion: ACQ_POLICY_VERSION,
  // 1.12.0 (additive, Rev 2.6): reproducible fee basis. A provider-sponsored discount never changes chargeability or attribution.
  feeBasisMinor: { type: "integer", minimum: 0, description: "Fee the Kiorly fee was computed on, before any sponsored discount (additive, 1.12.0; policy SPONSORED_PROMOTION_POLICY.commissionBasis)." },
  sponsoredDiscountMinor: { type: "integer", minimum: 0, description: "Provider-sponsored discount on the booking, informational (additive, 1.12.0)." },
  basisPolicyVersion: { type: "string", minLength: 1, maxLength: 64, description: "Version id of the policy that fixed the basis (additive, 1.12.0)." },
  // 1.13.0 (additive, COM-1 / COM-2): what Kiorly needs to mirror the charge as a claim and to reconcile it with the decision. All optional; Kiorly Clinic already sends them.
  tenantId: { type: "string", minLength: 1, description: "Organisation (Clinic tenant) that owns the charge; the reference Kiorly collects against (additive, 1.13.0)." },
  clinicId: { type: "string", minLength: 1, description: "Clinic of the visit (additive, 1.13.0)." },
  decisionAmount: { type: "string", pattern: "^-?\\d+(\\.\\d{1,2})?$", description: "Amount the append-only commission decision states, decimal string 2 dp; a charge whose amount differs is a reconciliation finding (additive, 1.13.0)." },
  disputeDeadline: { type: "string", format: "date-time", description: "End of the provider's dispute window (additive, 1.13.0)." },
  disputeStatus: { type: ["string", "null"], enum: ["OPEN", "AUTO_APPROVED", "APPROVED", "REJECTED", null], description: "Status of the charge's dispute, null when there is none (additive, 1.13.0)." },
};

/** Each def: type, aliases?, producer, aggregateType, status ('emitted'|'v2-draft'|'kiorly-extra'), description, data schema, example (data + aggregateId), kxNote? */

// ---- 1.21.0 patient identity events (helper; payload shapes mirror the engine builders exactly) ----
const PI_ID = { type: "string", minLength: 1, maxLength: 128 };
const PI_CODE = { type: "string", minLength: 1, maxLength: 64 };
const PI_COUNT = { type: "integer", minimum: 0 };
const PI_ENV = {
  eventVersion: { const: 1, description: "Engine event version (additive, 1.21.0)." },
  tenantId: PI_ID,
  correlationId: PI_ID,
};
const PI_AGG = {
  aggregateType: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
  aggregateId: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
};
const piEvent = (type, producer, aggregateType, aggregateId, description, fields, required, example) => ({
  type, producer, aggregateType, status: "v2-draft", group: "patient-identity",
  description: `${description} (1.21.0, additive). Minimal PII: opaque ids, closed codes, counts and timestamps only; never a name, phone, national id, date of birth, address, e-mail or free text. Consumers look the person up by opaque id through an authorised API.`,
  data: {
    properties: { ...fields, ...PI_ENV, ...PI_AGG },
    required: [...required, "eventVersion", "tenantId", "correlationId"],
    additionalProperties: false,
  },
  example: { aggregateId, data: { ...example, eventVersion: 1, tenantId: "tenant_01JF6P0000", correlationId: "corr_01JF6P0001", aggregateType, aggregateId } },
});
const PI_STR_ARR = { type: "array", items: PI_CODE, maxItems: 64 };
const PATIENT_IDENTITY_EVENTS = [
  piEvent("PatientRegistrationStarted", "kiorly-clinic", "PatientRegistration", "reg_01JF6P1000", "A patient registration (front desk, QR self-registration, kiosk, WhatsApp or voice draft) was started",
    { registrationId: PI_ID, branchId: PI_ID, channel: PI_CODE }, ["registrationId", "branchId", "channel"],
    { registrationId: "reg_01JF6P1000", branchId: "branch_01JF6P2000", channel: "QR_SELF" }),
  piEvent("PatientRegistrationCompleted", "kiorly-clinic", "PatientRegistration", "reg_01JF6P1000", "A patient registration completed and produced a patient identity",
    { registrationId: PI_ID, patientId: PI_ID, level: PI_CODE, channel: PI_CODE }, ["registrationId", "patientId", "level", "channel"],
    { registrationId: "reg_01JF6P1000", patientId: "pat_01JF6P3000", level: "BASIC", channel: "QR_SELF" }),
  piEvent("PatientRegistrationFailed", "kiorly-clinic", "PatientRegistration", "reg_01JF6P1000", "A patient registration failed; closed reason code only",
    { registrationId: PI_ID, reasonCode: PI_CODE }, ["registrationId", "reasonCode"],
    { registrationId: "reg_01JF6P1000", reasonCode: "NID_INVALID" }),
  piEvent("PatientIdentityCreated", "kiorly-clinic", "PatientIdentity", "pat_01JF6P3000", "A new patient identity was created at an identity level",
    { patientId: PI_ID, identityLevel: PI_CODE }, ["patientId", "identityLevel"],
    { patientId: "pat_01JF6P3000", identityLevel: "BASIC" }),
  piEvent("PatientIdentityVerified", "kiorly-clinic", "PatientIdentity", "pat_01JF6P3000", "A patient identity was verified by a method and reached an identity level",
    { patientId: PI_ID, method: PI_CODE, identityLevel: PI_CODE }, ["patientId", "method", "identityLevel"],
    { patientId: "pat_01JF6P3000", method: "NID_CHECKSUM", identityLevel: "VERIFIED" }),
  piEvent("PatientIdentityMatched", "kiorly-clinic", "PatientIdentity", "pat_01JF6P3000", "The identity match engine compared a patient with a candidate and produced an outcome and a score",
    { patientId: PI_ID, candidatePatientId: PI_ID, outcome: PI_CODE, score: { type: "number" } }, ["patientId", "candidatePatientId", "outcome", "score"],
    { patientId: "pat_01JF6P3000", candidatePatientId: "pat_01JF6P3001", outcome: "REVIEW", score: 0.82 }),
  // 1.38.0 (additive, G-P1-07): Kiorly Pharmacy also emits it, when a new customer shares a phone with existing ones (code SHARED_PHONE_NEW_RECORD, for review; flag pharmacy.identity_events, launch-locked); same schema.
  { ...piEvent("PatientIdentityConflictDetected", "kiorly-clinic", "PatientIdentity", "pat_01JF6P3000", "A conflict between two patient identities was detected; closed conflict codes only",
    { patientId: PI_ID, otherPatientId: PI_ID, conflictCodes: PI_STR_ARR }, ["patientId", "otherPatientId", "conflictCodes"],
    { patientId: "pat_01JF6P3000", otherPatientId: "pat_01JF6P3001", conflictCodes: ["NID_MISMATCH"] }), producers: ["kiorly-clinic", "kiorly-pharmacy"] },
  piEvent("PatientProfileUpdated", "kiorly-clinic", "PatientIdentity", "pat_01JF6P3000", "A patient profile was updated; field names only, never values",
    { patientId: PI_ID, changedFields: PI_STR_ARR }, ["patientId", "changedFields"],
    { patientId: "pat_01JF6P3000", changedFields: ["mobile", "address"] }),
  piEvent("PatientRecordLinked", "kiorly-clinic", "PatientIdentity", "pat_01JF6P3000", "A record was linked to a patient identity",
    { patientId: PI_ID, linkedRecordType: PI_CODE, linkedRecordId: PI_ID }, ["patientId", "linkedRecordType", "linkedRecordId"],
    { patientId: "pat_01JF6P3000", linkedRecordType: "APPOINTMENT", linkedRecordId: "appt_01JF6P4000" }),
  // 1.37.0 (additive, G-P1-07): Kiorly Lab also emits it, for a merge a person decided in the Lab registry (flag lab.identity_events, launch-locked); same schema.
  // 1.38.0 (additive, G-P1-07): Kiorly Pharmacy also emits it, for a merge a pharmacist decided (permission customer.merge; flag pharmacy.identity_events, launch-locked).
  { ...piEvent("PatientIdentityMerged", "kiorly-clinic", "PatientIdentity", "pat_01JF6P3000", "Two patient identities were merged into a survivor",
    { survivorPatientId: PI_ID, mergedPatientId: PI_ID, mergeId: PI_ID }, ["survivorPatientId", "mergedPatientId", "mergeId"],
    { survivorPatientId: "pat_01JF6P3000", mergedPatientId: "pat_01JF6P3001", mergeId: "mrg_01JF6P5000" }), producers: ["kiorly-clinic", "kiorly-lab", "kiorly-pharmacy"] },
  piEvent("PatientConsentGranted", "kiorly-clinic", "PatientConsent", "cns_01JF6P6000", "A patient granted a consent for a purpose and scope",
    { patientId: PI_ID, consentId: PI_ID, purposeCode: PI_CODE, scopeCode: PI_CODE }, ["patientId", "consentId", "purposeCode", "scopeCode"],
    { patientId: "pat_01JF6P3000", consentId: "cns_01JF6P6000", purposeCode: "TREATMENT", scopeCode: "CLINIC" }),
  piEvent("PatientConsentRevoked", "kiorly-clinic", "PatientConsent", "cns_01JF6P6000", "A patient revoked a consent",
    { patientId: PI_ID, consentId: PI_ID, purposeCode: PI_CODE }, ["patientId", "consentId", "purposeCode"],
    { patientId: "pat_01JF6P3000", consentId: "cns_01JF6P6000", purposeCode: "TREATMENT" }),
  piEvent("PatientRelationshipCreated", "kiorly-clinic", "PatientIdentity", "pat_01JF6P3000", "A relationship (guardian, dependant, family) between a patient and another person was created",
    { patientId: PI_ID, relatedPersonId: PI_ID, relationshipType: PI_CODE }, ["patientId", "relatedPersonId", "relationshipType"],
    { patientId: "pat_01JF6P3000", relatedPersonId: "pat_01JF6P3002", relationshipType: "GUARDIAN" }),
  piEvent("PatientMigrationCompleted", "kiorly-clinic", "PatientMigration", "mig_01JF6P7000", "A patient data migration run completed; counts only",
    { migrationId: PI_ID, created: PI_COUNT, skipped: PI_COUNT, review: PI_COUNT, conflicts: PI_COUNT, invalid: PI_COUNT }, ["migrationId", "created", "skipped", "review", "conflicts", "invalid"],
    { migrationId: "mig_01JF6P7000", created: 120, skipped: 4, review: 7, conflicts: 2, invalid: 1 }),
  piEvent("HealthPassportRedeemed", "kiorly", "HealthPassport", "jti_01JF6P8000", "A Kiorly health passport token was redeemed by a provider tenant for a purpose",
    { subjectRef: PI_ID, jti: PI_ID, purpose: PI_CODE, providerTenantId: PI_ID }, ["subjectRef", "jti", "purpose", "providerTenantId"],
    { subjectRef: "sub_01JF3Z0001", jti: "jti_01JF6P8000", purpose: "TREATMENT", providerTenantId: "tenant_01JF6P9000" }),
];


// ---- 1.26.0 Radiology and Dental domain events (G-P1-03). Fields mirror kiorly-radiology packages/radiology-domain/src/events.ts and packages/dental-domain/src/events.ts. ----
const RD_ORG = { type: "string", minLength: 1, maxLength: 128, description: "Producing organisation (tenant) id." };
const RD_PKEY = { type: "string", minLength: 1, maxLength: 128, description: "Organisation-local opaque patient key. Not a name, number or contact; resolvable only by an authorised reader of the producing organisation." };
const RD_HASH = { type: "string", pattern: "^[a-f0-9]{64}$" };
const RD_MOD = { enum: ["XR", "US", "CT", "MR", "MG", "DX", "NM", "PT", "FL", "BMD", "OPG", "CBCT", "CEPH", "OTHER"] };
const RD_MINOR = { type: "integer", minimum: 0, description: "Amount in minor units of the organisation's currency." };
const RD_CUR = { type: "string", pattern: "^[A-Z]{3}$" };
const rd = (type, aggregateType, scope, privacy, description, properties, required, example) => ({
  type, producer: type.startsWith("Dental") ? "kiorly-dental" : "kiorly-radiology", aggregateType, status: "v2-draft", group: "radiology-dental", scope, privacy,
  description: `${description} (1.26.0, additive). ${privacy === "NO_PATIENT_REFERENCE" ? "No patient reference." : "Patient appears only as an organisation-local opaque key."} Never names, contacts, findings, notes or free text.`,
  data: { properties: { ...properties, ...AGG }, required, additionalProperties: false },
  example: { aggregateId: example[Object.keys(example)[0]], data: example },
});
const T1 = "2027-03-04T09:00:00.000Z";
const RAD_DENTAL_EVENTS = [
  rd("RadiologyReferralCreated", "RadiologyReferral", "LOCAL", "PSEUDONYMOUS_PATIENT_REF", "A radiology centre recorded a referral (digital, manual or paper intake)",
    { referralId: ID, organizationId: RD_ORG, source: { type: "string", minLength: 1, maxLength: 40 }, patientKey: RD_PKEY }, ["referralId", "organizationId", "source", "patientKey"],
    { referralId: "ref_01JF6A0000", organizationId: "org_01JF5R2000", source: "PAPER", patientKey: "pk_01JF6A0001" }),
  rd("RadiologyReferralVerified", "RadiologyReferral", "CROSS_PRODUCT", "NO_PATIENT_REFERENCE", "The centre verified a referral and recorded its trust level",
    { referralId: ID, organizationId: RD_ORG, trust: { enum: ["DIGITAL_ATTESTED", "MANUALLY_CONFIRMED", "UNVERIFIED_EXTERNAL"] } }, ["referralId", "organizationId", "trust"],
    { referralId: "ref_01JF6A0000", organizationId: "org_01JF5R2000", trust: "DIGITAL_ATTESTED" }),
  rd("RadiologyAppointmentBooked", "RadiologyBooking", "CROSS_PRODUCT", "PSEUDONYMOUS_PATIENT_REF", "An imaging appointment was confirmed",
    { bookingId: ID, organizationId: RD_ORG, branchId: ID, channel: { enum: ["DIRECT", "KIORLY"] }, patientKey: RD_PKEY }, ["bookingId", "organizationId", "branchId", "channel", "patientKey"],
    { bookingId: "bk_01JF6B0000", organizationId: "org_01JF5R2000", branchId: "br_01JF5R2001", channel: "KIORLY", patientKey: "pk_01JF6A0001" }),
  rd("RadiologyPatientCheckedIn", "RadiologyBooking", "LOCAL", "NO_PATIENT_REFERENCE", "The patient checked in for an imaging appointment",
    { bookingId: ID, organizationId: RD_ORG, branchId: ID }, ["bookingId", "organizationId", "branchId"],
    { bookingId: "bk_01JF6B0000", organizationId: "org_01JF5R2000", branchId: "br_01JF5R2001" }),
  rd("RadiologyExaminationStarted", "RadiologyExam", "LOCAL", "NO_PATIENT_REFERENCE", "An imaging examination started on a machine",
    { examId: ID, organizationId: RD_ORG, equipmentId: ID, modality: RD_MOD }, ["examId", "organizationId", "equipmentId", "modality"],
    { examId: "ex_01JF6C0000", organizationId: "org_01JF5R2000", equipmentId: "eq_01JF5R2002", modality: "CT" }),
  rd("RadiologyExaminationCompleted", "RadiologyExam", "CROSS_PRODUCT", "NO_PATIENT_REFERENCE", "An imaging examination was completed (images acquired)",
    { examId: ID, organizationId: RD_ORG, modality: RD_MOD }, ["examId", "organizationId", "modality"],
    { examId: "ex_01JF6C0000", organizationId: "org_01JF5R2000", modality: "CT" }),
  rd("ImagingStudyReceived", "RadiologyExam", "LOCAL", "NO_PATIENT_REFERENCE", "The PACS confirmed the study for an examination; the DICOM Study Instance UID travels only as a SHA-256 hash",
    { examId: ID, organizationId: RD_ORG, studyInstanceUidHash: RD_HASH, instanceCount: { type: "integer", minimum: 0 } }, ["examId", "organizationId", "studyInstanceUidHash", "instanceCount"],
    { examId: "ex_01JF6C0000", organizationId: "org_01JF5R2000", studyInstanceUidHash: "d".repeat(64), instanceCount: 240 }),
  rd("ImagingQualityCheckCompleted", "RadiologyExam", "LOCAL", "NO_PATIENT_REFERENCE", "The technologist recorded the image quality check",
    { examId: ID, organizationId: RD_ORG, result: { enum: ["PASS", "FAIL"] } }, ["examId", "organizationId", "result"],
    { examId: "ex_01JF6C0000", organizationId: "org_01JF5R2000", result: "PASS" }),
  rd("RadiologyReportSigned", "RadiologyReport", "LOCAL", "NO_PATIENT_REFERENCE", "A radiologist signed a report version (sealed content hash only); release is a separate event",
    { reportId: ID, versionNo: { type: "integer", minimum: 1 }, organizationId: RD_ORG, contentHash: RD_HASH }, ["reportId", "versionNo", "organizationId", "contentHash"],
    { reportId: "rp_01JF5R1000", versionNo: 1, organizationId: "org_01JF5R2000", contentHash: "c".repeat(64) }),
  rd("RadiologyReportAmended", "RadiologyReport", "CROSS_PRODUCT", "NO_PATIENT_REFERENCE", "A signed report was amended or received an addendum; the new version supersedes the earlier one and readers must re-fetch",
    { reportId: ID, versionNo: { type: "integer", minimum: 2 }, supersedesVersionNo: { type: "integer", minimum: 1 }, organizationId: RD_ORG }, ["reportId", "versionNo", "supersedesVersionNo", "organizationId"],
    { reportId: "rp_01JF5R1000", versionNo: 2, supersedesVersionNo: 1, organizationId: "org_01JF5R2000" }),
  rd("RadiologyChargeCaptured", "RadiologyExam", "LOCAL", "NO_PATIENT_REFERENCE", "One charge was captured for a completed examination (idempotent per examination; never gates care)",
    { examId: ID, organizationId: RD_ORG, serviceCode: { type: "string", minLength: 1, maxLength: 64 }, amountMinor: RD_MINOR }, ["examId", "organizationId", "serviceCode", "amountMinor"],
    { examId: "ex_01JF6C0000", organizationId: "org_01JF5R2000", serviceCode: "CT-HEAD", amountMinor: 150000 }),
  rd("RadiologyReportShared", "RadiologyReport", "LOCAL", "NO_PATIENT_REFERENCE", "A time-limited share of a released report was created under a recorded consent basis",
    { reportId: ID, versionNo: { type: "integer", minimum: 1 }, organizationId: RD_ORG, audience: { enum: ["PATIENT", "REFERRER", "THIRD_PARTY"] } }, ["reportId", "versionNo", "organizationId", "audience"],
    { reportId: "rp_01JF5R1000", versionNo: 1, organizationId: "org_01JF5R2000", audience: "REFERRER" }),
  rd("CriticalFindingAcknowledged", "RadiologyReport", "CROSS_PRODUCT", "NO_PATIENT_REFERENCE", "A responsible clinician acknowledged a critical imaging finding; escalation stops",
    { findingId: ID, reportId: ID, organizationId: RD_ORG, acknowledgedBy: { type: "string", minLength: 1, maxLength: 128, description: "Staff user id (professional identity, not patient data)." } }, ["findingId", "reportId", "organizationId", "acknowledgedBy"],
    { findingId: "cf_01JF5R3000", reportId: "rp_01JF5R1000", organizationId: "org_01JF5R2000", acknowledgedBy: "usr_01JF5R4000" }),
  rd("DentalExamSigned", "DentalExam", "LOCAL", "PSEUDONYMOUS_PATIENT_REF", "A dentist signed a dental examination (sealed hash only)",
    { examId: ID, chartId: ID, patientRef: RD_PKEY, version: { type: "integer", minimum: 1 }, sealSha256: RD_HASH, signedAt: TS }, ["examId", "chartId", "patientRef", "version", "sealSha256", "signedAt"],
    { examId: "dx_01JF7A0000", chartId: "ch_01JF7A0001", patientRef: "pt_01JF7A0002", version: 1, sealSha256: "e".repeat(64), signedAt: T1 }),
  rd("DentalTreatmentPlanAccepted", "DentalTreatmentPlan", "LOCAL", "PSEUDONYMOUS_PATIENT_REF", "The patient (or guardian) accepted a treatment plan version (digest of the accepted plan only)",
    { planId: ID, patientRef: RD_PKEY, version: { type: "integer", minimum: 1 }, acceptedDigest: RD_HASH, acceptedAt: TS }, ["planId", "patientRef", "version", "acceptedDigest", "acceptedAt"],
    { planId: "tp_01JF7B0000", patientRef: "pt_01JF7A0002", version: 2, acceptedDigest: "f".repeat(64), acceptedAt: T1 }),
  rd("DentalTreatmentItemCompleted", "DentalTreatmentPlan", "LOCAL", "NO_PATIENT_REFERENCE", "A treatment plan item was completed",
    { planId: ID, itemId: ID, procedureCode: { type: "string", minLength: 1, maxLength: 32 }, completedAt: TS }, ["planId", "itemId", "procedureCode", "completedAt"],
    { planId: "tp_01JF7B0000", itemId: "it_01JF7B0001", procedureCode: "D2740", completedAt: T1 }),
  rd("DentalWorkOrderStateChanged", "DentalWorkOrder", "LOCAL", "NO_PATIENT_REFERENCE", "A dental laboratory (prosthetic) work order changed state; not a pathology or Kiorly Lab order",
    { workOrderId: ID, vendorId: ID, state: { type: "string", minLength: 1, maxLength: 32 }, at: TS }, ["workOrderId", "vendorId", "state", "at"],
    { workOrderId: "wo_01JF7C0000", vendorId: "vd_01JF7C0001", state: "SENT", at: T1 }),
  rd("DentalSterilizationRecallRaised", "DentalSterilizationCycle", "LOCAL", "NO_PATIENT_REFERENCE", "A failed sterilization cycle raised a recall over the affected cycles (counts only)",
    { cycleId: ID, sterilizerId: ID, affectedCycles: { type: "array", items: ID, maxItems: 500 }, exposedVisitCount: { type: "integer", minimum: 0 }, at: TS }, ["cycleId", "sterilizerId", "affectedCycles", "exposedVisitCount", "at"],
    { cycleId: "cy_01JF7D0000", sterilizerId: "st_01JF7D0001", affectedCycles: ["cy_01JF7D0000"], exposedVisitCount: 3, at: T1 }),
  rd("DentalImagingRequested", "DentalImagingRequest", "CROSS_PRODUCT", "PSEUDONYMOUS_PATIENT_REF", "A dentist requested imaging (in-clinic capture or a radiology referral)",
    { requestId: ID, patientRef: RD_PKEY, modalityCode: { type: "string", minLength: 1, maxLength: 16, description: "DICOM modality code." }, route: { enum: ["IN_CLINIC", "RADIOLOGY_REFERRAL"] }, at: TS }, ["requestId", "patientRef", "modalityCode", "route", "at"],
    { requestId: "ir_01JF7E0000", patientRef: "pt_01JF7A0002", modalityCode: "PX", route: "RADIOLOGY_REFERRAL", at: T1 }),
  rd("DentalAppointmentStateChanged", "DentalAppointment", "CROSS_PRODUCT", "NO_PATIENT_REFERENCE", "A dental chair appointment changed state",
    { appointmentId: ID, chairId: ID, state: { type: "string", minLength: 1, maxLength: 32 }, start: TS, at: TS }, ["appointmentId", "chairId", "state", "start", "at"],
    { appointmentId: "ap_01JF7F0000", chairId: "chair_01JF7F0001", state: "BOOKED", start: "2027-03-05T10:00:00.000Z", at: T1 }),
  rd("DentalConsentSigned", "DentalConsent", "LOCAL", "PSEUDONYMOUS_PATIENT_REF", "A procedure consent was signed on an approved template version",
    { consentId: ID, patientRef: RD_PKEY, kind: { type: "string", minLength: 1, maxLength: 40 }, templateVersion: { type: "integer", minimum: 1 }, at: TS }, ["consentId", "patientRef", "kind", "templateVersion", "at"],
    { consentId: "cs_01JF7G0000", patientRef: "pt_01JF7A0002", kind: "EXTRACTION", templateVersion: 1, at: T1 }),
  rd("DentalInvoiceIssued", "DentalInvoice", "LOCAL", "PSEUDONYMOUS_PATIENT_REF", "A dental invoice was issued (total only)",
    { invoiceId: ID, patientRef: RD_PKEY, totalMinor: RD_MINOR, currency: RD_CUR, at: TS }, ["invoiceId", "patientRef", "totalMinor", "currency", "at"],
    { invoiceId: "in_01JF7H0000", patientRef: "pt_01JF7A0002", totalMinor: 250000, currency: "EGP", at: T1 }),
  rd("DentalPaymentRecorded", "DentalInvoice", "LOCAL", "NO_PATIENT_REFERENCE", "A receipt or refund was recorded against a dental invoice (idempotent per request key)",
    { invoiceId: ID, receiptId: ID, kind: { enum: ["PAYMENT", "REFUND"] }, amountMinor: RD_MINOR, currency: RD_CUR, at: TS }, ["invoiceId", "receiptId", "kind", "amountMinor", "currency", "at"],
    { invoiceId: "in_01JF7H0000", receiptId: "rc_01JF7H0001", kind: "PAYMENT", amountMinor: 100000, currency: "EGP", at: T1 }),
  rd("DentalPrescriptionIssued", "DentalPrescription", "LOCAL", "PSEUDONYMOUS_PATIENT_REF", "A dental prescription RECORD was issued for print. Not an electronic prescription and not legally valid by itself; controlled medicines are never issued",
    { prescriptionId: ID, patientRef: RD_PKEY, at: TS }, ["prescriptionId", "patientRef", "at"],
    { prescriptionId: "rx_01JF7J0000", patientRef: "pt_01JF7A0002", at: T1 }),
];

// ---- 1.28.0 single communication layer (ADR-101, additive). Opaque ids, closed codes and times only: no address, no name, no text, no rendered body. ----
import { ERX_TRUST_EVENTS } from "./erx-trust-defs.mjs";
import { WALLET_ISSUANCE_EVENTS } from "./wallet-issuance-defs.mjs";
import { ACCOUNTING_PERIOD_EVENTS } from "./accounting-period-defs.mjs";
import { PAY_RECOVERY_EVENTS } from "./pay-recovery-defs.mjs";
import { COMMS_CHANNELS, COMMS_PURPOSES, COMMS_FAILURE_CODES, COMMS_RECIPIENT_KINDS, COMMS_CONSENT_BASES, COMMS_DEEP_LINK_KINDS, COMMS_OPT_OUT_SOURCES, COMMS_OPT_OUT_SCOPES } from "./comms-defs.mjs";
const CM_ID = { type: "string", minLength: 1, maxLength: 128 };
const CM_IDEM = { type: "string", minLength: 8, maxLength: 128, pattern: "^[A-Za-z0-9._:-]+$" };
const CM_PURPOSE = { enum: COMMS_PURPOSES.map((p) => p.code) };
const CM_CHANNEL = { enum: COMMS_CHANNELS };
const CM_ENV = { eventVersion: { const: 1 }, correlationId: { type: "string", maxLength: 128 } };
const CM_AGG = {
  aggregateType: { type: "string", description: "Mirrors the envelope field." },
  aggregateId: { type: "string", description: "Mirrors the envelope field." },
};
/** Variables allowed on the ASYNC path: typed values that identify no person (time, organisation, link token). Person-identifying greetings are resolved by the hub from the contact lookup. */
const CM_VARS = {
  type: "object", maxProperties: 20,
  propertyNames: { pattern: "^[a-zA-Z][a-zA-Z0-9_]{0,39}$", not: { pattern: "([Nn]ame|[Pp]hone|[Ee]mail|[Aa]ddress|[Dd]iagnos|[Rr]esult|[Ff]inding|[Mm]edication|[Dd]rug|[Nn]otes?|[Tt]ext|[Bb]ody)" } },
  additionalProperties: { anyOf: [{ type: "string", maxLength: 120 }, { type: "number" }] },
  description: "Typed template values that identify no person: dates, times, the organisation's public name key, amounts, opaque link tokens. Keys that look personal or clinical are refused by the schema.",
};
const cmEvent = (type, producer, aggregateType, description, properties, required, example) => ({
  type, producer, aggregateType, status: "v2-draft", group: "communications",
  description: `${description} (1.28.0, additive, ADR-101). Opaque ids, closed codes and times only; never a phone number, e-mail address, device token, name, rendered text or clinical content. Idempotent on eventId.`,
  data: { properties: { ...properties, ...CM_ENV, ...CM_AGG }, required: [...required, "eventVersion"], additionalProperties: false },
  example: { aggregateId: example.communicationId ?? example.idempotencyKey ?? "cpref_01JF9C0001", data: { ...example, eventVersion: 1, correlationId: "corr_01JF9C0000", aggregateType, aggregateId: example.communicationId ?? example.idempotencyKey ?? "cpref_01JF9C0001" } },
});
const COMMS_EVENTS = [
  cmEvent("CommunicationRequested", "kiorly-products", "CommunicationRequest",
    "A product asks the Kiorly hub to send one communication, through its transactional outbox (asynchronous alternative to POST /comms/v1/requests; any Kiorly product may produce it). The hub fetches contact points by contactRef through the product's signed recipient lookup, so the event itself carries none. SAFETY_ALERT must not use this path alone: the product keeps its local in-app/staff-dashboard alert",
    { idempotencyKey: CM_IDEM, orgId: CM_ID, branchId: CM_ID, market: { type: "string", pattern: "^[A-Z]{2}$" }, purpose: CM_PURPOSE, templateKey: { type: "string", pattern: "^[a-z][a-z0-9_]*(\\.[a-z0-9_]+){1,4}$", maxLength: 120 }, templateVersion: { type: "integer", minimum: 1 }, locale: { enum: ["ar", "en", "fr", "es"] },
      recipientRef: CM_ID, recipientKind: { enum: COMMS_RECIPIENT_KINDS }, subjectRef: CM_ID, contactRef: CM_ID, variables: CM_VARS, consentBasis: { enum: COMMS_CONSENT_BASES }, consentRef: { type: "string", maxLength: 128 },
      channels: { type: "array", items: CM_CHANNEL, minItems: 1, maxItems: 4, uniqueItems: true }, notBefore: { type: "string", format: "date-time" }, expiresAt: { type: "string", format: "date-time" },
      dedupeKey: { type: "string", maxLength: 128 }, dedupeWindowSeconds: { type: "integer", minimum: 60, maximum: 604800 }, deepLinkKind: { enum: COMMS_DEEP_LINK_KINDS }, deepLinkRef: { type: "string", maxLength: 128 }, dryRun: { type: "boolean" } },
    ["idempotencyKey", "orgId", "purpose", "templateKey", "recipientRef", "recipientKind", "consentBasis"],
    { idempotencyKey: "lab_ord_01JF9C:result_ready", orgId: "org_01JF9B0000", purpose: "RESULT_READY", templateKey: "lab.result_ready", locale: "ar", recipientRef: "pat_01JF9B0001", recipientKind: "PATIENT", contactRef: "pat_01JF9B0001", variables: { readyAt: "2027-03-04T09:00:00.000Z", linkToken: "lt_8f2c" }, consentBasis: "TRANSACTIONAL", deepLinkKind: "RESULT", deepLinkRef: "rep_01JF9B0002" }),
  cmEvent("CommunicationDelivered", "kiorly", "Communication",
    "The hub has a delivery receipt for a communication on some channel (the first DELIVERED wins; later receipts are ignored). Sent to the requesting product only",
    { communicationId: CM_ID, idempotencyKey: CM_IDEM, orgId: CM_ID, recipientRef: CM_ID, purpose: CM_PURPOSE, channel: CM_CHANNEL, attemptNo: { type: "integer", minimum: 1 }, fallbackUsed: { type: "boolean", description: "True when an earlier channel in the chain failed or was skipped." }, deliveredAt: { type: "string", format: "date-time" } },
    ["communicationId", "idempotencyKey", "orgId", "purpose", "channel", "deliveredAt"],
    { communicationId: "cm_01JF9C1000", idempotencyKey: "appt_01JF9B:reminder:24h", orgId: "org_01JF9B0000", recipientRef: "pat_01JF9B0001", purpose: "APPOINTMENT_REMINDER", channel: "WHATSAPP", attemptNo: 1, fallbackUsed: false, deliveredAt: "2027-03-04T09:12:40.000Z" }),
  cmEvent("CommunicationRead", "kiorly", "Communication",
    "The channel reported the communication as read (WhatsApp read receipt, push opened, e-mail open where tracked). Optional signal, never relied on for safety",
    { communicationId: CM_ID, idempotencyKey: CM_IDEM, orgId: CM_ID, recipientRef: CM_ID, purpose: CM_PURPOSE, channel: CM_CHANNEL, readAt: { type: "string", format: "date-time" } },
    ["communicationId", "idempotencyKey", "orgId", "purpose", "channel", "readAt"],
    { communicationId: "cm_01JF9C1000", idempotencyKey: "appt_01JF9B:reminder:24h", orgId: "org_01JF9B0000", recipientRef: "pat_01JF9B0001", purpose: "APPOINTMENT_REMINDER", channel: "WHATSAPP", readAt: "2027-03-04T09:20:00.000Z" }),
  cmEvent("CommunicationFailed", "kiorly", "Communication",
    "The communication ended without delivery: every channel in the chain failed or was skipped, it expired, was cancelled, or was refused by consent or suppression. Final. For SAFETY_ALERT the product's own escalation continues regardless",
    { communicationId: CM_ID, idempotencyKey: CM_IDEM, orgId: CM_ID, recipientRef: CM_ID, purpose: CM_PURPOSE, failureCode: { enum: COMMS_FAILURE_CODES }, channelsTried: { type: "array", items: CM_CHANNEL, maxItems: 4 }, lastChannel: CM_CHANNEL,
      resubmittable: { type: "boolean", description: "True when the product may try again with a NEW idempotency key (transient exhaustion), false for consent, suppression, template or address problems." },
      deadDeviceRefs: { type: "array", items: CM_ID, maxItems: 10, description: "Product deviceRefs whose push token the provider declared dead; the product revokes them." }, deadSubscriptionRefs: { type: "array", items: CM_ID, maxItems: 10, description: "Product subscriptionRefs whose browser Web Push subscription the push service declared gone (404/410); the product deletes them (1.40.0, additive)." }, failedAt: { type: "string", format: "date-time" } },
    ["communicationId", "idempotencyKey", "orgId", "purpose", "failureCode", "failedAt"],
    { communicationId: "cm_01JF9C2000", idempotencyKey: "crit_01JF9B:alert:1", orgId: "org_01JF9B0000", recipientRef: "usr_01JF9B0009", purpose: "SAFETY_ALERT", failureCode: "ALL_CHANNELS_FAILED", channelsTried: ["PUSH", "SMS", "WHATSAPP"], lastChannel: "WHATSAPP", resubmittable: true, deadDeviceRefs: ["dev_01JF9B0003"], failedAt: "2027-03-04T09:15:00.000Z" }),
  cmEvent("CommunicationOptOutRecorded", "kiorly", "CommunicationPreference",
    "The hub recorded an opt-out it captured itself (STOP keyword, one-click unsubscribe, hard bounce, complaint) or lifted one. Sent to every product that has messaged this recipient for the organisation so the consent owner (E19) records it too. The address is never in the event: products match by recipientRef",
    { orgId: CM_ID, market: { type: "string", pattern: "^[A-Z]{2}$" }, recipientRef: CM_ID, communicationId: CM_ID, channel: { enum: [...COMMS_CHANNELS, "ALL"] }, scope: { enum: COMMS_OPT_OUT_SCOPES }, source: { enum: COMMS_OPT_OUT_SOURCES }, lifted: { type: "boolean" }, recordedAt: { type: "string", format: "date-time" } },
    ["channel", "scope", "source", "recordedAt"],
    { orgId: "org_01JF9B0000", market: "EG", recipientRef: "pat_01JF9B0001", communicationId: "cm_01JF9C1000", channel: "WHATSAPP", scope: "ALL_NON_ESSENTIAL", source: "STOP_KEYWORD", lifted: false, recordedAt: "2027-03-04T10:00:00.000Z" }),
];

// ---- 1.72.0 provider onboarding lifecycle (OB-05, mandate section 31; additive). Producer Kiorly (the provider application and marketplace listing live
// there); products emit ProviderCredentialStatusChanged for their staff credentials too. Ids, codes and dates only: no names, licence numbers, national ids
// or documents. Every event carries correlationId (one onboarding journey) and causationId (the event or request that caused it). The Clinic-specific
// ProviderVerificationDecided / ProviderVerificationUpdateRequested stay as they are; these are the cross-product lifecycle events.
const PO_STATUSES = ["DRAFT", "AWAITING_SUBMISSION", "SUBMITTED", "AWAITING_DOCUMENTS", "DOCUMENTS_PROCESSING", "AWAITING_VERIFICATION", "VERIFICATION_IN_PROGRESS", "AWAITING_PROVIDER_ACTION", "AWAITING_MANUAL_REVIEW", "AWAITING_AGREEMENT", "AWAITING_PAYMENT", "PROVISIONING", "CONFIGURATION_IN_PROGRESS", "AWAITING_READINESS", "READY_FOR_ACTIVATION", "ACTIVATED", "RESTRICTED", "REJECTED", "SUSPENDED", "WITHDRAWN", "EXPIRED"];
const PO_TRACE = {
  eventVersion: { const: 1 },
  correlationId: { type: "string", minLength: 1, maxLength: 128, description: "One onboarding journey (the application id or the request that started it); identical across every event of the journey." },
  causationId: { type: "string", minLength: 1, maxLength: 128, description: "eventId or request id that caused this event, when known." },
  actor: { type: "object", additionalProperties: false, required: ["type"], properties: { type: { enum: ["SYSTEM", "OPS", "PARTNER", "PRODUCT"] }, ref: { type: "string", minLength: 1, maxLength: 128, description: "Opaque staff or system reference; never a name." } } },
};
const PO_SCOPE = { type: "object", additionalProperties: false, required: ["level", "ref"], properties: { level: { enum: ["ORGANISATION", "FACILITY", "SERVICE", "PROFESSIONAL"] }, ref: { type: "string", minLength: 1, maxLength: 128 } } };
const PROVIDER_ONBOARDING_EVENTS = [
  { type: "ProviderApplicationStatusChanged", aggregateType: "ProviderApplication",
    desc: "A provider application moved between engine states (submitted, waiting for documents, manual review, ready for activation, activated, rejected, expired...).",
    props: { applicationId: ID, market: MARKET, verticals: { type: "array", minItems: 1, items: { enum: ["CLINIC", "NURSE", "PHYSIO", "PHARMACY", "LAB", "RADIOLOGY", "DENTAL"] } }, from: { enum: PO_STATUSES }, to: { enum: PO_STATUSES },
      reasonCode: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,60}$" }, verificationMode: { enum: ["FIXTURE", "SIMULATED", "PRODUCTION"] }, policyPackVersion: { type: "string", maxLength: 255 }, parentApplicationId: ID, at: TS },
    req: ["applicationId", "market", "to", "verificationMode", "at"],
    ex: { applicationId: "pap_01JG2A0001", market: "EG", verticals: ["PHARMACY"], from: "SUBMITTED", to: "AWAITING_MANUAL_REVIEW", reasonCode: "FIXTURE_VERIFICATION", verificationMode: "FIXTURE", policyPackVersion: "eg-provider-onboarding-1.0.0", at: "2027-03-04T09:12:44.000Z" } },
  { type: "ProviderCredentialStatusChanged", aggregateType: "ProviderCredential",
    desc: "A credential of a professional, facility or legal entity changed state: VERIFIED by a person, EXPIRING (renewal window open), EXPIRED, REVOKED or REJECTED. EXPIRED and REVOKED restrict only the listings the credential backs (OB-18); nothing re-activates by itself.",
    props: { evidenceId: ID, subjectType: { enum: ["PROFESSIONAL", "FACILITY", "LEGAL_ENTITY"] }, subjectRef: ID, orgRef: ID, product: { enum: ["CLINIC", "NURSE", "PHARMACY", "LAB", "RADIOLOGY", "DENTAL", "KIORLY"] },
      credentialKind: { enum: ["PROFESSIONAL_LICENCE", "SYNDICATE_REGISTRATION", "SPECIALTY_CERTIFICATE", "RADIATION_SAFETY", "FACILITY_LICENCE", "COMMERCIAL_REGISTRATION", "OTHER"] },
      status: { enum: ["VERIFIED", "EXPIRING", "EXPIRED", "REVOKED", "REJECTED"] }, validUntil: { type: "string", format: "date" }, verificationSource: { enum: ["FIXTURE", "SIMULATED", "PRODUCTION", "HUMAN"] }, at: TS },
    req: ["evidenceId", "subjectType", "subjectRef", "credentialKind", "status", "verificationSource", "at"],
    ex: { evidenceId: "cev_01JG2A0002", subjectType: "PROFESSIONAL", subjectRef: "pro_01JG2A0003", orgRef: "org_01JG2A0004", product: "PHARMACY", credentialKind: "SYNDICATE_REGISTRATION", status: "EXPIRED", validUntil: "2027-03-01", verificationSource: "HUMAN", at: "2027-03-02T00:00:05.000Z" } },
  { type: "ProviderActivationChanged", aggregateType: "ProviderActivation",
    desc: "An activation gate opened or closed for one scope (organisation, facility, service or professional): partial activation and restriction. A gate opens only when the engine says so with production or human verification; FIXTURE and SIMULATED never open MARKETPLACE_PARTICIPATION or REGULATED_CLINICAL.",
    props: { applicationId: ID, scope: PO_SCOPE, gate: { enum: ["SOFTWARE_SUBSCRIPTION", "MARKETPLACE_PARTICIPATION", "PAYMENT_ACCEPTANCE", "PAYOUT_ELIGIBILITY", "REGULATED_CLINICAL"] },
      state: { enum: ["ACTIVE", "RESTRICTED", "SUSPENDED", "INACTIVE"] }, reasonCodes: { type: "array", maxItems: 20, items: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,60}$" } }, approvedBy: { type: "array", maxItems: 2, items: ID, description: "Two-person approval references when the policy requires it." }, at: TS },
    req: ["applicationId", "scope", "gate", "state", "at"],
    ex: { applicationId: "pap_01JG2A0001", scope: { level: "FACILITY", ref: "fac_01JG2A0005" }, gate: "MARKETPLACE_PARTICIPATION", state: "RESTRICTED", reasonCodes: ["CREDENTIAL_EXPIRED"], at: "2027-03-02T00:00:06.000Z" } },
].map(({ type, aggregateType, desc, props, req, ex }) => ({
  type, producer: "kiorly", producers: type === "ProviderCredentialStatusChanged" ? ["kiorly", "kiorly-clinic", "kiorly-pharmacy", "kiorly-lab", "kiorly-radiology", "kiorly-dental"] : undefined,
  aggregateType, status: "v2-draft", privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT",
  description: `${desc} Additive in 1.72.0 (provider onboarding, OB-05).`,
  data: { properties: { ...props, ...PO_TRACE, ...AGG }, required: [...req, "eventVersion", "correlationId"] },
  example: { aggregateId: ex.applicationId ?? ex.evidenceId, data: { ...ex, eventVersion: 1, correlationId: "pap_01JG2A0001", causationId: "req_01JG2A0009", actor: { type: "OPS", ref: "ops_01JG2A0010" }, aggregateType, aggregateId: ex.applicationId ?? ex.evidenceId } },
})).map((e) => (e.producers ? e : (({ producers, ...r }) => r)(e)));

export const EVENTS = [
  {
    type: "APPOINTMENT_CONFIRMED", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Appointment became CONFIRMED (auto-confirm, staff confirm, WhatsApp confirm, waitlist autofill). Ordered per appointment aggregate.",
    data: apptBase("CONFIRMED"),
    example: { aggregateId: "apt_01JF3Z8Q0K", data: apptExample("CONFIRMED", "SCHEDULED") },
  },
  {
    type: "RESCHEDULED", aliases: ["APPOINTMENT_RESCHEDULED"], file: "APPOINTMENT_RESCHEDULED", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Appointment start time changed. Kiorly emits the type string RESCHEDULED (KX-09 names it APPOINTMENT_RESCHEDULED; both are accepted by validateEvent).",
    data: {
      properties: { appointmentId: ID, clinicId: ID, startsAt: TS, ...AGG, endsAt: TS, externalReference: NSTR },
      required: ["appointmentId", "clinicId", "startsAt"],
    },
    example: { aggregateId: "apt_01JF3Z8Q0K", data: { appointmentId: "apt_01JF3Z8Q0K", clinicId: "clinic_01JF3Z7ZZZ", startsAt: "2027-03-05T10:30:00.000Z", aggregateType: "Appointment", aggregateId: "apt_01JF3Z8Q0K" } },
  },
  {
    type: "CANCELLED_BY_CLINIC", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Appointment CANCELLED by clinic staff or by the system (e.g. MARKETPLACE_BOOKING_CONFIRM_TIMEOUT; cancelledBy=SYSTEM). Reason/refund metadata are present for clinic-initiated cancellations.",
    data: apptBase("CANCELLED", cancelProps(["CLINIC", "SYSTEM"])),
    example: { aggregateId: "apt_01JF3Z8Q0K", data: apptExample("CANCELLED", "CONFIRMED", { cancelledBy: "CLINIC", cancellationReason: "Doctor unavailable", depositRefundable: true }) },
  },
  {
    type: "CANCELLED_BY_PATIENT", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Appointment CANCELLED by the patient (Kiorly or Kiorly). depositRefundable reflects the cancellation-window policy.",
    data: apptBase("CANCELLED", cancelProps(["PATIENT"])),
    example: { aggregateId: "apt_01JF3Z8Q0K", data: apptExample("CANCELLED", "CONFIRMED", { cancelledBy: "PATIENT", cancellationReason: "Cannot attend", depositRefundable: false }) },
  },
  {
    type: "CHECKED_IN", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Patient checked in at the clinic. Drives commission charge PENDING (Kiorly-side).",
    data: (() => {
      const d = apptBase("CHECKED_IN");
      d.properties.checkedInAt = { ...TS, description: "Optional (1.13.0): when the front desk checked the patient in. A time only; used by Kiorly fraud rules (short visit), never for a fee." };
      return d;
    })(),
    example: { aggregateId: "apt_01JF3Z8Q0K", data: apptExample("CHECKED_IN", "CONFIRMED") },
  },
  {
    type: "CHECK_IN_REVERTED", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Check-in undone (previous status CHECKED_IN, next status neither CHECKED_IN nor COMPLETED).",
    data: (() => {
      const d = apptBase(null);
      d.properties.previousStatus = { const: "CHECKED_IN" };
      d.properties.nextStatus = { enum: ["SCHEDULED", "CONFIRMED", "CANCELLED", "NO_SHOW"] };
      return d;
    })(),
    example: { aggregateId: "apt_01JF3Z8Q0K", data: apptExample("CONFIRMED", "CHECKED_IN") },
  },
  {
    type: "COMPLETED", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Visit completed. Drives commission confirmation and review eligibility.",
    data: (() => {
      const d = apptBase("COMPLETED");
      d.properties.checkedInAt = { ...TS, description: "Optional (1.13.0): when the patient was checked in (absent when the visit was completed without a check-in)." };
      d.properties.completedAt = { ...TS, description: "Optional (1.13.0): when the visit was completed. With checkedInAt it gives the visit length for the Kiorly short-visit fraud rule; a time only, never a fee input." };
      return d;
    })(),
    example: { aggregateId: "apt_01JF3Z8Q0K", data: apptExample("COMPLETED", "CHECKED_IN") },
  },
  {
    type: "NO_SHOW", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Patient did not attend. Kiorly forfeits the deposit per policy.",
    data: apptBase("NO_SHOW"),
    example: { aggregateId: "apt_01JF3Z8Q0K", data: apptExample("NO_SHOW", "CONFIRMED") },
  },
  {
    type: "SLOTS_CHANGED", producer: "kiorly-clinic", aggregateType: "Clinic", status: "emitted",
    description: "Slot availability changed for a clinician. Cache invalidation only. Kiorly sets aggregateType=Clinic and aggregateId=clinicianId.",
    data: { properties: { clinicId: ID, clinicianId: ID, reason: S, at: TS, ...AGG }, required: ["clinicId", "clinicianId", "reason", "at"] },
    example: { aggregateType: "Clinic", aggregateId: "clin_01JF3Z7AAA", data: { clinicId: "clinic_01JF3Z7ZZZ", clinicianId: "clin_01JF3Z7AAA", reason: "appointment_created", at: "2027-03-04T09:12:44.000Z" } },
  },
  {
    type: "PROVIDER_PROFILE_UPDATED", producer: "kiorly-clinic", aggregateType: "MarketplaceListing", status: "emitted",
    description: "Published provider profile changed. Kiorly reindexes search.",
    data: {
      properties: {
        listingId: ID, clinicId: ID, clinicianId: ID, status: LISTING_STATUS,
        completenessPercent: { type: "number", minimum: 0, maximum: 100 }, updatedAt: TS,
        provider: { type: "object", description: "Published provider profile (see provider-profile-schema in Kiorly)." },
        clinic: { type: "object", description: "Published clinic profile." },
        widgetOrigins: { type: "array", maxItems: 10, uniqueItems: true, items: { type: "string", pattern: "^https://[a-z0-9.-]+(:[0-9]{1,5})?$", maxLength: 255 }, description: "Exact https origins the organisation allows to embed the Kiorly booking widget (no wildcard, at most 10). Additive in 1.10.0; absent = none." }, ...AGG,
      },
      required: ["listingId", "clinicId", "clinicianId", "status", "completenessPercent", "updatedAt", "provider", "clinic"],
    },
    example: { aggregateId: "lst_01JF3Z7BBB", data: { listingId: "lst_01JF3Z7BBB", clinicId: "clinic_01JF3Z7ZZZ", clinicianId: "clin_01JF3Z7AAA", status: "LIVE", completenessPercent: 92, updatedAt: "2027-03-04T09:00:00.000Z", provider: { displayName: "Dr. Amira Hassan" }, clinic: { name: "Nile Clinic" }, aggregateType: "MarketplaceListing", aggregateId: "lst_01JF3Z7BBB" } },
  },
  {
    type: "LISTING_STATUS_CHANGED", producer: "kiorly-clinic", aggregateType: "MarketplaceListing", status: "emitted",
    description: "Listing moved between DRAFT / PENDING_VERIFICATION / LIVE / PAUSED. Kiorly hides listings that are not LIVE.",
    data: { properties: { listingId: ID, clinicId: ID, clinicianId: ID, previousStatus: LISTING_STATUS, nextStatus: LISTING_STATUS, ...AGG }, required: ["listingId", "clinicId", "clinicianId", "previousStatus", "nextStatus"] },
    example: { aggregateId: "lst_01JF3Z7BBB", data: { listingId: "lst_01JF3Z7BBB", clinicId: "clinic_01JF3Z7ZZZ", clinicianId: "clin_01JF3Z7AAA", previousStatus: "LIVE", nextStatus: "PAUSED", aggregateType: "MarketplaceListing", aggregateId: "lst_01JF3Z7BBB" } },
  },
  {
    type: "COMMISSION_CHARGE_CREATED", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Commission charge created for an attended Kiorly-channel visit. Reporting only (Kiorly decides attendance). Aggregate is the appointment (unique per appointment).",
    data: { properties: { ...chargeProps, ...AGG }, required: ["chargeId", "appointmentId", "amount", "currency", "status", "attendedAt"] },
    example: { aggregateId: "apt_01JF3Z8Q0K", data: { chargeId: "chg_01JF3Z9AAA", appointmentId: "apt_01JF3Z8Q0K", amount: "75.00", currency: "EGP", status: "PENDING", attendedAt: "2027-03-05T10:45:00.000Z", aggregateType: "Appointment", aggregateId: "apt_01JF3Z8Q0K" } },
  },
  {
    type: "COMMISSION_CHARGE_REVERSED", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Commission charge reversed (check-in reverted, dispute upheld, etc.).",
    data: { properties: { ...chargeProps, reason: S, ...AGG }, required: ["chargeId", "appointmentId", "amount", "currency", "status", "attendedAt", "reason"] },
    example: { aggregateId: "apt_01JF3Z8Q0K", data: { chargeId: "chg_01JF3Z9AAA", appointmentId: "apt_01JF3Z8Q0K", amount: "75.00", currency: "EGP", status: "REVERSED", attendedAt: "2027-03-05T10:45:00.000Z", reason: "check_in_reverted", aggregateType: "Appointment", aggregateId: "apt_01JF3Z8Q0K" } },
  },
  {
    type: "COMMISSION_CHARGE_STATUS_CHANGED", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "A commission charge changed status (confirmed, disputed, dispute rejected). Kiorly mirrors it as a claim, idempotently and in time order (an event older than the newest applied one is ignored). The Clinic stays the system of record for the charge and the decision; Kiorly's collection ledger follows this event. Additive in 1.13.0 (the Clinic has emitted it since COM-1).",
    data: { properties: { ...chargeProps, confirmedAt: { type: ["string", "null"], format: "date-time", description: "When the charge was confirmed; null while it is not." }, ...AGG }, required: ["chargeId", "appointmentId", "amount", "currency", "status", "attendedAt"] },
    example: { aggregateId: "apt_01JF3Z8Q0K", data: { chargeId: "chg_01JF3Z9AAA", appointmentId: "apt_01JF3Z8Q0K", tenantId: "ten_01JF3Z7AAA", clinicId: "clinic_01JF3Z7ZZZ", amount: "75.00", decisionAmount: "75.00", currency: "EGP", status: "CONFIRMED", attendedAt: "2027-03-05T10:45:00.000Z", confirmedAt: "2027-03-05T12:45:00.000Z", disputeDeadline: "2027-03-12T10:45:00.000Z", disputeStatus: null, aggregateType: "Appointment", aggregateId: "apt_01JF3Z8Q0K" } },
  },
  {
    type: "REVIEW_INVITATION_ELIGIBLE", producer: "kiorly-clinic", aggregateType: "Appointment", status: "emitted",
    description: "Completed Kiorly-channel visit is eligible for a verified-review invitation.",
    data: { properties: { appointmentId: ID, clinicId: ID, bookingSource: BOOKING_SOURCE, ...AGG }, required: ["appointmentId", "clinicId", "bookingSource"] },
    example: { aggregateId: "apt_01JF3Z8Q0K", data: { appointmentId: "apt_01JF3Z8Q0K", clinicId: "clinic_01JF3Z7ZZZ", bookingSource: "KIORLY_MARKETPLACE", aggregateType: "Appointment", aggregateId: "apt_01JF3Z8Q0K" } },
  },
  {
    type: "REVIEW_REPLY_POSTED", producer: "kiorly-clinic", aggregateType: "KiorlyReview", status: "emitted",
    description: "Clinic replied to a verified review.",
    data: { properties: { kiorlyReviewId: ID, clinicId: ID, replyText: S, repliedAt: TS, ...AGG }, required: ["kiorlyReviewId", "clinicId", "replyText", "repliedAt"] },
    example: { aggregateId: "rv_01JF3ZAAAA", data: { kiorlyReviewId: "kx_rv_01JF3ZABCD", clinicId: "clinic_01JF3Z7ZZZ", replyText: "Thank you for your feedback.", repliedAt: "2027-03-08T12:00:00.000Z", aggregateType: "KiorlyReview", aggregateId: "rv_01JF3ZAAAA" } },
  },
  // ---- Emitted by Kiorly today but absent from KX-09 §04 ----
  {
    type: "MARKETPLACE_BOOKING_CONFIRM_TIMEOUT", producer: "kiorly-clinic", aggregateType: "Appointment", status: "kiorly-extra",
    description: "A PENDING marketplace booking was not confirmed by the clinic in time and was auto-cancelled (KXMBK06). Emitted in addition to CANCELLED_BY_CLINIC. Not in KX-09 §04.",
    data: { properties: { appointmentId: ID, clinicId: ID, externalReference: NSTR, platformIntegrationClientId: { type: ["string", "null"] }, ...AGG }, required: ["appointmentId", "clinicId"] },
    example: { aggregateId: "apt_01JF3Z8Q0K", data: { appointmentId: "apt_01JF3Z8Q0K", clinicId: "clinic_01JF3Z7ZZZ", externalReference: "kx_bk_01JF3Z8P2M", platformIntegrationClientId: "pic_01", aggregateType: "Appointment", aggregateId: "apt_01JF3Z8Q0K" } },
  },
  {
    type: "VISIT_SUMMARY_SHARED", producer: "kiorly-clinic", aggregateType: "Encounter", aggregateTypeAlt: ["Record"], status: "kiorly-extra",
    description: "Signed visit summary pushed to the Kiorly record vault after patient consent (KX-11). Not in KX-09 §04. Contains clinical content: never log it.",
    data: {
      properties: {
        patientId: ID, scope: { const: "VISIT_SUMMARY" },
        summary: { type: "object", properties: { encounterId: ID, clinicId: ID, signedAt: TS, soap: { type: "object", properties: { chiefComplaint: NSTR, subjective: NSTR, objective: NSTR, assessment: NSTR, plan: NSTR } } }, required: ["encounterId", "clinicId", "signedAt", "soap"] },
        signature: { type: "string", description: "hex HMAC-SHA256 over JSON.stringify(summary) with KIORLY_RECORD_SHARE_HMAC_SECRET." },
        followUp: { type: "object", description: "Optional follow-up hint (additive, 1.12.0), beside `summary` so the signature over `summary` is unchanged. The interval only; never a diagnosis.", properties: { intervalDays: { type: "integer", minimum: 1, maximum: 730 } }, required: ["intervalDays"] }, ...AGG,
      },
      required: ["patientId", "scope", "summary", "signature"],
    },
    example: { aggregateId: "enc_01JF3ZB000", data: { patientId: "pat_01JF3Z0000", scope: "VISIT_SUMMARY", summary: { encounterId: "enc_01JF3ZB000", clinicId: "clinic_01JF3Z7ZZZ", signedAt: "2027-03-05T11:10:00.000Z", soap: { chiefComplaint: "Cough", subjective: null, objective: null, assessment: null, plan: null } }, signature: "0".repeat(64), aggregateType: "Encounter", aggregateId: "enc_01JF3ZB000" } },
  },
  {
    type: "PRESCRIPTION_SHARED", producer: "kiorly-clinic", aggregateType: "Encounter", aggregateTypeAlt: ["Record"], status: "kiorly-extra",
    description: "Prescription of a signed encounter shared with the patient app after consent. Not in KX-09 §04.",
    data: { properties: { patientId: ID, scope: { const: "PRESCRIPTIONS" }, encounterId: ID, clinicId: ID, signedAt: TS, appointmentId: { ...ID, description: "Optional (1.13.0): the Clinic appointment of the visit the prescription was written in. Kiorly uses it to link a downstream pharmacy order to the visit; absent = Kiorly infers the visit (same patient and clinic, attended, within 7 days). An id only, never clinical content." }, items: { type: "array", maxItems: 50, description: "Optional structured Rx lines (additive, 1.12.0); the signed PDF stays the legal document. 1.15.0 adds the optional strength, form, route, quantity, quantityUnit, refills and quantitySource: when `quantity` is absent the issuer did not state one and consumers must not invent it.", items: { type: "object", properties: { name: { type: "string", maxLength: 200 }, dose: { type: "string", maxLength: 100 }, frequency: { type: "string", maxLength: 100 }, durationDays: { type: "integer", minimum: 1, maximum: 3650 }, activeIngredient: { type: "string", maxLength: 200 }, strength: { type: "string", maxLength: 100 }, form: { type: "string", maxLength: 100 }, route: { type: "string", maxLength: 100 }, quantity: { type: "number", exclusiveMinimum: 0, description: "Units to dispense as written by the prescriber or derived from dose, frequency and duration (see quantitySource)." }, quantityUnit: { type: "string", maxLength: 40 }, refills: { type: "integer", minimum: 0, maximum: 24 }, quantitySource: { enum: ["PRESCRIBER", "DERIVED", "UNSPECIFIED"] } }, required: ["name"] } }, validUntil: { ...TS, description: "Optional (1.15.0): last instant the prescription may be dispensed, set by the issuer or its market policy." }, validityDays: { type: "integer", minimum: 1, maximum: 3650, description: "Optional (1.15.0): validity length counted from signedAt, when the issuer states days instead of a date." }, prescriber: PRESCRIBER, pdf: { type: "object", description: "Signed expiring public link to the Rx PDF (additive, 1.1.0); fetch it into the patient vault before expiresAt.", properties: { url: { type: "string", format: "uri" }, expiresAt: TS }, required: ["url", "expiresAt"] }, ...AGG }, required: ["patientId", "scope", "encounterId", "clinicId", "signedAt"] },
    example: { aggregateId: "enc_01JF3ZB000", data: { patientId: "pat_01JF3Z0000", scope: "PRESCRIPTIONS", encounterId: "enc_01JF3ZB000", clinicId: "clinic_01JF3Z7ZZZ", signedAt: "2027-03-05T11:10:00.000Z", pdf: { url: "https://app.kiorly.com/api/v1/public/rx/verify/abc123/pdf", expiresAt: "2027-03-19T11:10:00.000Z" }, aggregateType: "Encounter", aggregateId: "enc_01JF3ZB000" } },
  },
  {
    type: "RECORD_SHARE_REVOKED", producer: "kiorly-clinic", aggregateType: "Patient", aggregateTypeAlt: ["Record"], status: "kiorly-extra",
    description: "Patient revoked a record-share scope; Kiorly must delete the shared copies. Not in KX-09 §04.",
    data: { properties: { patientId: ID, scope: { enum: ["VISIT_SUMMARY", "PRESCRIPTIONS", "LAB_RESULTS", "SHARE_WITH_OTHER_CLINICS"] }, action: { const: "DELETE_REQUESTED" }, ...AGG }, required: ["patientId", "scope", "action"] },
    example: { aggregateId: "pat_01JF3Z0000", data: { patientId: "pat_01JF3Z0000", scope: "VISIT_SUMMARY", action: "DELETE_REQUESTED", aggregateType: "Patient", aggregateId: "pat_01JF3Z0000" } },
  },
  {
    type: "WAITLIST_OFFER", producer: "kiorly-clinic", aggregateType: "WaitlistOffer", status: "emitted",
    description: "A slot opened (cancellation) and Kiorly's FS-03 auto-fill offers it to a Kiorly-sourced waitlist entry. Kiorly notifies the patient, who accepts/declines via POST /waitlist/offers/{offerId}/accept|decline before expiresAt. Additive in 1.1.0.",
    data: {
      properties: {
        offerId: ID, waitlistRef: { type: "string", description: "The externalRef the patient joined with." }, clinicId: ID, clinicianId: ID, typeId: ID,
        startsAt: TS, endsAt: TS, expiresAt: TS, feeAmount: { type: "string", pattern: "^-?\\d+(\\.\\d{1,2})?$", description: "Decimal string." }, ...AGG,
      },
      required: ["offerId", "waitlistRef", "clinicId", "clinicianId", "startsAt", "expiresAt"],
    },
    example: { aggregateId: "wlo_01JF3ZG000", data: { offerId: "wlo_01JF3ZG000", waitlistRef: "kx_wl_01JF3ZG111", clinicId: "clinic_01JF3Z7ZZZ", clinicianId: "clin_01JF3Z7AAA", typeId: "type_01JF3Z8000", startsAt: "2027-03-06T09:00:00.000Z", endsAt: "2027-03-06T09:30:00.000Z", expiresAt: "2027-03-05T14:15:00.000Z", feeAmount: "300.00", aggregateType: "WaitlistOffer", aggregateId: "wlo_01JF3ZG000" } },
  },
  // ---- v2 events (not yet emitted by any product; drafts for Pharmacy M9 / Lab M15) ----
  {
    type: "PrescriptionIssued", producer: "kiorly-clinic", aggregateType: "Prescription", status: "emitted",
    description: "Kiorly Clinic issued an e-prescription for hand-off to Kiorly Pharmacy via Kiorly. A patient consent token is required (KPRX01). Emitted by Kiorly Clinic (KCV203, clinic.eprescription_handoff) when staff hand off a signed Rx; one event per encounter (prescriptionId = encounterId). Until 1.15.0 Kiorly had no pack count, so item quantity was the placeholder 1; from 1.15.0 the optional quantitySource says whether the quantity is the prescriber's, derived, or that legacy placeholder, and validUntil, validityDays and prescriber (name, licence, facility) are additive optional fields. From 1.22.0 an optional `signature` carries the detached ES256 JWS of the snapshot digest.",
    data: {
      properties: {
        prescriptionId: ID, encounterId: ID, clinicId: ID, patientRef: { type: "string", description: "Kiorly subject or Kiorly patient reference; never a national ID." },
        prescriberId: ID, consentToken: { type: "string", minLength: 1, description: "Opaque token derived from the patient's active PRESCRIPTIONS record-share grant (rsc_...)." }, issuedAt: TS, ...AGG,
        validUntil: { ...TS, description: "Optional (1.15.0): last instant the prescription may be dispensed. Absent = the issuer stated no validity and the consumer must apply its market policy, not invent a window." }, validityDays: { type: "integer", minimum: 1, maximum: 3650 }, prescriber: PRESCRIBER,
        signature: { type: "object", description: "Optional (1.22.0, additive; eRx signing, ADR-066): the issuer's detached ES256 JWS over a statement of ids and the snapshot digest (never prescription content). The receiver rebuilds the statement from its own copy, verifies against the issuer's published key set (jwksUrl) and fails closed on any mismatch. Absent = L1 (token only). A signature is an integrity control, not a statement of legal validity.", properties: { jws: { type: "string", minLength: 10, maxLength: 2048, description: "Detached compact JWS `header..signature` (RFC 7515 appendix F)." }, kid: { type: "string", minLength: 1 }, alg: { const: "ES256" }, digestSha256: { type: "string", pattern: "^[a-f0-9]{64}$", description: "SHA-256 of the canonical snapshot the Clinic signed." }, contentSha256: { type: "string", pattern: "^[a-f0-9]{64}$", description: "SHA-256 of the canonical JSON of the hand-off content (prescriptionId, clinicId, issuedAt, validUntil, validityDays, prescriber, items). The receiver recomputes it from what it RECEIVED; any change to drugs, quantities, validity or prescriber then fails verification. Added in 1.24.0." }, version: { type: "integer", minimum: 1 }, issuer: S, signedAt: TS, jwksUrl: { type: "string", format: "uri", description: "Where the issuer publishes its public keys (JWKS, public keys only)." }, trustLevel: { enum: ["L1", "L2", "L3", "L4"], description: "Level the issuer claims; the receiver recomputes it from the key, never trusts this field." } }, required: ["jws", "kid", "alg", "digestSha256", "version", "issuer", "signedAt"] },
        items: { type: "array", minItems: 1, items: { type: "object", properties: { activeIngredient: S, drugName: S, strength: S, dose: S, quantity: { type: "number", exclusiveMinimum: 0 }, controlled: { type: "boolean" }, form: S, route: S, frequency: S, durationDays: { type: "integer", minimum: 1, maximum: 3650 }, refills: { type: "integer", minimum: 0, maximum: 24 }, quantitySource: { enum: ["PRESCRIBER", "DERIVED", "UNSPECIFIED"], description: "Optional (1.15.0): where `quantity` comes from. UNSPECIFIED = the legacy placeholder 1; the pharmacist must confirm it." } }, required: ["activeIngredient", "quantity"] } },
      },
      required: ["prescriptionId", "clinicId", "patientRef", "prescriberId", "consentToken", "issuedAt", "items"],
    },
    example: { aggregateId: "rx_01JF3ZC000", data: { prescriptionId: "rx_01JF3ZC000", encounterId: "enc_01JF3ZB000", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "sub_01JF3Z0001", prescriberId: "clin_01JF3Z7AAA", consentToken: "ct_01JF3ZC111", issuedAt: "2027-03-05T11:12:00.000Z", items: [{ activeIngredient: "amoxicillin", strength: "500 mg", quantity: 21 }] } },
  },
  {
    type: "PrescriptionCancelled", producer: "kiorly-clinic", aggregateType: "Prescription", status: "v2-draft",
    description: "The issuing Clinic cancelled an issued prescription (1.16.0, additive; eRx P1-3). Consumers (Kiorly vault, Kiorly Pharmacy, any registry) must stop honouring every version of the prescription: Pharmacy refuses to validate or dispense it and shows the cancellation to the pharmacist, Kiorly shows it as cancelled and revokes its tokens. Idempotent on eventId and on prescriptionId (a second cancel changes nothing). Identifiers, a closed reason code and times only: no free text (the doctor's note stays in the Clinic, it can contain clinical content), no patient name, no drug names. A dispense that already happened is not undone by this event.",
    data: {
      properties: {
        prescriptionId: { ...ID, description: "Same id the PrescriptionIssued event used for the cancelled version (encounterId for v1, `<encounterId>:v<N>` for later versions)." },
        encounterId: ID, clinicId: ID,
        patientRef: { type: "string", minLength: 1, description: "Same opaque reference as in PrescriptionIssued; never a national ID." },
        version: { type: "integer", minimum: 1, description: "Snapshot version that was cancelled. Cancelling cancels the whole prescription: all older versions are already superseded." },
        digestSha256: { type: "string", pattern: "^[a-f0-9]{64}$", description: "Optional: SHA-256 (hex) of the canonical snapshot that was cancelled, so a consumer can match the exact content it holds." },
        reasonCode: { enum: ["ISSUED_IN_ERROR", "CLINICAL_CHANGE", "PATIENT_REQUEST", "SAFETY", "OTHER"], description: "Closed list; wording shown to people is the consumer's, translated EN and AR by the human reviewers." },
        cancelledAt: TS,
        cancelledBy: { type: "object", properties: { id: ID }, required: ["id"], description: "Prescriber or supervisor user id at the issuing Clinic (no name)." },
        ...AGG,
      },
      required: ["prescriptionId", "clinicId", "patientRef", "version", "cancelledAt"],
    },
    example: { aggregateId: "rx_01JF3ZC000", data: { prescriptionId: "rx_01JF3ZC000", encounterId: "enc_01JF3ZB000", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "sub_01JF3Z0001", version: 1, reasonCode: "ISSUED_IN_ERROR", cancelledAt: "2027-03-05T13:00:00.000Z", cancelledBy: { id: "clin_01JF3Z7AAA" }, aggregateType: "Prescription", aggregateId: "rx_01JF3ZC000" } },
  },
  {
    type: "ResultReviewed", producer: "kiorly-clinic", producers: ["kiorly-clinic", "kiorly-lab"], aggregateType: "Referral", status: "v2-draft",
    description: "The responsible team recorded that a released result or report was reviewed (1.87.0, additive; Depth Master 06.07). A patient message being sent proves nothing about review: only this event closes the review obligation, and only for the version it names (an amended result needs a new event). Identifiers, a closed outcome code and times only: no result values, no free text, no patient name. Idempotent on eventId and on (referralRef, version). The Platform continuity queue is the consumer; sending is behind clinic.continuity_events and lab.continuity_events (default OFF).",
    data: {
      properties: {
        referralRef: { ...ID, description: "lab:<labOrderId> or img:<referralId>, the same reference the Platform continuity queue uses." },
        version: { type: "integer", minimum: 1, description: "Result or report version that was reviewed." },
        clinicId: ID,
        reviewedAt: TS,
        reviewedBy: { type: "object", properties: { id: ID, team: { enum: ["ORDERING", "PERFORMING"] } }, required: ["id", "team"], description: "Reviewer user id and the responsible team (no name)." },
        outcomeCode: { enum: ["NO_ACTION", "FOLLOW_UP_NEEDED", "PATIENT_CONTACTED", "ESCALATED"], description: "Closed list; the clinical detail stays in the Clinic." },
        ...AGG,
      },
      required: ["referralRef", "version", "clinicId", "reviewedAt", "reviewedBy"],
    },
    example: { aggregateId: "lab:lo_01JF3ZE000", data: { referralRef: "lab:lo_01JF3ZE000", version: 2, clinicId: "clinic_01JF3Z7ZZZ", reviewedAt: "2027-03-06T10:00:00.000Z", reviewedBy: { id: "clin_01JF3Z7AAA", team: "ORDERING" }, outcomeCode: "NO_ACTION", aggregateType: "Referral", aggregateId: "lab:lo_01JF3ZE000" } },
  },
  {
    type: "RecallInstructionIssued", producer: "kiorly-clinic", aggregateType: "Recall", status: "v2-draft",
    description: "A clinician instructed a recall: follow-up, repeat care or vaccination (1.87.0, additive; Depth Master 06.08). It is the clinician approval the Platform requires before it may remind the patient; without it no repeat-care or vaccination reminder exists. Identifiers, a closed kind and a due date only: no condition, medicine, vaccine or free text. Idempotent on eventId and on approvalRef. The patient can opt out and the Platform sends nothing without consent.",
    data: {
      properties: {
        approvalRef: { type: "string", minLength: 6, maxLength: 80, pattern: "^[A-Za-z0-9:_-]+$", description: "The clinician approval reference kept in the Clinic." },
        clinicId: ID,
        patientRef: { type: "string", minLength: 1, description: "Same opaque reference as in PrescriptionIssued; never a national ID." },
        kind: { enum: ["FOLLOW_UP", "REPEAT_CARE", "VACCINATION"] },
        dueAt: TS,
        issuedAt: TS,
        ...AGG,
      },
      required: ["approvalRef", "clinicId", "patientRef", "kind", "dueAt", "issuedAt"],
    },
    example: { aggregateId: "rc_01JF3ZF000", data: { approvalRef: "CLN-APPR-0001", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "sub_01JF3Z0001", kind: "FOLLOW_UP", dueAt: "2027-04-01T00:00:00.000Z", issuedAt: "2027-03-06T10:00:00.000Z", aggregateType: "Recall", aggregateId: "rc_01JF3ZF000" } },
  },
  {
    type: "PrescriptionClarificationRequested", producer: "kiorly-pharmacy", aggregateType: "Prescription", status: "v2-draft",
    description: "An authorised pharmacy asks the prescribing Clinic to clarify a prescription before it can be filled (1.87.0, additive; Depth Master 06.06). A closed reason code only: no free text, no drug names, no patient name. The pharmacy never changes, substitutes or fills the prescription on its own; the answer is a new version, a cancellation or a confirmation by the prescriber. Relayed by the Platform rx-relay. Idempotent on eventId and clarificationId.",
    data: {
      properties: {
        clarificationId: ID,
        prescriptionId: ID,
        clinicId: ID,
        pharmacyRef: { type: "string", minLength: 1 },
        version: { type: "integer", minimum: 1 },
        reasonCode: { enum: ["ILLEGIBLE_OR_INCOMPLETE", "DOSE_OR_QUANTITY_QUERY", "INTERACTION_OR_SAFETY_QUERY", "NOT_AVAILABLE_ALTERNATIVE_NEEDED", "OTHER"] },
        requestedAt: TS,
        ...AGG,
      },
      required: ["clarificationId", "prescriptionId", "clinicId", "pharmacyRef", "version", "reasonCode", "requestedAt"],
    },
    example: { aggregateId: "rx_01JF3ZC000", data: { clarificationId: "clr_01JF3ZG000", prescriptionId: "rx_01JF3ZC000", clinicId: "clinic_01JF3Z7ZZZ", pharmacyRef: "ph_01JF3ZD000", version: 1, reasonCode: "DOSE_OR_QUANTITY_QUERY", requestedAt: "2027-03-05T14:00:00.000Z", aggregateType: "Prescription", aggregateId: "rx_01JF3ZC000" } },
  },
  {
    type: "PrescriptionClarificationAnswered", producer: "kiorly-clinic", aggregateType: "Prescription", status: "v2-draft",
    description: "The prescribing Clinic answered a pharmacy clarification request (1.87.0, additive; Depth Master 06.06). Closed outcome only; when the prescriber amends or cancels, the usual PrescriptionSuperseded or PrescriptionCancelled event carries it. No free text. Idempotent on eventId and clarificationId.",
    data: {
      properties: {
        clarificationId: ID,
        prescriptionId: ID,
        clinicId: ID,
        pharmacyRef: { type: "string", minLength: 1 },
        outcome: { enum: ["CONFIRMED_AS_WRITTEN", "AMENDED_NEW_VERSION", "CANCELLED", "DECLINED_TO_CLARIFY"] },
        answeredAt: TS,
        answeredBy: { type: "object", properties: { id: ID }, required: ["id"] },
        ...AGG,
      },
      required: ["clarificationId", "prescriptionId", "clinicId", "pharmacyRef", "outcome", "answeredAt"],
    },
    example: { aggregateId: "rx_01JF3ZC000", data: { clarificationId: "clr_01JF3ZG000", prescriptionId: "rx_01JF3ZC000", clinicId: "clinic_01JF3Z7ZZZ", pharmacyRef: "ph_01JF3ZD000", outcome: "CONFIRMED_AS_WRITTEN", answeredAt: "2027-03-05T15:00:00.000Z", answeredBy: { id: "clin_01JF3Z7AAA" }, aggregateType: "Prescription", aggregateId: "rx_01JF3ZC000" } },
  },
  {
    type: "PrescriptionPharmacyChosen", producer: "kiorly", aggregateType: "Prescription", status: "v2-draft",
    description: "The patient chose, or changed, the pharmacy that receives an issued prescription (1.23.0, additive; eRx notifications). Kiorly sends it to the issuing Clinic so the prescribing doctor can be told. Identifiers, a closed choice kind, the pharmacy's business name and a time only: no patient name, no drug names, no free text. Idempotent on eventId.",
    data: {
      properties: {
        prescriptionId: { ...ID, description: "Id of the prescription version as sent in its PrescriptionIssued (`<encounterId>` for v1, `<encounterId>:v<N>` later)." },
        encounterId: ID, clinicId: ID,
        choiceKind: { enum: ["CHOSEN", "CHANGED"], description: "CHOSEN: first choice. CHANGED: replaced an earlier choice before anything was dispensed." },
        pharmacyRef: { type: "string", minLength: 1, description: "Opaque Kiorly id of the chosen pharmacy." },
        pharmacyName: { type: "string", minLength: 1, maxLength: 120, description: "Business name of the chosen pharmacy." },
        chosenAt: TS,
        ...AGG,
      },
      required: ["prescriptionId", "clinicId", "choiceKind", "pharmacyRef", "pharmacyName", "chosenAt"],
    },
    example: { aggregateId: "rx_01JF3ZC000", data: { prescriptionId: "rx_01JF3ZC000", encounterId: "enc_01JF3ZB000", clinicId: "clinic_01JF3Z7ZZZ", choiceKind: "CHOSEN", pharmacyRef: "ph_01JF3ZD000", pharmacyName: "Al Nour Pharmacy", chosenAt: "2027-03-05T12:00:00.000Z", aggregateType: "Prescription", aggregateId: "rx_01JF3ZC000" } },
  },
  {
    type: "PrescriptionSuperseded", producer: "kiorly-clinic", aggregateType: "Prescription", status: "v2-draft",
    description: "The issuing Clinic amended and re-signed a prescription; the earlier version is replaced (1.16.0, additive; eRx P1-3). Until 1.16.0 the new version arrived only as a fresh PrescriptionIssued with prescriptionId `<encounterId>:v<N>` and the consumer had to guess it replaced the earlier one. Now the Clinic sends this event for the OLD version, naming the new one. Consumers mark the old version SUPERSEDED, refuse to dispense from it and point to supersededBy; a dispense of the old version that already completed stays on record. Idempotent on eventId and on (prescriptionId, supersededBy). Identifiers and times only.",
    data: {
      properties: {
        prescriptionId: { ...ID, description: "Id of the version that is no longer valid (as sent in its PrescriptionIssued)." },
        supersededBy: { ...ID, description: "Id of the new version (`<encounterId>:v<N>`), the one PrescriptionIssued carries." },
        encounterId: ID, clinicId: ID,
        patientRef: { type: "string", minLength: 1 },
        version: { type: "integer", minimum: 1, description: "Version number of the superseded snapshot." },
        supersededByVersion: { type: "integer", minimum: 2 },
        digestSha256: { type: "string", pattern: "^[a-f0-9]{64}$", description: "Optional: digest of the superseded canonical snapshot." },
        supersededByDigestSha256: { type: "string", pattern: "^[a-f0-9]{64}$", description: "Optional: digest of the new canonical snapshot." },
        reasonCode: { enum: ["AMENDED", "CORRECTED", "OTHER"] },
        supersededAt: TS,
        ...AGG,
      },
      required: ["prescriptionId", "supersededBy", "clinicId", "patientRef", "version", "supersededByVersion", "supersededAt"],
    },
    example: { aggregateId: "rx_01JF3ZC000", data: { prescriptionId: "rx_01JF3ZC000", supersededBy: "rx_01JF3ZC000:v2", encounterId: "enc_01JF3ZB000", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "sub_01JF3Z0001", version: 1, supersededByVersion: 2, reasonCode: "AMENDED", supersededAt: "2027-03-05T12:30:00.000Z", aggregateType: "Prescription", aggregateId: "rx_01JF3ZC000" } },
  },
  {
    type: "LabOrderPlaced", producer: "kiorly-clinic", aggregateType: "LabOrder", status: "emitted",
    description: "Kiorly Clinic handed a lab order to Kiorly Lab via Kiorly (KCV204, clinic.lab_order_handoff). A patient consent token (LAB_RESULTS record-share grant) is required. One event per order. Additive in 1.1.0; 1.6.0 adds the optional Nurse-edition fields (originEdition, prescriberName, identifiersChecked, patient, nurseCollection).",
    data: {
      properties: {
        orderId: ID, encounterId: ID, clinicId: ID, patientRef: { type: "string", minLength: 1, description: "Kiorly patient reference; never a national ID." },
        orderingClinicianId: ID, consentToken: { type: "string", minLength: 1 }, orderedAt: TS,
        appointmentId: { ...ID, description: "Optional (1.13.0): the Clinic appointment of the visit the order was placed in (id only). Absent = Kiorly infers the visit within 7 days." },
        items: { type: "array", minItems: 1, items: { type: "object", properties: { code: S, nameEn: { type: "string", minLength: 1 }, nameAr: S }, required: ["nameEn"] } },
        notes: S, preferredLabId: ID, ...AGG,
        // 1.6.0 (KNLAB01 / KLORD05, ratified optional fields): nurse-collected samples. Present only for originEdition NURSE.
        originEdition: ORIGIN_EDITION,
        prescriberName: { type: "string", description: "Doctor who requested the tests (nurse transcribes a doctor's order); relayed as referringDoctor.name." },
        identifiersChecked: { type: "array", minItems: 2, items: { enum: ["fullName", "dateOfBirth", "phone", "nationalId", "externalId"] }, description: "Kinds of the >= 2 DISTINCT identifiers the nurse verified against the patient record at collection (the Lab's vocabulary, plus fullName for nurse intake). Kinds only, never values." },
        patient: {
          type: "object", description: "Minimum demographics the lab needs to accession a nurse-collected sample, sent only under the consent token. Kiorly relays it to the lab and does not store it (receipt payload is redacted). Never a national id.",
          properties: { fullName: { type: "string", minLength: 2 }, dateOfBirth: S, sex: { enum: ["M", "F", "OTHER", "UNKNOWN"] }, phone: S, preferredLocale: { enum: ["ar", "en", "fr", "es"] } }, required: ["fullName"],
        },
        nurseCollection: {
          type: "object", description: "The collection facts recorded by the nurse (tube labels become specimen barcodes; chain of custody starts at collectedAt).",
          properties: {
            visitRef: ID, collectorRef: { type: "string", minLength: 1, description: "Opaque collector reference; never a phone number or national id." }, collectorName: S,
            collectedAt: TS, handedOverAt: TS, temperatureC: { type: "number", minimum: -40, maximum: 60 },
            samples: { type: "array", minItems: 1, maxItems: 20, items: { type: "object", properties: { label: { type: "string", pattern: "^[\\x21-\\x7e]{3,40}$" }, specimenType: { type: "string", minLength: 2 }, container: S }, required: ["label", "specimenType"] } },
          },
          required: ["visitRef", "collectorRef", "collectedAt", "samples"],
        },
      },
      required: ["orderId", "clinicId", "patientRef", "consentToken", "orderedAt", "items"],
    },
    example: { aggregateId: "lord_01JF3ZF000", data: { orderId: "lord_01JF3ZF000", encounterId: "enc_01JF3ZB000", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "pat_01JF3Z0000", orderingClinicianId: "clin_01JF3Z7AAA", consentToken: "rsc_0123456789abcdef0123456789abcdef", orderedAt: "2027-03-05T11:15:00.000Z", items: [{ code: "CBC", nameEn: "Complete blood count" }], aggregateType: "LabOrder", aggregateId: "lord_01JF3ZF000" } },
  },
  {
    type: "OrderReady", producer: "kiorly-pharmacy", aggregateType: "PharmacyOrder", status: "v2-draft",
    description: "Pharmacy order is ready for pickup/delivery. Pharmacist sign-off must be present.",
    data: { properties: { orderId: ID, pharmacyId: ID, branchId: ID, readyAt: TS, pharmacistSignoff: { type: "object", properties: { userId: ID, signedAt: TS }, required: ["userId", "signedAt"] } }, required: ["orderId", "pharmacyId", "readyAt", "pharmacistSignoff"] },
    example: { aggregateId: "ord_01JF3ZD000", data: { orderId: "ord_01JF3ZD000", pharmacyId: "ph_01", branchId: "br_01", readyAt: "2027-03-05T12:00:00.000Z", pharmacistSignoff: { userId: "usr_01", signedAt: "2027-03-05T11:59:00.000Z" } } },
  },
  {
    type: "OrderOutForDelivery", producer: "kiorly-pharmacy", aggregateType: "PharmacyOrder", status: "v2-draft",
    description: "Pharmacy handed a READY DELIVERY order to the courier (1.8.0, additive). Sits between OrderReady and DispenseCompleted; Kiorly mirrors it as OUT_FOR_DELIVERY and notifies the patient. Only for deliveryMethod DELIVERY. Carries no address and no courier contact (no PHI).",
    data: { properties: { orderId: ID, pharmacyId: ID, branchId: ID, outForDeliveryAt: TS, estimatedDeliveryMinutes: { type: "integer", minimum: 1, maximum: 1440, description: "Optional courier ETA in minutes from outForDeliveryAt." }, dispatchedBy: { type: "object", properties: { userId: ID }, required: ["userId"], description: "Pharmacy staff user who dispatched the order." } }, required: ["orderId", "pharmacyId", "outForDeliveryAt"] },
    example: { aggregateId: "ord_01JF3ZD000", data: { orderId: "ord_01JF3ZD000", pharmacyId: "ph_01", branchId: "br_01", outForDeliveryAt: "2027-03-05T12:10:00.000Z", estimatedDeliveryMinutes: 45, dispatchedBy: { userId: "usr_01" } } },
  },
  {
    type: "DispenseCompleted", producer: "kiorly-pharmacy", aggregateType: "PharmacyOrder", status: "v2-draft",
    description: "Order dispensed to the patient. Pharmacist sign-off must be present (KPRX06).",
    data: {
      properties: {
        orderId: ID, pharmacyId: ID, branchId: ID, dispensedAt: TS, pharmacistSignoff: { type: "object", properties: { userId: ID, signedAt: TS }, required: ["userId", "signedAt"] }, partial: { type: "boolean" },
        // 1.8.0 (additive, optional): per-line fulfilment so Kiorly can refund the rejected/unavailable lines pro-rata (partial-fulfilment policy). Absent => Kiorly parks the order in PARTIAL_REVIEW (ops decides).
        lines: { type: "array", description: "Per-line fulfilment (1.8.0). `sku` = the catalogue sku of the order line; `quantityDispensed` <= `quantityRequested`.", items: { type: "object", properties: { sku: ID, quantityRequested: { type: "integer", minimum: 1 }, quantityDispensed: { type: "integer", minimum: 0 } }, required: ["sku", "quantityRequested", "quantityDispensed"] } },
        deliveryMade: { type: "boolean", description: "1.8.0: DELIVERY orders only. false = the pharmacy did not deliver (Kiorly refunds the delivery fee per the market policy). Absent = delivered / not applicable." },
      },
      required: ["orderId", "pharmacyId", "dispensedAt", "pharmacistSignoff"],
    },
    example: { aggregateId: "ord_01JF3ZD000", data: { orderId: "ord_01JF3ZD000", pharmacyId: "ph_01", dispensedAt: "2027-03-05T12:30:00.000Z", pharmacistSignoff: { userId: "usr_01", signedAt: "2027-03-05T12:29:00.000Z" } } },
  },
  {
    type: "OrderRejected", producer: "kiorly-pharmacy", aggregateType: "PharmacyOrder", status: "v2-draft",
    description: "Pharmacy rejected the order (KPMKT02). Kiorly refunds per policy.",
    data: { properties: { orderId: ID, pharmacyId: ID, rejectedAt: TS, reason: { type: "string", minLength: 1 }, reasonCode: S }, required: ["orderId", "pharmacyId", "rejectedAt", "reason"] },
    example: { aggregateId: "ord_01JF3ZD000", data: { orderId: "ord_01JF3ZD000", pharmacyId: "ph_01", rejectedAt: "2027-03-05T11:00:00.000Z", reason: "Out of stock", reasonCode: "OUT_OF_STOCK" } },
  },
  {
    type: "LabResultReleased", producer: "kiorly-lab", aggregateType: "LabReport", status: "v2-draft",
    description: "Authorized lab report released. Carries the signed report version and a secure link only, never raw result values (KLCRIT03).",
    data: { properties: { reportId: ID, orderId: ID, labId: ID, patientRef: ID, reportVersion: { type: "integer", minimum: 1 }, signedAt: TS, secureLink: { type: "string", format: "uri" }, channels: { type: "array", items: { enum: ["PATIENT_LINK", "KIORLY_VAULT", "KIORLY_CLINIC", "PRINTED"] } }, values: false, results: false }, required: ["reportId", "orderId", "labId", "patientRef", "reportVersion", "signedAt", "secureLink"] },
    example: { aggregateId: "rep_01JF3ZE000", data: { reportId: "rep_01JF3ZE000", orderId: "lab_ord_01", labId: "lab_01", patientRef: "sub_01JF3Z0001", reportVersion: 1, signedAt: "2027-03-05T15:00:00.000Z", secureLink: "https://lab.kiorly.com/r/abc123", channels: ["KIORLY_VAULT"] } },
  },
  // ---- Laboratory programme 1.17.0 (additive): report revocation, electronic lab orders, structured results to the patient wallet ----
  {
    type: "LabReportRevoked", producer: "kiorly-lab", aggregateType: "LabReport", status: "v2-draft",
    description: "The laboratory revoked a signed report version (1.17.0, additive; ADR-064). Consumers (Kiorly vault, Kiorly Clinic imports, the shared verification portal) must stop presenting that version as valid and show it as withdrawn. Ids and a closed reason code only: the free-text reason stays in the laboratory. The version is not deleted; a corrected report arrives through LabReportCorrected / LabResultReleased.",
    data: {
      properties: {
        reportId: ID, orderId: ID, labId: ID,
        patientRef: { type: "string", minLength: 1, description: "Same opaque reference as in LabResultReleased." },
        reportVersion: { type: "integer", minimum: 1 },
        reasonCode: { enum: ["WRONG_PATIENT", "WRONG_DOCUMENT", "CLERICAL_ERROR", "OTHER"], description: "Closed list; the wording shown to people is the consumer's, translated EN and AR." },
        revokedAt: TS,
        values: false, results: false,
      },
      required: ["reportId", "orderId", "labId", "patientRef", "reportVersion", "revokedAt"],
    },
    example: { aggregateId: "rep_01JF3ZE000", data: { reportId: "rep_01JF3ZE000", orderId: "lab_ord_01", labId: "lab_01", patientRef: "sub_01JF3Z0001", reportVersion: 1, reasonCode: "WRONG_PATIENT", revokedAt: "2027-03-06T08:00:00.000Z" } },
  },
  {
    type: "LabOrderIssued", producer: "kiorly-clinic", aggregateType: "LabOrderDocument", status: "v2-draft",
    description: "A verified practitioner issued an electronic laboratory order (1.17.0, additive; Laboratory programme L-P1-1). Mirrors PrescriptionIssued: an immutable, hashed snapshot per version. Producers: Kiorly Clinic, Kiorly telemedicine, an external doctor through the intake API. Patient self-booking is NOT an order: it never carries this event. Needs a patient consent token. Nothing here authorises an additional chargeable test; reflex testing needs its own authorisation.",
    data: {
      properties: {
        labOrderId: { ...ID, description: "Id of this version of the order: the order id for version 1, `<orderId>:v<N>` later. Same convention as PrescriptionIssued." },
        issuerKind: { enum: ["KIORLY_CLINIC", "KIORLY_TELEMEDICINE", "EXTERNAL_DOCTOR"] },
        encounterId: ID, clinicId: ID,
        patientRef: { type: "string", minLength: 1, description: "Opaque patient reference, never a national ID." },
        version: { type: "integer", minimum: 1 },
        priority: { enum: ["ROUTINE", "URGENT", "STAT"] },
        collectionType: { enum: ["LAB_VISIT", "HOME", "EITHER"] },
        tests: { type: "array", minItems: 1, maxItems: 80, items: { type: "object", properties: { code: { type: "string", maxLength: 64 }, loincNum: { type: "string", maxLength: 16 }, nameEn: { type: "string", maxLength: 200 }, nameAr: { type: "string", maxLength: 200 }, specimenType: { type: "string", maxLength: 80 }, fasting: { type: "boolean" } }, required: ["nameEn"] } },
        clinicalInfo: { type: "string", maxLength: 500, description: "Optional clinician-entered information the laboratory needs to process the order. Shared only under the consent token." },
        validUntil: TS,
        issuedAt: TS,
        digestSha256: { type: "string", pattern: "^[a-f0-9]{64}$", description: "SHA-256 of the canonical order snapshot." },
        trustLevel: { enum: ["PLATFORM_ATTESTED", "PRACTITIONER_SIGNED", "LEGALLY_SIGNED"], description: "How strongly the issuer's approval is protected. PLATFORM_ATTESTED is not a legally recognised signature." },
        prescriber: PRESCRIBER,
        consentToken: { type: "string", minLength: 1 },
        ...AGG,
      },
      required: ["labOrderId", "issuerKind", "clinicId", "patientRef", "version", "priority", "tests", "issuedAt", "consentToken"],
    },
    example: { aggregateId: "lo_01JF3ZK000", data: { labOrderId: "lo_01JF3ZK000", issuerKind: "KIORLY_CLINIC", encounterId: "enc_01JF3ZB000", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "sub_01JF3Z0001", version: 1, priority: "ROUTINE", collectionType: "EITHER", tests: [{ code: "CBC", loincNum: "58410-2", nameEn: "Complete blood count", specimenType: "Whole blood EDTA" }], validUntil: "2027-03-30T09:00:00.000Z", issuedAt: "2027-03-04T09:00:00.000Z", digestSha256: "a".repeat(64), trustLevel: "PLATFORM_ATTESTED", consentToken: "ct_01JF3ZC111" } },
  },
  {
    type: "LabOrderCancelled", producer: "kiorly-clinic", aggregateType: "LabOrderDocument", status: "v2-draft",
    description: "The issuer cancelled an electronic laboratory order (1.17.0, additive). The laboratory must stop collection and processing of tests not yet started; results already released are unaffected and handled by the correction workflow. Ids and a closed reason code only.",
    data: {
      properties: {
        labOrderId: ID, clinicId: ID, patientRef: { type: "string", minLength: 1 },
        version: { type: "integer", minimum: 1 },
        reasonCode: { enum: ["ISSUED_IN_ERROR", "CLINICAL_CHANGE", "PATIENT_REQUEST", "DUPLICATE", "OTHER"] },
        cancelledAt: TS,
        ...AGG,
      },
      required: ["labOrderId", "clinicId", "patientRef", "version", "cancelledAt"],
    },
    example: { aggregateId: "lo_01JF3ZK000", data: { labOrderId: "lo_01JF3ZK000", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "sub_01JF3Z0001", version: 1, reasonCode: "DUPLICATE", cancelledAt: "2027-03-04T10:00:00.000Z" } },
  },
  {
    type: "LabOrderSuperseded", producer: "kiorly-clinic", aggregateType: "LabOrderDocument", status: "v2-draft",
    description: "The issuer amended an electronic laboratory order; the earlier version is replaced (1.17.0, additive). The laboratory keeps work already started under the old version and applies the new version to everything not yet started. Added tests that are chargeable are shown to the patient for confirmation by the consumer.",
    data: {
      properties: {
        labOrderId: ID, supersededBy: ID, clinicId: ID, patientRef: { type: "string", minLength: 1 },
        version: { type: "integer", minimum: 1 }, supersededByVersion: { type: "integer", minimum: 2 },
        reasonCode: { enum: ["AMENDED", "TESTS_ADDED", "TESTS_REMOVED", "CORRECTED", "OTHER"] },
        supersededAt: TS,
        ...AGG,
      },
      required: ["labOrderId", "supersededBy", "clinicId", "patientRef", "version", "supersededByVersion", "supersededAt"],
    },
    example: { aggregateId: "lo_01JF3ZK000", data: { labOrderId: "lo_01JF3ZK000", supersededBy: "lo_01JF3ZK000:v2", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "sub_01JF3Z0001", version: 1, supersededByVersion: 2, reasonCode: "TESTS_ADDED", supersededAt: "2027-03-04T11:00:00.000Z" } },
  },
  {
    type: "LabStructuredResultsShared", producer: "kiorly-lab", aggregateType: "LabReport", status: "v2-draft",
    description: "Structured results of a released report version for the patient's Kiorly Diagnostic Wallet (1.17.0, additive; L-P1-2). Unlike LabResultReleased this carries result values, so it is sent only to a consenting vault (consentToken, channel KIORLY_VAULT). Original value, original unit, original reference interval, performing laboratory and method are preserved; a consumer may add a normalised unit but must not replace the original. Comparability across reports is the consumer's decision and requires the same method and unit family.",
    data: {
      properties: {
        reportId: ID, orderId: ID, reportVersion: { type: "integer", minimum: 1 },
        patientRef: { type: "string", minLength: 1 },
        consentToken: { type: "string", minLength: 1 },
        consentEvidence: { type: "object", description: "1.18.0 (additive). Evidence the patient's release consent was captured by the lab before this event was sent. The Lab sends LabStructuredResultsShared only with it; a consumer may refuse an event without it. No free text, no identity data.", properties: { capturedAt: TS, channel: { enum: ["PRINTED", "PATIENT_LINK_OTP", "KIORLY_CLINIC_IMPORT", "KIORLY_NURSE_IMPORT", "KIORLY_VAULT"] }, scope: { type: "array", description: "1.34.0 (additive): KIORLY_CLINIC_IMPORT and KIORLY_NURSE_IMPORT for a copy sent directly to the ordering Kiorly Clinic or Nurse under that release consent (ADR-080 amendment, G-XP-05). A consumer accepts only the scope that names itself.", items: { enum: ["KIORLY_VAULT", "KIORLY_CLINIC_IMPORT", "KIORLY_NURSE_IMPORT"] }, minItems: 1 }, expiresAt: TS, revoked: { type: "boolean" } }, required: ["capturedAt", "channel", "scope"] },
        verifyRef: { type: "string", pattern: "^[A-Za-z0-9_-]{24}$", description: "Opaque ADR-064 reference so the wallet can show the live verification status." },
        performingLab: { type: "object", properties: { labId: ID, name: { type: "string", maxLength: 200 }, branch: { type: "string", maxLength: 200 } }, required: ["labId", "name"] },
        collectedAt: TS, releasedAt: TS,
        items: { type: "array", minItems: 1, maxItems: 500, items: { type: "object", properties: {
          testCode: { type: "string", maxLength: 64 }, loincNum: { type: "string", maxLength: 16 }, analyteName: { type: "string", maxLength: 200 },
          valueType: { enum: ["NUMERIC", "TEXT", "QUALITATIVE"] }, value: { anyOf: [{ type: "string", maxLength: 2000 }, { type: "number" }] },
          unit: { type: "string", maxLength: 40, description: "Original unit exactly as reported." }, ucumUnit: { type: "string", maxLength: 40 },
          refLow: { type: ["number", "null"] }, refHigh: { type: ["number", "null"] }, refText: { type: "string", maxLength: 200 },
          flag: { enum: ["NORMAL", "LOW", "HIGH", "CRITICAL_LOW", "CRITICAL_HIGH", "ABNORMAL"] },
          method: { type: "string", maxLength: 120 },
        }, required: ["analyteName", "valueType", "value"] } },
      },
      required: ["reportId", "orderId", "reportVersion", "patientRef", "consentToken", "performingLab", "items"],
    },
    example: { aggregateId: "rep_01JF3ZE000", data: { reportId: "rep_01JF3ZE000", orderId: "lab_ord_01", reportVersion: 1, patientRef: "sub_01JF3Z0001", consentToken: "ct_01JF3ZC111", verifyRef: "AbCdEfGhIjKlMnOpQrStUvWx", consentEvidence: { capturedAt: "2027-03-04T08:05:00.000Z", channel: "PATIENT_LINK_OTP", scope: ["KIORLY_VAULT"] }, performingLab: { labId: "lab_01", name: "Synthetic Cairo Lab" }, collectedAt: "2027-03-04T08:00:00.000Z", releasedAt: "2027-03-04T14:00:00.000Z", items: [{ testCode: "GLU", loincNum: "2345-7", analyteName: "Glucose", valueType: "NUMERIC", value: 90, unit: "mg/dL", ucumUnit: "mg/dL", refLow: 70, refHigh: 99, flag: "NORMAL", method: "Hexokinase" }] } },
  },
  // ---- Kiorly Lab local drafts (NH-LB-025; mirror kiorly-lab apps/api outbox emitters; additive in 1.3.0) ----
  {
    type: "LabOrderCreated", producer: "kiorly-lab", aggregateType: "LabOrder", status: "v2-draft",
    description: "Kiorly Lab created an order that came from Kiorly (KIORLY_BOOKING) or Kiorly Clinic (KIORLY_CLINIC). Not emitted for walk-in or referring-doctor orders. Draft (NH-LB-025).",
    data: { properties: { orderId: ID, orderNumber: ID, source: LAB_SOURCE, originEdition: LAB_ORIGIN_EDITION, sourceRef: { type: ["string", "null"], description: "Caller's idempotency reference from POST /integration/v1/orders." }, labId: ID }, required: ["orderId", "orderNumber", "source", "labId"] },
    example: { aggregateId: "lord_01JF3ZF000", data: { orderId: "lord_01JF3ZF000", orderNumber: "LAB-2027-000123", source: "KIORLY_BOOKING", sourceRef: "bk_01JF3ZG000", labId: "lab_01JF3Z8AAA" } },
  },
  {
    type: "LabOrderStatusChanged", producer: "kiorly-lab", aggregateType: "LabOrder", status: "v2-draft",
    description: "Derived order status moved (only for KIORLY_BOOKING / KIORLY_CLINIC orders). Event id is deterministic per (order, nextStatus). Draft (NH-LB-025).",
    data: { properties: { orderId: ID, orderNumber: ID, source: LAB_SOURCE, originEdition: LAB_ORIGIN_EDITION, sourceRef: { type: ["string", "null"] }, labOrderId: { type: "string", minLength: 1, description: "1.18.0 (additive, optional). The id of the electronic laboratory order (LabOrderIssued.labOrderId) this lab order belongs to; present only for orders created from one. A consumer that issued the order (the Clinic) matches on it, whatever `sourceRef` is." }, previousStatus: LAB_ORDER_STATUS, nextStatus: LAB_ORDER_STATUS }, required: ["orderId", "orderNumber", "source", "previousStatus", "nextStatus"] },
    example: { aggregateId: "lord_01JF3ZF000", data: { orderId: "lord_01JF3ZF000", orderNumber: "LAB-2027-000123", source: "KIORLY_BOOKING", sourceRef: "bk_01JF3ZG000", previousStatus: "AWAITING_COLLECTION", nextStatus: "COLLECTED" } },
  },
  {
    type: "LabCriticalEscalated", producer: "kiorly-lab", aggregateType: "CriticalAlert", status: "v2-draft",
    description: "A critical-value alert passed its acknowledgement deadline and escalated one level (KLCRIT). Carries ids and the level only, never result values.",
    data: { properties: { alertId: ID, orderId: { type: ["string", "null"] }, level: { type: "integer", minimum: 1, description: "New escalation level (1 = lab director, 2 = owner)." }, values: false, results: false }, required: ["alertId", "level"] },
    example: { aggregateId: "calert_01JF3ZH000", data: { alertId: "calert_01JF3ZH000", orderId: "lord_01JF3ZF000", level: 1 } },
  },
  {
    type: "LabCriticalAcknowledged", producer: "kiorly-clinic", aggregateType: "CriticalAlert", status: "v2-draft",
    description: "A doctor acknowledged a critical laboratory result (1.18.0, additive; closes the Lab critical-result loop for ordering clinics). Ids, who, when and channel only, never result values. The Lab stops escalation of the alert when it receives this from the ordering clinic; if the alert cannot be matched the Lab keeps escalating (fail safe). Relay to the Lab may go through Kiorly.",
    data: { properties: { alertId: ID, orderId: { type: ["string", "null"], description: "Lab order id when known." }, labOrderId: { type: ["string", "null"], description: "Clinic electronic order id (the sourceRef the Lab holds)." }, reportId: { type: ["string", "null"] }, clinicId: ID, acknowledgedBy: { type: "object", properties: { id: ID, role: { enum: ["DOCTOR", "NURSE", "OTHER"] } }, required: ["id"] }, acknowledgedAt: TS, channel: { enum: ["CLINIC_UI", "PHONE", "KIORLY_APP", "OTHER"] }, values: false, results: false }, required: ["alertId", "clinicId", "acknowledgedBy", "acknowledgedAt", "channel"] },
    example: { aggregateId: "calert_01JF3ZH000", data: { alertId: "calert_01JF3ZH000", orderId: "lord_01JF3ZF000", labOrderId: "lo_01JF3ZK000", reportId: "rep_01JF3ZE000", clinicId: "clinic_01JF3Z7ZZZ", acknowledgedBy: { id: "usr_01JF3Z8AAA", role: "DOCTOR" }, acknowledgedAt: "2027-03-04T14:20:00.000Z", channel: "CLINIC_UI" } },
  },
  {
    type: "LabResultDeliveryHeld", producer: "kiorly", aggregateType: "LabResultDelivery", status: "v2-draft",
    description: "Kiorly held a lab result instead of placing it in a patient's account (1.42.0, additive; G-P1-07 Lab merges). Sent to the laboratory that released it, so its own merge review can act. Reason ACCOUNT_MISMATCH: the order belongs to one Kiorly account but the result names another (for example after the laboratory merged two patients). Nothing was stored for either account. Ids and closed codes only: never a patient reference, a value or a person.",
    data: {
      properties: {
        holdId: ID, labId: ID, orderId: ID, reportId: ID,
        reportVersion: { type: "integer", minimum: 1 },
        reasonCode: { enum: ["ACCOUNT_MISMATCH"], description: "Closed list." },
        mergeId: { type: "string", minLength: 1, maxLength: 128, description: "The laboratory's mergeId (PatientIdentityMerged) when a recorded merge explains the mismatch; absent otherwise." },
        heldAt: TS,
        patientRef: false, values: false, results: false,
      },
      required: ["holdId", "labId", "orderId", "reportId", "reportVersion", "reasonCode", "heldAt"],
    },
    example: { aggregateId: "lrh_01JF7A0000", data: { holdId: "lrh_01JF7A0000", labId: "lab_01", orderId: "lab_ord_01", reportId: "rep_01JF3ZE000", reportVersion: 1, reasonCode: "ACCOUNT_MISMATCH", mergeId: "mrg_pat_01", heldAt: "2027-03-06T08:00:00.000Z" } },
  },
  {
    type: "LabResultDeliveryResolved", producer: "kiorly", aggregateType: "LabResultDelivery", status: "v2-draft",
    description: "Kiorly operations decided a held lab result (1.42.0, additive): DELIVERED_TO_ORDER_ACCOUNT (placed in the account that placed the order) or REJECTED (not placed in any account; the laboratory corrects and releases again). Sent to the laboratory. Ids and closed codes only.",
    data: {
      properties: {
        holdId: ID, labId: ID, orderId: ID, reportId: ID,
        reportVersion: { type: "integer", minimum: 1 },
        resolution: { enum: ["DELIVERED_TO_ORDER_ACCOUNT", "REJECTED"] },
        resolvedAt: TS,
        patientRef: false, values: false, results: false,
      },
      required: ["holdId", "labId", "orderId", "reportId", "reportVersion", "resolution", "resolvedAt"],
    },
    example: { aggregateId: "lrh_01JF7A0000", data: { holdId: "lrh_01JF7A0000", labId: "lab_01", orderId: "lab_ord_01", reportId: "rep_01JF3ZE000", reportVersion: 1, resolution: "REJECTED", resolvedAt: "2027-03-06T09:00:00.000Z" } },
  },
  {
    type: "LabReportCorrected", producer: "kiorly-lab", aggregateType: "LabReport", status: "v2-draft",
    description: "A corrected report (version > 1) was released. Ids and version only; the patient fetches the new version via the secure link / vault. Never raw result values.",
    data: { properties: { reportId: ID, orderId: ID, reportVersion: { type: "integer", minimum: 2 }, values: false, results: false }, required: ["reportId", "orderId", "reportVersion"] },
    example: { aggregateId: "rep_01JF3ZE001", data: { reportId: "rep_01JF3ZE001", orderId: "lord_01JF3ZF000", reportVersion: 2 } },
  },
  {
    type: "LabInvoiceIssued", producer: "kiorly-lab", aggregateType: "Invoice", status: "v2-draft",
    description: "Lab invoice issued for a KIORLY_BOOKING order. Total is a decimal in major units of `currency`, VAT is a configurable line on the lab's own invoice (no tax-authority reporting).",
    data: { properties: { invoiceId: ID, orderId: ID, sourceRef: { type: ["string", "null"] }, currency: { type: "string", minLength: 3, maxLength: 3 }, total: { type: "number", minimum: 0 } }, required: ["invoiceId", "orderId", "currency", "total"] },
    example: { aggregateId: "inv_01JF3ZJ000", data: { invoiceId: "inv_01JF3ZJ000", orderId: "lord_01JF3ZF000", sourceRef: "bk_01JF3ZG000", currency: "EGP", total: 450 } },
  },
  {
    type: "LabPaymentRecorded", producer: "kiorly-lab", aggregateType: "Payment", status: "v2-draft",
    description: "A payment was recorded at the lab against a KIORLY_BOOKING order invoice (cash or card). Amount is a decimal in major units. Lab-side ledger only; never commingled with Kiorly Pay.",
    data: { properties: { paymentId: ID, invoiceId: ID, sourceRef: { type: ["string", "null"] }, method: { enum: ["CASH", "CARD"] }, amount: { type: "number", exclusiveMinimum: 0 }, currency: { type: "string", minLength: 3, maxLength: 3 } }, required: ["paymentId", "invoiceId", "method", "amount", "currency"] },
    example: { aggregateId: "pay_01JF3ZK000", data: { paymentId: "pay_01JF3ZK000", invoiceId: "inv_01JF3ZJ000", sourceRef: "bk_01JF3ZG000", method: "CASH", amount: 450, currency: "EGP" } },
  },
  // ---- Identity (Kiorly Account, KX-04 KA05/KA07) ----
  {
    type: "subject.deleted", producer: "kiorly-account", aggregateType: "Subject", status: "v2-draft",
    description: "Subject account deleted (KA07). Products must delete or anonymise non-legally-required data; legal records are retained.",
    data: { properties: { sub: ID, deletedAt: TS, requestedBy: { enum: ["subject", "operator", "guardian"] }, retainLegalRecords: { type: "boolean" } }, required: ["sub", "deletedAt"] },
    example: { aggregateId: "sub_01JF3Z0001", data: { sub: "sub_01JF3Z0001", deletedAt: "2027-04-01T08:00:00.000Z", requestedBy: "subject" } },
  },
  {
    type: "session.revoked", producer: "kiorly-account", aggregateType: "Session", status: "v2-draft",
    description: "Back-channel logout (KA05): revoke the product sessions bound to this sub and/or sid.",
    data: { properties: { sub: ID, sid: ID, revokedAt: TS, reason: { enum: ["logout", "remote_revoke", "reuse_detected", "password_or_credential_change", "admin"] } }, required: ["sub", "revokedAt"]},
    example: { aggregateId: "sid_01JF3ZF000", data: { sub: "sub_01JF3Z0001", sid: "sid_01JF3ZF000", revokedAt: "2027-04-01T08:00:00.000Z", reason: "remote_revoke" } },
  },
  {
    type: "guardian.link.changed", producer: "kiorly-account", aggregateType: "GuardianLink", status: "v2-draft",
    description: "A guardian <-> dependant link was created, activated (co-guardian accepted), revoked or expired at the age of majority (KA06). Identifiers and relationship facts only; no clinical data (ADR-013). Additive in 1.2.0.",
    data: {
      properties: {
        linkId: ID, guardianSub: ID, dependantSub: ID,
        change: { enum: ["created", "activated", "revoked", "expired"] },
        relationship: { enum: ["parent", "legal_guardian", "grandparent", "other_relative"] },
        evidenceType: { enum: ["self_declared", "birth_certificate_ref", "court_order_ref", "provider_attested"] },
        reason: { type: "string", description: "For revoked/expired, e.g. age_of_majority, revoked_by_guardian, guardian_deleted." },
        expiresAt: { ...TS, description: "Age-of-majority expiry of the link." },
        effectiveAt: TS,
      },
      required: ["linkId", "guardianSub", "dependantSub", "change", "effectiveAt"],
    },
    example: { aggregateId: "gl_01JF3ZG000", data: { linkId: "gl_01JF3ZG000", guardianSub: "sub_01JF3Z0001", dependantSub: "sub_01JF3Z0002", change: "created", relationship: "parent", evidenceType: "self_declared", expiresAt: "2044-05-01T00:00:00.000Z", effectiveAt: "2026-11-19T08:00:00.000Z" } },
  },
  {
    type: "membership.changed", producer: "kiorly-account", aggregateType: "Membership", status: "v2-draft",
    description: "An organisation membership hint was added, changed or removed (KA09). Hint only: the product decides permissions. No clinical data. Additive in 1.2.0.",
    data: {
      properties: {
        orgId: ID, sub: ID, roleHint: { type: "string", description: "Role hint, e.g. owner, admin, doctor, nurse, receptionist, finance, pharmacist, lab_technician, staff." },
        change: { enum: ["added", "removed", "role_changed"] }, at: TS,
      },
      required: ["orgId", "sub", "roleHint", "change", "at"],
    },
    example: { aggregateId: "org_01JF3ZH000:sub_01JF3Z0001", data: { orgId: "org_01JF3ZH000", sub: "sub_01JF3Z0001", roleHint: "doctor", change: "added", at: "2026-11-19T08:00:00.000Z" } },
  },
  {
    type: "account.merged", producer: "kiorly-account", aggregateType: "Account", status: "v2-draft",
    description: "Two Passports were merged after operator review, or a merge was reversed (KA08). Products merge or split their OWN patient links separately and with review; this event never implies a clinical merge. Additive in 1.2.0.",
    data: {
      properties: {
        linkId: ID, primarySub: ID, mergedSub: ID, change: { enum: ["merged", "reversed"] }, reversible: { type: "boolean" }, at: TS,
      },
      required: ["linkId", "primarySub", "mergedSub", "change", "at"],
    },
    example: { aggregateId: "sub_01JF3Z0001", data: { linkId: "lk_01JF3ZJ000", primarySub: "sub_01JF3Z0001", mergedSub: "sub_01JF3Z0003", change: "merged", reversible: true, at: "2026-11-19T08:00:00.000Z" } },
  },
  // ---- Feature-flag control plane ----
  {
    type: "flag.changed", producer: "kiorly-control-plane", aggregateType: "Flag", status: "v2-draft",
    description: "A flag changed in the control plane. Products refresh their snapshot immediately (delivered to POST /api/v1/feature-flags/kiorly/changed, HMAC).",
    data: {
      properties: {
        product: { enum: ["kiorly-clinic", "kiorly", "kiorly-account", "kiorly-pharmacy", "kiorly-lab"] },
        key: ID, scope: { enum: ["global", "market", "org"] }, scopeId: { type: ["string", "null"], description: "Market code or org id; null for global." },
        previousValue: { enum: ["ON", "OFF", "INHERIT"] }, newValue: { enum: ["ON", "OFF", "INHERIT"] },
        snapshotVersion: { type: "integer", minimum: 0 }, changedAt: TS, reason: S, actor: S, expiresAt: { ...TS, description: "Optional auto-revert time for an OFF." },
      },
      required: ["product", "key", "scope", "newValue", "snapshotVersion", "changedAt"],
    },
    example: { aggregateId: "kiorly.marketplace", data: { product: "kiorly-clinic", key: "kiorly.marketplace", scope: "market", scopeId: "EG", previousValue: "INHERIT", newValue: "OFF", snapshotVersion: 42, changedAt: "2027-05-01T09:00:00.000Z", reason: "PSP incident", actor: "ops@kiorly.com" } },
  },

  // ---- Rev 2.3 home visits, safety, care plans, cross-tenant sharing (KX-09 §04 v2.3, KX-05 §08, KX-23; additive in 1.5.0) ----
  {
    type: "HOME_VISIT_ASSIGNED", producer: "kiorly-clinic", aggregateType: "Appointment", status: "v2-draft", group: "rev23",
    description: "A clinician was assigned to a HOME visit (Clinic or Nurse edition; for agencies this is the dispatcher's assignment, shown to the patient before arrival, KNKX01). Carries the assignee's display name, photo URL and verification badge only. Never a phone number, address or coordinates (KX-09 §04). Ordered per appointment aggregate.",
    data: {
      properties: {
        appointmentId: ID, clinicId: ID,
        externalReference: { ...NSTR, description: "Kiorly booking reference (kx_bk_...) for marketplace bookings." },
        serviceLocation: { const: "HOME" },
        assignee: {
          type: "object",
          properties: {
            clinicianId: ID, displayName: ID,
            photoUrl: { type: ["string", "null"], format: "uri" },
            badge: { ...NSTR, description: "Profession badge text, e.g. 'Verified nurse' (PRVER02)." },
            profession: PROFESSION,
            phone: false, mobile: false, email: false,
          },
          required: ["clinicianId", "displayName"],
        },
        assignedAt: TS,
        ...NO_LOCATION, ...AGG,
      },
      required: ["appointmentId", "clinicId", "serviceLocation", "assignee", "assignedAt"],
    },
    example: { aggregateId: "apt_01JF3ZH001", data: { appointmentId: "apt_01JF3ZH001", clinicId: "clinic_01JF3Z7ZZZ", externalReference: "kx_bk_01JF3ZH000", serviceLocation: "HOME", assignee: { clinicianId: "clin_01JF3ZN001", displayName: "Nurse Mona Adel", photoUrl: "https://cdn.kiorly.com/p/clin_01JF3ZN001.jpg", badge: "Verified nurse", profession: "NURSE" }, assignedAt: "2027-03-05T07:30:00.000Z", aggregateType: "Appointment", aggregateId: "apt_01JF3ZH001" } },
  },
  {
    type: "HOME_VISIT_EN_ROUTE", producer: "kiorly-clinic", aggregateType: "Appointment", status: "v2-draft", group: "rev23",
    description: "The assigned clinician tapped 'On my way' (address is revealed to them at this point; it is never in this event). Ordered per appointment aggregate. Optional coarse ETA only: no coordinates, no address, no phone.",
    data: {
      properties: {
        appointmentId: ID, clinicId: ID,
        externalReference: { ...NSTR, description: "Kiorly booking reference (kx_bk_...) for marketplace bookings." },
        serviceLocation: { const: "HOME" },
        enRouteAt: TS,
        etaMinutes: { type: "integer", minimum: 0, maximum: 480, description: "Optional coarse ETA in minutes from enRouteAt." },
        ...NO_LOCATION, ...AGG,
      },
      required: ["appointmentId", "clinicId", "serviceLocation", "enRouteAt"],
    },
    example: { aggregateId: "apt_01JF3ZH001", data: { appointmentId: "apt_01JF3ZH001", clinicId: "clinic_01JF3Z7ZZZ", externalReference: "kx_bk_01JF3ZH000", serviceLocation: "HOME", enRouteAt: "2027-03-05T09:40:00.000Z", etaMinutes: 25, aggregateType: "Appointment", aggregateId: "apt_01JF3ZH001" } },
  },
  {
    type: "HOME_VISIT_ABORTED_UNSAFE", producer: "kiorly-clinic", aggregateType: "Appointment", status: "v2-draft", group: "rev23",
    description: "The clinician used 'Leave visit - unsafe' (BR61). Goes to Kiorly ops. It is never a no-show and never forfeits the deposit without human review: noShow is const false and depositAction is const HOLD_FOR_REVIEW (KX-09 §09 hold-for-review ledger state). Reason is a category only (no free text), location at district level only.",
    data: {
      properties: {
        appointmentId: ID, clinicId: ID,
        externalReference: { ...NSTR, description: "Kiorly booking reference (kx_bk_...) for marketplace bookings." },
        serviceLocation: { const: "HOME" },
        abortedAt: TS,
        reasonCategory: { enum: ["THREAT_OR_VIOLENCE", "UNSAFE_ENVIRONMENT", "PATIENT_IMPAIRED_OR_AGGRESSIVE", "OTHER"], description: "Assumption: narrowest category set; no free text (may contain PHI/address)." },
        noShow: { const: false },
        depositAction: { const: "HOLD_FOR_REVIEW" },
        district: { type: "string", description: "District code only." },
        reason: false,
        ...NO_LOCATION, ...AGG,
      },
      required: ["appointmentId", "clinicId", "serviceLocation", "abortedAt", "reasonCategory", "noShow", "depositAction"],
    },
    example: { aggregateId: "apt_01JF3ZH001", data: { appointmentId: "apt_01JF3ZH001", clinicId: "clinic_01JF3Z7ZZZ", externalReference: "kx_bk_01JF3ZH000", serviceLocation: "HOME", abortedAt: "2027-03-05T10:05:00.000Z", reasonCategory: "UNSAFE_ENVIRONMENT", noShow: false, depositAction: "HOLD_FOR_REVIEW", district: "nasr-city", aggregateType: "Appointment", aggregateId: "apt_01JF3ZH001" } },
  },
  {
    type: "SAFETY_ALERT_RAISED", producer: "kiorly-clinic", aggregateType: "SafetyAlert", status: "v2-draft", group: "rev23",
    description: "A home-visit safety alert (safety-timer expiry, SOS or unsafe abort; never a flag, ADR-025). Delivered to the organization's safety contact and, for Kiorly bookings, Kiorly ops within 60 s; the producer raises an on-call alarm if undelivered, and escalates to Kiorly ops on-call / org owner after 10 min without acknowledgement (KX-09 §08). No address, coordinates, phone or free text.",
    data: {
      properties: {
        alertId: ID, clinicId: ID,
        appointmentId: ID,
        externalReference: { ...NSTR, description: "Kiorly booking reference (kx_bk_...) when the visit came from Kiorly." },
        kind: { enum: ["TIMER_EXPIRED", "SOS", "UNSAFE_ABORT"] },
        raisedAt: TS,
        deliverTo: { type: "array", minItems: 1, uniqueItems: true, items: { enum: ["ORG_SAFETY_CONTACT", "KIORLY_OPS"] } },
        deliverWithinSeconds: { const: 60 },
        district: { type: "string", description: "District code only." },
        message: false,
        ...NO_LOCATION, ...AGG,
      },
      required: ["alertId", "clinicId", "kind", "raisedAt", "deliverTo", "deliverWithinSeconds"],
    },
    example: { aggregateId: "alert_01JF3ZS001", data: { alertId: "alert_01JF3ZS001", clinicId: "clinic_01JF3Z7ZZZ", appointmentId: "apt_01JF3ZH001", externalReference: "kx_bk_01JF3ZH000", kind: "SOS", raisedAt: "2027-03-05T09:58:00.000Z", deliverTo: ["ORG_SAFETY_CONTACT", "KIORLY_OPS"], deliverWithinSeconds: 60, district: "nasr-city", aggregateType: "SafetyAlert", aggregateId: "alert_01JF3ZS001" } },
  },
  {
    type: "CARE_PLAN_CONFIRMED", producer: "kiorly-clinic", aggregateType: "CarePlan", status: "v2-draft", group: "rev23",
    description: "DRAFT (phase P3, Nurse edition, nurse.care_plans / gate GKN1): the provider confirmed a care plan requested through POST /marketplace/v1/care-plan-requests. Carries the schedule with appointment IDs only; no clinical content, no address.",
    data: {
      properties: {
        carePlanId: ID, clinicId: ID,
        requestRef: { ...NSTR, description: "requestRef of the Kiorly care-plan request, when it originated there." },
        edition: { const: "NURSE" },
        confirmedAt: TS,
        visits: {
          type: "array", minItems: 1,
          items: { type: "object", properties: { appointmentId: ID, startsAt: TS, endsAt: TS, serviceLocation: SERVICE_LOCATION }, required: ["appointmentId", "startsAt"] },
        },
        ...NO_LOCATION, ...AGG,
      },
      required: ["carePlanId", "clinicId", "confirmedAt", "visits"],
    },
    example: { aggregateId: "cp_01JF3ZP001", data: { carePlanId: "cp_01JF3ZP001", clinicId: "clinic_01JF3Z7ZZZ", requestRef: "kx_cpr_01JF3ZP000", edition: "NURSE", confirmedAt: "2027-03-05T08:00:00.000Z", visits: [{ appointmentId: "apt_01JF3ZH101", startsAt: "2027-03-06T09:00:00.000Z", endsAt: "2027-03-06T09:45:00.000Z", serviceLocation: "HOME" }, { appointmentId: "apt_01JF3ZH102", startsAt: "2027-03-07T09:00:00.000Z", endsAt: "2027-03-07T09:45:00.000Z", serviceLocation: "HOME" }], aggregateType: "CarePlan", aggregateId: "cp_01JF3ZP001" } },
  },
  {
    type: "CARE_PLAN_SUGGESTED", producer: "kiorly-clinic", aggregateType: "Encounter", status: "v2-draft", group: "growth",
    description: "Optional (1.13.0): the treating clinician of a signed visit suggested follow-up care at home (a Nurse care plan). A prompt only: it carries ids and a time, never the reason, the diagnosis or any note, and it is sent only when the patient's VISIT_SUMMARY record-share consent is active. Kiorly may show the patient a card; the patient decides. Absent = Kiorly follows any attended visit of the last 30 days.",
    data: { properties: { patientId: ID, encounterId: ID, clinicId: ID, appointmentId: ID, suggestedAt: TS, ...AGG }, required: ["patientId", "encounterId", "clinicId", "suggestedAt"] },
    example: { aggregateId: "enc_01JF3ZB000", data: { patientId: "pat_01JF3Z0000", encounterId: "enc_01JF3ZB000", clinicId: "clinic_01JF3Z7ZZZ", appointmentId: "apt_01JF3ZH001", suggestedAt: "2027-03-05T11:20:00.000Z", aggregateType: "Encounter", aggregateId: "enc_01JF3ZB000" } },
  },
  {
    type: "CARE_PLAN_ENDED", producer: "kiorly-clinic", aggregateType: "CarePlan", status: "v2-draft", group: "rev23",
    description: "DRAFT (phase P3, Nurse edition): a confirmed care plan ended. Follow-up visits of a care plan are never charged a Kiorly fee (KX-23). IDs and counts only.",
    data: {
      properties: {
        carePlanId: ID, clinicId: ID,
        requestRef: { ...NSTR, description: "requestRef of the Kiorly care-plan request, when it originated there." },
        endedAt: TS,
        reason: { enum: ["COMPLETED", "CANCELLED_BY_PATIENT", "CANCELLED_BY_PROVIDER", "EXPIRED"], description: "Assumption: narrowest set; no clinical reason." },
        visitsCompleted: { type: "integer", minimum: 0 },
        cancelledAppointmentIds: { type: "array", items: ID },
        ...NO_LOCATION, ...AGG,
      },
      required: ["carePlanId", "clinicId", "endedAt", "reason"],
    },
    example: { aggregateId: "cp_01JF3ZP001", data: { carePlanId: "cp_01JF3ZP001", clinicId: "clinic_01JF3Z7ZZZ", requestRef: "kx_cpr_01JF3ZP000", endedAt: "2027-03-12T10:00:00.000Z", reason: "COMPLETED", visitsCompleted: 7, cancelledAppointmentIds: [], aggregateType: "CarePlan", aggregateId: "cp_01JF3ZP001" } },
  },
  {
    type: "ReferralIssued", producer: "kiorly-clinic", aggregateType: "Referral", status: "v2-draft", group: "rev23",
    description: "A clinic issued a referral to a clinic of another tenant (e.g. physiotherapy, PT04) through Kiorly. A patient consent token is required (KX-09 §04). Carries a secure link and ids only; the referral content is fetched by the receiver with the consent token, never embedded here.",
    data: {
      properties: {
        referralId: ID, fromClinicId: ID,
        toClinicId: { type: "string", minLength: 1, description: "Receiving clinic when the patient chose one; otherwise the receiver is resolved by Kiorly." },
        toProfession: PROFESSION,
        patientRef: { type: "string", minLength: 1, description: "Kiorly subject or Kiorly patient reference; never a national ID." },
        referrerId: ID,
        consentToken: { type: "string", minLength: 1, description: "Opaque token derived from the patient's active record-share grant (rsc_...)." },
        issuedAt: TS,
        expiresAt: TS,
        secureLink: { type: "string", format: "uri" },
        diagnosis: false, notes: false, content: false,
        ...AGG,
      },
      required: ["referralId", "fromClinicId", "patientRef", "referrerId", "consentToken", "issuedAt"],
    },
    example: { aggregateId: "ref_01JF3ZR001", data: { referralId: "ref_01JF3ZR001", fromClinicId: "clinic_01JF3Z7ZZZ", toProfession: "PHYSIOTHERAPIST", patientRef: "sub_01JF3Z0001", referrerId: "clin_01JF3Z7AAA", consentToken: "ct_01JF3ZR111", issuedAt: "2027-03-05T11:12:00.000Z", expiresAt: "2027-06-05T11:12:00.000Z", secureLink: "https://app.kiorly.com/r/ref_abc123", aggregateType: "Referral", aggregateId: "ref_01JF3ZR001" } },
  },
  {
    type: "MedicationOrderShared", producer: "kiorly-clinic", aggregateType: "DoctorOrder", status: "v2-draft", group: "rev23",
    description: "A doctor's signed medication order was shared with a Nurse-edition tenant through Kiorly consent (a nurse may only administer against a doctor's order, BR57; MAR checks are never a flag). Carries the signed order version, expiry and a secure link only: medicine lines, doses and clinical text are never embedded.",
    data: {
      properties: {
        orderId: ID, fromClinicId: ID,
        toClinicId: { type: "string", minLength: 1, description: "Receiving Nurse-edition tenant (organization of one for a solo nurse)." },
        patientRef: { type: "string", minLength: 1, description: "Kiorly subject or Kiorly patient reference; never a national ID." },
        prescriberId: ID,
        orderVersion: { type: "integer", minimum: 1 },
        signedAt: TS,
        expiresAt: TS,
        consentToken: { type: "string", minLength: 1, description: "Opaque token derived from the patient's active record-share grant (rsc_...)." },
        secureLink: { type: "string", format: "uri" },
        items: false, medications: false, lines: false,
        ...AGG,
      },
      required: ["orderId", "fromClinicId", "patientRef", "prescriberId", "orderVersion", "signedAt", "expiresAt", "consentToken"],
    },
    example: { aggregateId: "ord_01JF3ZO001", data: { orderId: "ord_01JF3ZO001", fromClinicId: "clinic_01JF3Z7ZZZ", toClinicId: "clinic_01JF3ZNNNN", patientRef: "sub_01JF3Z0001", prescriberId: "clin_01JF3Z7AAA", orderVersion: 2, signedAt: "2027-03-05T11:00:00.000Z", expiresAt: "2027-03-19T11:00:00.000Z", consentToken: "ct_01JF3ZO111", secureLink: "https://app.kiorly.com/o/ord_abc123", aggregateType: "DoctorOrder", aggregateId: "ord_01JF3ZO001" } },
  },

  // ---- Growth engine (additive in 1.10.0; ARCH section 8). Cross-product: CommissionAdjusted, PatientConsentUpdated. Internal (same names on the internal outbox, never delivered to partners): AttributionAssigned, PatientAcquisitionRecorded, ReferralLinkCreated. ----
  {
    type: "CommissionAdjusted", producer: "kiorly-clinic", aggregateType: "Appointment", status: "v2-draft", group: "growth",
    description: "A commission charge amount was waived or changed (for example a PROVIDER_LED_EVIDENCE dispute was approved). A full reversal stays COMMISSION_CHARGE_REVERSED. Carries the decision that explains it. No patient data.",
    data: {
      properties: {
        chargeId: ID, appointmentId: ID,
        previousAmount: { type: "string", pattern: "^-?\\d+(\\.\\d{1,2})?$", description: "Decimal string, 2 dp." },
        adjustedAmount: { type: "string", pattern: "^-?\\d+(\\.\\d{1,2})?$", description: "Decimal string, 2 dp; 0.00 when waived." },
        currency: { type: "string", minLength: 3, maxLength: 3 },
        reason: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,63}$", description: "Machine reason, e.g. PROVIDER_LED_EVIDENCE, GOODWILL_WAIVER, POLICY_CORRECTION." },
        feeBasisMinor: { type: "integer", minimum: 0, description: "Fee the Kiorly fee was computed on, before any sponsored discount (additive, 1.12.0; policy SPONSORED_PROMOTION_POLICY.commissionBasis)." }, sponsoredDiscountMinor: { type: "integer", minimum: 0, description: "Provider-sponsored discount on the booking, informational: it never changes chargeability or attribution (additive, 1.12.0)." }, basisPolicyVersion: { type: "string", minLength: 1, maxLength: 64, description: "Version id of the policy that fixed the basis (additive, 1.12.0)." }, decisionRef: ACQ_DECISION_REF, origin: ACQ_ORIGIN, policyVersion: ACQ_POLICY_VERSION, adjustedAt: TS, ...AGG,
      },
      required: ["chargeId", "appointmentId", "previousAmount", "adjustedAmount", "currency", "reason", "adjustedAt"],
    },
    example: { aggregateId: "apt_01JF3Z8Q0K", data: { chargeId: "chg_01JF3Z9AAA", appointmentId: "apt_01JF3Z8Q0K", previousAmount: "40.00", adjustedAmount: "0.00", currency: "EGP", reason: "PROVIDER_LED_EVIDENCE", decisionRef: "cdc_01JF3ZA000", origin: "PROVIDER_LED", policyVersion: "agp_01JF3Z0000", adjustedAt: "2027-03-12T10:00:00.000Z", aggregateType: "Appointment", aggregateId: "apt_01JF3Z8Q0K" } },
  },
  {
    type: "PatientConsentUpdated", producer: "kiorly", aggregateType: "PatientConsent", status: "v2-draft", group: "growth",
    description: "A patient or visitor granted or withdrew a consent purpose. The payload carries an opaque subject reference only: no name, phone, email or health data. Append-only history; the latest row wins; withdrawal is effective for the send gate within 60 seconds.",
    data: {
      properties: {
        subRef: { type: "string", minLength: 1, description: "Opaque reference to the subject used internally; never the Passport sub of a partner-visible patient." },
        purpose: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,48}$", description: "ANALYTICS_MEASUREMENT, MARKETING_WHATSAPP, MARKETING_SMS, MARKETING_EMAIL, MARKETING_PUSH or a purpose added later." },
        channel: { type: "string", pattern: "^[A-Z][A-Z0-9_]{1,24}$", description: "Optional channel when the purpose is channel-specific." },
        granted: { type: "boolean" },
        textVersion: { type: "string", minLength: 1, maxLength: 64, description: "Id of the exact approved wording (AR and EN) shown to the person. Placeholder until counsel approves." },
        source: { enum: ["web", "app", "whatsapp", "widget", "ops-import"] },
        at: TS, ...AGG,
      },
      required: ["subRef", "purpose", "granted", "textVersion", "source", "at"],
    },
    example: { aggregateId: "cns_01JF3ZB000", data: { subRef: "sref_01JF3ZB111", purpose: "MARKETING_WHATSAPP", channel: "WHATSAPP", granted: false, textVersion: "TODO_NEEDS_HUMAN_v0", source: "app", at: "2027-03-12T10:00:00.000Z", aggregateType: "PatientConsent", aggregateId: "cns_01JF3ZB000" } },
  },
  {
    type: "AttributionAssigned", producer: "kiorly", aggregateType: "BookingIntent", status: "v2-draft", group: "growth",
    description: "INTERNAL (Kiorly outbox only, not delivered to partners). The deterministic attribution function produced a decision for a booking. One per booking and policy version.",
    data: { properties: { bookingId: ID, decisionId: ID, origin: ACQ_ORIGIN, reason: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,63}$" }, policyVersion: ACQ_POLICY_VERSION, market: { type: "string", pattern: "^[A-Z]{2}$" }, decidedAt: TS, ...AGG }, required: ["bookingId", "decisionId", "origin", "reason", "policyVersion"] },
    example: { aggregateId: "bk_01JF3ZC000", data: { bookingId: "bk_01JF3ZC000", decisionId: "atd_01JF3ZC111", origin: "PROVIDER_LED", reason: "EXPLICIT_PROVIDER_CHANNEL", policyVersion: "agp_01JF3Z0000", market: "EG", decidedAt: "2027-03-04T09:12:44.000Z", aggregateType: "BookingIntent", aggregateId: "bk_01JF3ZC000" } },
  },
  {
    type: "PatientAcquisitionRecorded", producer: "kiorly", aggregateType: "PatientProfile", status: "v2-draft", group: "growth",
    description: "INTERNAL (Kiorly outbox only). The first time a subject receives an acquisition origin (registration or first booking). Origin, source kind and market only: no identifiers beyond the aggregate.",
    data: { properties: { origin: ACQ_ORIGIN, sourceKind: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,32}$" }, market: { type: "string", pattern: "^[A-Z]{2}$" }, product: { ...PRODUCT, description: "Aggregate rollup dimension (1.13.0, optional). Absent = CLINIC." }, recordedAt: TS, ...AGG }, required: ["origin", "sourceKind", "market"] },
    example: { aggregateId: "pp_01JF3ZD000", data: { origin: "MARKETPLACE", sourceKind: "ORGANIC_SEARCH", market: "EG", recordedAt: "2027-03-04T09:12:44.000Z", aggregateType: "PatientProfile", aggregateId: "pp_01JF3ZD000" } },
  },
  {
    type: "ReferralLinkCreated", producer: "kiorly-clinic", producers: ["kiorly-clinic", "kiorly-pharmacy", "kiorly-lab"], aggregateType: "ProviderReferralLink", status: "v2-draft", group: "growth",
    description: "A provider created a referral link or QR. Since 1.11.0 the Clinic delivers it to Kiorly through its outbox with the organisation reference (`orgRef`), so the link registry knows a code before its first signed token. Link code, scope, channel and organisation reference only: never patient data.",
    data: { properties: { linkCode: { type: "string", pattern: "^[0-9A-HJKMNP-TV-Z]{8}$", description: "8 Crockford base32 characters (no I, L, O, U); ARCH section 4.2." }, ownerScope: { enum: ["ORG", "CLINIC", "BRANCH", "DOCTOR", "DESK"] }, channelKind: { enum: ["WEB_LINK", "QR_POSTER", "QR_DESK", "SOCIAL", "SMS", "WHATSAPP_SHARE", "EMAIL_SIG", "GOOGLE_PROFILE"] }, orgRef: LINK_ORG_REF, clinicRef: { type: ["string", "null"], description: "Clinic the link belongs to, when scoped to one. Additive in 1.11.0." }, product: PRODUCT, createdAt: TS, ...AGG }, required: ["linkCode", "ownerScope", "channelKind"] },
    example: { aggregateId: "prl_01JF3ZE000", data: { linkCode: "7K2M9X4Q", ownerScope: "DOCTOR", channelKind: "QR_DESK", orgRef: "ten_01JF3Z0000", clinicRef: "clinic_01JF3Z7ZZZ", createdAt: "2027-03-04T09:12:44.000Z", aggregateType: "ProviderReferralLink", aggregateId: "prl_01JF3ZE000" } },
  },
  {
    type: "ReferralLinkRevoked", producer: "kiorly-clinic", producers: ["kiorly-clinic", "kiorly-pharmacy", "kiorly-lab"], aggregateType: "ProviderReferralLink", status: "v2-draft", group: "growth",
    description: "A provider revoked a referral link or QR (1.11.0, additive). Delivered to Kiorly through the Clinic outbox so the link registry stops treating the code as provider-led for NEW bookings; a still-valid signed `lt` of this code no longer decides PROVIDER_LED. Revocation can only remove a fee, never add one. Link code and organisation reference only: never patient data.",
    data: { properties: { linkCode: { type: "string", pattern: "^[0-9A-HJKMNP-TV-Z]{8}$", description: "8 Crockford base32 characters (ARCH section 4.2)." }, orgRef: LINK_ORG_REF, clinicRef: { type: ["string", "null"] }, revokedAt: TS, reason: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,63}$", description: "Optional machine reason, e.g. PROVIDER_REQUEST, ABUSE, REPLACED." }, product: PRODUCT, ...AGG }, required: ["linkCode", "orgRef", "revokedAt"] },
    example: { aggregateId: "prl_01JF3ZE000", data: { linkCode: "7K2M9X4Q", orgRef: "ten_01JF3Z0000", clinicRef: "clinic_01JF3Z7ZZZ", revokedAt: "2027-03-20T08:00:00.000Z", reason: "PROVIDER_REQUEST", aggregateType: "ProviderReferralLink", aggregateId: "prl_01JF3ZE000" } },
  },
  // ===================== 1.12.0 (additive): growth Phase 2 =====================
  {
    type: "CampaignCreated", producer: "kiorly", aggregateType: "GrowthCampaign", status: "v2-draft", group: "growth",
    description: "INTERNAL (Kiorly outbox only). An ops user created a campaign plan (never an ad-platform object). Ids, market, channel labels and budget figures only: no patient data (1.12.0).",
    data: { properties: { campaignId: ID, market: MARKET, key: { type: "string", pattern: "^[a-z0-9][a-z0-9-]{1,47}$" }, objective: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,31}$" }, channels: { type: "array", items: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,31}$" }, maxItems: 12 }, budgetTotalMinor: { type: "integer", minimum: 1 }, currency: { type: "string", minLength: 3, maxLength: 3 }, createdAt: TS, ...AGG }, required: ["campaignId", "market", "key", "objective", "budgetTotalMinor", "currency"] },
    example: { aggregateId: "cmp_01JF3ZF000", data: { campaignId: "cmp_01JF3ZF000", market: "EG", key: "ramadan-checkup", objective: "AWARENESS", channels: ["ORGANIC_SEARCH", "EMAIL"], budgetTotalMinor: 5000000, currency: "EGP", createdAt: "2027-03-04T09:12:44.000Z", aggregateType: "GrowthCampaign", aggregateId: "cmp_01JF3ZF000" } },
  },
  {
    type: "CampaignStatusChanged", producer: "kiorly", aggregateType: "GrowthCampaign", status: "v2-draft", group: "growth",
    description: "INTERNAL. A campaign moved between states (DRAFT, PENDING_APPROVAL, SCHEDULED, ACTIVE, PAUSED, COMPLETED, ARCHIVED). One event per transition, idempotent on (campaignId, to, at). Reason code only, never free text about people (1.12.0).",
    data: { properties: { campaignId: ID, market: MARKET, from: CAMPAIGN_STATUS, to: CAMPAIGN_STATUS, reasonCode: REASON_CODE, actorKind: { enum: ["USER", "SYSTEM"] }, at: TS, ...AGG }, required: ["campaignId", "from", "to", "reasonCode", "at"] },
    example: { aggregateId: "cmp_01JF3ZF000", data: { campaignId: "cmp_01JF3ZF000", market: "EG", from: "ACTIVE", to: "PAUSED", reasonCode: "BUDGET", actorKind: "SYSTEM", at: "2027-03-12T10:00:00.000Z", aggregateType: "GrowthCampaign", aggregateId: "cmp_01JF3ZF000" } },
  },
  {
    type: "CampaignBudgetThresholdReached", producer: "kiorly", aggregateType: "GrowthCampaign", status: "v2-draft", group: "growth",
    description: "INTERNAL. Approved spend crossed a budget alert threshold (50, 80 or 100 percent of the total budget). Emitted once per threshold per campaign (1.12.0).",
    data: { properties: { campaignId: ID, market: MARKET, thresholdBp: { enum: [5000, 8000, 10000] }, utilisationBp: { type: "integer", minimum: 0 }, spentMinor: { type: "integer", minimum: 0 }, budgetTotalMinor: { type: "integer", minimum: 1 }, at: TS, ...AGG }, required: ["campaignId", "thresholdBp", "utilisationBp", "at"] },
    example: { aggregateId: "cmp_01JF3ZF000", data: { campaignId: "cmp_01JF3ZF000", market: "EG", thresholdBp: 8000, utilisationBp: 8120, spentMinor: 4060000, budgetTotalMinor: 5000000, at: "2027-03-12T10:00:00.000Z", aggregateType: "GrowthCampaign", aggregateId: "cmp_01JF3ZF000" } },
  },
  {
    type: "CampaignApprovalDecided", producer: "kiorly", aggregateType: "GrowthCampaign", status: "v2-draft", group: "growth",
    description: "INTERNAL. A second ops user approved or rejected a campaign activation, budget increase or reactivation (maker-checker). The decider is never the requester (1.12.0).",
    data: { properties: { campaignId: ID, approvalId: ID, kind: { enum: ["ACTIVATE", "BUDGET_INCREASE", "REACTIVATE"] }, decision: { enum: ["APPROVED", "REJECTED"] }, snapshotHash: { type: "string", pattern: "^[0-9a-f]{64}$" }, decidedAt: TS, ...AGG }, required: ["campaignId", "approvalId", "kind", "decision", "decidedAt"] },
    example: { aggregateId: "cmp_01JF3ZF000", data: { campaignId: "cmp_01JF3ZF000", approvalId: "cma_01JF3ZF111", kind: "ACTIVATE", decision: "APPROVED", snapshotHash: "a".repeat(64), decidedAt: "2027-03-05T09:00:00.000Z", aggregateType: "GrowthCampaign", aggregateId: "cmp_01JF3ZF000" } },
  },
  {
    type: "ReferralCodeIssued", producer: "kiorly", aggregateType: "ReferralCode", status: "v2-draft", group: "growth",
    description: "INTERNAL. A patient referral code was issued (8 Crockford base32 characters). Opaque references only: no name, phone or email (1.12.0).",
    data: { properties: { codeRef: ID, market: MARKET, code: { type: "string", pattern: "^[0-9A-HJKMNP-TV-Z]{8}$" }, issuedAt: TS, ...AGG }, required: ["codeRef", "code", "issuedAt"] },
    example: { aggregateId: "rfc_01JF3ZG000", data: { codeRef: "rfc_01JF3ZG000", market: "EG", code: "7K2M9X4Q", issuedAt: "2027-03-04T09:12:44.000Z", aggregateType: "ReferralCode", aggregateId: "rfc_01JF3ZG000" } },
  },
  {
    type: "ReferralRelationshipCreated", producer: "kiorly", aggregateType: "ReferralRelationship", status: "v2-draft", group: "growth",
    description: "INTERNAL. An invited person claimed a patient referral code and a relationship was recorded. Opaque references only (1.12.0).",
    data: { properties: { relationshipRef: ID, market: MARKET, ruleVersion: { type: "string", minLength: 1, maxLength: 64 }, createdAt: TS, ...AGG }, required: ["relationshipRef", "createdAt"] },
    example: { aggregateId: "rfr_01JF3ZG111", data: { relationshipRef: "rfr_01JF3ZG111", market: "EG", ruleVersion: "rrv_01JF3Z0000", createdAt: "2027-03-04T09:12:44.000Z", aggregateType: "ReferralRelationship", aggregateId: "rfr_01JF3ZG111" } },
  },
  {
    type: "ReferralQualified", producer: "kiorly", aggregateType: "ReferralRelationship", status: "v2-draft", group: "growth",
    description: "INTERNAL. A referral met the qualification rules (attended, hold days passed, checks passed). Never changes an attribution decision or a commission (1.12.0).",
    data: { properties: { relationshipRef: ID, market: MARKET, ruleVersion: { type: "string", minLength: 1, maxLength: 64 }, qualifiedAt: TS, ...AGG }, required: ["relationshipRef", "qualifiedAt"] },
    example: { aggregateId: "rfr_01JF3ZG111", data: { relationshipRef: "rfr_01JF3ZG111", market: "EG", ruleVersion: "rrv_01JF3Z0000", qualifiedAt: "2027-03-20T09:12:44.000Z", aggregateType: "ReferralRelationship", aggregateId: "rfr_01JF3ZG111" } },
  },
  {
    type: "ReferralRejected", producer: "kiorly", aggregateType: "ReferralRelationship", status: "v2-draft", group: "growth",
    description: "INTERNAL. A referral failed a check or expired. Machine reason code only (1.12.0).",
    data: { properties: { relationshipRef: ID, market: MARKET, reasonCode: REASON_CODE, rejectedAt: TS, ...AGG }, required: ["relationshipRef", "reasonCode", "rejectedAt"] },
    example: { aggregateId: "rfr_01JF3ZG111", data: { relationshipRef: "rfr_01JF3ZG111", market: "EG", reasonCode: "SELF_REFERRAL", rejectedAt: "2027-03-05T09:12:44.000Z", aggregateType: "ReferralRelationship", aggregateId: "rfr_01JF3ZG111" } },
  },
  ...["RewardIssued", "RewardRedeemed", "RewardReversed", "RewardExpired", "RewardHeld"].map((t) => ({
    type: t, producer: "kiorly", aggregateType: "RewardLot", status: "v2-draft", group: "growth",
    description: `INTERNAL. Reward ledger event ${t} (append-only ledger; rewards are funded by the platform marketing budget, never charged to providers, never change an attribution decision). Opaque lot reference, mode and amount only (1.12.0).`,
    data: { properties: { lotRef: ID, market: MARKET, mode: { enum: ["CREDIT", "COUPON"] }, amountMinor: { type: "integer", minimum: 1 }, currency: { type: "string", minLength: 3, maxLength: 3 }, reasonCode: REASON_CODE, idempotencyKey: { type: "string", pattern: "^rwd:[a-z0-9_-]{1,40}:[A-Za-z0-9_-]{1,64}$", description: "Format rwd:<entry type lower case>:<opaque id>." }, at: TS, ...AGG }, required: ["lotRef", "mode", "amountMinor", "currency", "reasonCode", "idempotencyKey", "at"] },
    example: { aggregateId: "rwl_01JF3ZH000", data: { lotRef: "rwl_01JF3ZH000", market: "EG", mode: "COUPON", amountMinor: 5000, currency: "EGP", reasonCode: "REFERRER_QUALIFIED", idempotencyKey: `rwd:${t.slice(6).toLowerCase()}:rfr_01JF3ZG111`, at: "2027-03-20T09:12:44.000Z", aggregateType: "RewardLot", aggregateId: "rwl_01JF3ZH000" } },
  })),
  {
    type: "AssistantConversationEscalated", producer: "kiorly", aggregateType: "AssistantSession", status: "v2-draft", group: "growth",
    description: "INTERNAL. The WhatsApp assistant handed a conversation to a human (emergency wording, repeated misunderstanding, patient request or budget breaker). Reason code only: no message text, no phone number (1.12.0).",
    data: { properties: { sessionRef: ID, market: MARKET, reasonCode: REASON_CODE, slaDueAt: TS, at: TS, ...AGG }, required: ["sessionRef", "reasonCode", "at"] },
    example: { aggregateId: "ass_01JF3ZI000", data: { sessionRef: "ass_01JF3ZI000", market: "EG", reasonCode: "PATIENT_REQUEST", slaDueAt: "2027-03-04T09:42:44.000Z", at: "2027-03-04T09:12:44.000Z", aggregateType: "AssistantSession", aggregateId: "ass_01JF3ZI000" } },
  },
  {
    type: "AssistantBudgetBreakerTripped", producer: "kiorly", aggregateType: "AssistantUsageDaily", status: "v2-draft", group: "growth",
    description: "INTERNAL. The per-market daily cost or token cap of the assistant was reached; the router answers DETERMINISTIC until the next market-local midnight or a manual reset (1.12.0).",
    data: { properties: { market: MARKET, day: { type: "string", format: "date" }, capKind: { enum: ["TOKENS", "COST"] }, usedMinor: { type: "integer", minimum: 0 }, capMinor: { type: "integer", minimum: 0 }, at: TS, ...AGG }, required: ["market", "day", "capKind", "at"] },
    example: { aggregateId: "asu_01JF3ZI111", data: { market: "EG", day: "2027-03-04", capKind: "COST", usedMinor: 200000, capMinor: 200000, at: "2027-03-04T09:12:44.000Z", aggregateType: "AssistantUsageDaily", aggregateId: "asu_01JF3ZI111" } },
  },
  {
    type: "LifecycleDecisionRecorded", producer: "kiorly", aggregateType: "LifecycleJourney", status: "v2-draft", group: "growth",
    description: "INTERNAL. Aggregate counters of lifecycle send decisions for one journey step and day: counts only, never a person, a phone number, a message body or any health data (1.12.0).",
    data: { properties: { market: MARKET, journeyKey: { type: "string", pattern: "^[a-z0-9][a-z0-9_-]{1,47}$" }, step: { type: "integer", minimum: 0 }, messageClass: { enum: ["TRANSACTIONAL", "SECURITY", "CLINICAL", "MARKETING"] }, day: { type: "string", format: "date" }, sent: { type: "integer", minimum: 0 }, skipped: { type: "integer", minimum: 0 }, ...AGG }, required: ["journeyKey", "step", "messageClass", "day", "sent", "skipped"] },
    example: { aggregateId: "ljn_01JF3ZJ000", data: { market: "EG", journeyKey: "welcome", step: 1, messageClass: "TRANSACTIONAL", day: "2027-03-04", sent: 120, skipped: 14, aggregateType: "LifecycleJourney", aggregateId: "ljn_01JF3ZJ000" } },
  },
  {
    type: "IntegrationRunFailed", producer: "kiorly", aggregateType: "GrowthIntegrationRun", status: "v2-draft", group: "growth",
    description: "INTERNAL. A read-only marketing integration pull failed (the circuit counts consecutive failures). Kind, mode and a machine error code only; never credentials or response bodies (1.12.0).",
    data: { properties: { kind: { type: "string", pattern: "^[a-z][a-z0-9_]{1,31}$" }, market: MARKET, mode: { enum: ["mock", "real"] }, errorCode: REASON_CODE, consecutiveFailures: { type: "integer", minimum: 1 }, at: TS, ...AGG }, required: ["kind", "mode", "errorCode", "at"] },
    example: { aggregateId: "gir_01JF3ZK000", data: { kind: "googleads", market: "EG", mode: "mock", errorCode: "UPSTREAM_TIMEOUT", consecutiveFailures: 2, at: "2027-03-04T09:12:44.000Z", aggregateType: "GrowthIntegrationRun", aggregateId: "gir_01JF3ZK000" } },
  },
  {
    type: "ProductAcquisitionFact", producer: "kiorly", aggregateType: "ProductAcquisition", status: "v2-draft", group: "growth",
    description: "Kiorly tells a partner product (Pharmacy, Lab, Nurse) how an order or booking that Kiorly took on its public page was acquired (1.12.0; used by Phase 4 package P4-B). Mirror of the Clinic acquisition block: origin, reason, decision and policy references, evidence hash. It can only remove a fee, never add one; today pharmacy and lab take rates are 0. Never patient data.",
    data: { properties: { factId: ID, product: { enum: ["PHARMACY", "LAB", "NURSE"] }, orgRef: LINK_ORG_REF, orderRef: { type: "string", minLength: 1, description: "The partner's own reference of the order or booking (opaque)." }, origin: ACQ_ORIGIN, reason: REASON_CODE, decisionId: ACQ_DECISION_REF, policyVersion: ACQ_POLICY_VERSION, evidenceHash: { type: "string", pattern: "^[0-9a-f]{64}$" }, linkCode: { type: "string", pattern: "^[0-9A-HJKMNP-TV-Z]{8}$" }, outcome: { enum: ["ORDERED", "COMPLETED", "CANCELLED"] }, occurredAt: TS, ...AGG }, required: ["factId", "product", "orgRef", "orderRef", "origin", "reason", "decisionId", "policyVersion", "evidenceHash", "outcome", "occurredAt"] },
    example: { aggregateId: "paf_01JF3ZL000", data: { factId: "paf_01JF3ZL000", product: "PHARMACY", orgRef: "ten_01JF3Z0000", orderRef: "ord_01JF3ZL111", origin: "PROVIDER_LED", reason: "EXPLICIT_PROVIDER_CHANNEL", decisionId: "atd_01JF3ZC111", policyVersion: "agp_01JF3Z0000", evidenceHash: "b".repeat(64), linkCode: "7K2M9X4Q", outcome: "ORDERED", occurredAt: "2027-03-04T09:12:44.000Z", aggregateType: "ProductAcquisition", aggregateId: "paf_01JF3ZL000" } },
  },
  {
    type: "ProviderVerificationUpdateRequested", producer: "kiorly-clinic", aggregateType: "ProviderVerificationUpdate", status: "v2-draft", group: "growth",
    description: "A provider asked to change a verified listing field (licence number, specialty, address, display name, photo or a document). The Clinic sends the reference, the field and evidence file references; the new value itself travels in the signed request body of the marketplace call, never in the event (1.12.0).",
    data: { properties: { requestRef: ID, orgRef: LINK_ORG_REF, clinicId: ID, field: { enum: ["LICENSE_NUMBER", "SPECIALTY", "ADDRESS", "DISPLAY_NAME", "PHOTO", "DOCUMENT"] }, evidenceCount: { type: "integer", minimum: 0, maximum: 10 }, requestedAt: TS, ...AGG }, required: ["requestRef", "orgRef", "clinicId", "field", "requestedAt"] },
    example: { aggregateId: "pvu_01JF3ZM000", data: { requestRef: "pvu_01JF3ZM000", orgRef: "ten_01JF3Z0000", clinicId: "clinic_01JF3Z7ZZZ", field: "LICENSE_NUMBER", evidenceCount: 2, requestedAt: "2027-03-04T09:12:44.000Z", aggregateType: "ProviderVerificationUpdate", aggregateId: "pvu_01JF3ZM000" } },
  },
  {
    type: "ProviderVerificationDecided", producer: "kiorly", aggregateType: "ProviderVerificationUpdate", status: "v2-draft", group: "growth",
    description: "Kiorly ops decided a provider verification update request (approved, rejected or needs more information). Delivered to the Clinic so the provider sees the outcome; the decision note is short and never contains a person's data (1.12.0).",
    data: { properties: { requestRef: ID, kiorlyRef: ID, orgRef: LINK_ORG_REF, clinicId: ID, decision: { enum: ["APPROVED", "REJECTED", "NEEDS_INFO"] }, note: { type: "string", maxLength: 300 }, decidedAt: TS, ...AGG }, required: ["requestRef", "orgRef", "clinicId", "decision", "decidedAt"] },
    example: { aggregateId: "pvu_01JF3ZM000", data: { requestRef: "pvu_01JF3ZM000", kiorlyRef: "kvr_01JF3ZM111", orgRef: "ten_01JF3Z0000", clinicId: "clinic_01JF3Z7ZZZ", decision: "NEEDS_INFO", note: "Please upload a clearer licence scan.", decidedAt: "2027-03-05T09:12:44.000Z", aggregateType: "ProviderVerificationUpdate", aggregateId: "pvu_01JF3ZM000" } },
  },
  {
    type: "WAITLIST_OFFER_CREATED", producer: "kiorly-clinic", aggregateType: "WaitlistOffer", status: "v2-draft", group: "growth",
    description: "Kiorly FS-03 created an offer for a Kiorly-sourced waitlist entry (1.12.0). Same payload as WAITLIST_OFFER, which stays the delivered event; this name is the explicit, symmetric counterpart of WAITLIST_OFFER_EXPIRED so Kiorly stays the single system of record.",
    data: { properties: { offerId: ID, waitlistRef: ID, clinicId: ID, clinicianId: ID, startsAt: TS, expiresAt: TS, ...AGG }, required: ["offerId", "waitlistRef", "clinicId", "clinicianId", "startsAt", "expiresAt"] },
    example: { aggregateId: "wo_01JF3ZN000", data: { offerId: "wo_01JF3ZN000", waitlistRef: "kx_wl_01JF3ZN111", clinicId: "clinic_01JF3Z7ZZZ", clinicianId: "cln_01JF3Z8000", startsAt: "2027-03-05T10:00:00.000Z", expiresAt: "2027-03-05T09:30:00.000Z", aggregateType: "WaitlistOffer", aggregateId: "wo_01JF3ZN000" } },
  },
  {
    type: "WAITLIST_OFFER_EXPIRED", producer: "kiorly-clinic", aggregateType: "WaitlistOffer", status: "v2-draft", group: "growth",
    description: "A waitlist offer expired or was withdrawn without a booking (1.12.0).",
    data: { properties: { offerId: ID, waitlistRef: ID, clinicId: ID, reason: { enum: ["EXPIRED", "WITHDRAWN", "SLOT_TAKEN"] }, at: TS, ...AGG }, required: ["offerId", "waitlistRef", "clinicId", "reason", "at"] },
    example: { aggregateId: "wo_01JF3ZN000", data: { offerId: "wo_01JF3ZN000", waitlistRef: "kx_wl_01JF3ZN111", clinicId: "clinic_01JF3Z7ZZZ", reason: "EXPIRED", at: "2027-03-05T09:31:00.000Z", aggregateType: "WaitlistOffer", aggregateId: "wo_01JF3ZN000" } },
  },
  // ===================== 1.12.0 (additive), Rev 2.6 amendment: two separate credit systems and sponsored promotions =====================
  // Patient credit events (Kiorly, internal) NEVER reach a clinic; provider credit events (Clinic) NEVER reach a patient surface.
  {
    type: "RefundDestinationChosen", producer: "kiorly", aggregateType: "RefundDestinationChoice", status: "v2-draft", group: "growth",
    description: "INTERNAL (Kiorly outbox only, never delivered to a clinic). The patient chose where a refund of card money goes: the original payment method (default) or Kiorly credit (an option, never forced). Immutable once the refund executed. Opaque references, no identity (1.12.0).",
    data: { properties: { choiceRef: ID, market: MARKET, refundRef: ID, choice: { enum: ["ORIGINAL", "CREDIT"] }, amountMinor: { type: "integer", minimum: 1 }, currency: { type: "string", minLength: 3, maxLength: 3 }, source: { enum: ["PATIENT_CANCEL", "PATIENT_REFUND_REQUEST"] }, chosenAt: TS, ...AGG }, required: ["choiceRef", "refundRef", "choice", "amountMinor", "currency", "chosenAt"] },
    example: { aggregateId: "rdc_01JF3ZP000", data: { choiceRef: "rdc_01JF3ZP000", market: "EG", refundRef: "rfd_01JF3ZP111", choice: "ORIGINAL", amountMinor: 25000, currency: "EGP", source: "PATIENT_CANCEL", chosenAt: "2027-03-04T09:12:44.000Z", aggregateType: "RefundDestinationChoice", aggregateId: "rdc_01JF3ZP000" } },
  },
  {
    type: "RewardRestored", producer: "kiorly", aggregateType: "RewardLot", status: "v2-draft", group: "growth",
    description: "INTERNAL. Credit used on a booking was given back because the booking was refunded or cancelled: to the same lot when it is still unexpired, otherwise to a new restored lot (1.12.0).",
    data: { properties: { lotRef: ID, restoredLotRef: ID, market: MARKET, amountMinor: { type: "integer", minimum: 1 }, currency: { type: "string", minLength: 3, maxLength: 3 }, reasonCode: REASON_CODE, at: TS, ...AGG }, required: ["lotRef", "amountMinor", "currency", "reasonCode", "at"] },
    example: { aggregateId: "rwl_01JF3ZH000", data: { lotRef: "rwl_01JF3ZH000", market: "EG", amountMinor: 15000, currency: "EGP", reasonCode: "BOOKING_CANCELLED", at: "2027-03-04T09:12:44.000Z", aggregateType: "RewardLot", aggregateId: "rwl_01JF3ZH000" } },
  },
  {
    type: "GoodwillGranted", producer: "kiorly", aggregateType: "GoodwillGrant", status: "v2-draft", group: "growth",
    description: "INTERNAL. Support granted a service-recovery coupon or credit. Reason code from a closed list; no patient identity (1.12.0).",
    data: { properties: { grantRef: ID, lotRef: ID, market: MARKET, reason: { enum: ["PROVIDER_LATE_CANCEL", "LONG_WAIT", "FAILED_BOOKING", "PAYMENT_ISSUE", "OTHER_APPROVED"] }, amountMinor: { type: "integer", minimum: 1 }, currency: { type: "string", minLength: 3, maxLength: 3 }, secondApproval: { type: "boolean" }, at: TS, ...AGG }, required: ["grantRef", "lotRef", "reason", "amountMinor", "currency", "at"] },
    example: { aggregateId: "gwg_01JF3ZQ000", data: { grantRef: "gwg_01JF3ZQ000", lotRef: "rwl_01JF3ZH111", market: "EG", reason: "LONG_WAIT", amountMinor: 5000, currency: "EGP", secondApproval: false, at: "2027-03-04T09:12:44.000Z", aggregateType: "GoodwillGrant", aggregateId: "gwg_01JF3ZQ000" } },
  },
  ...["ProviderCreditGranted", "ProviderCreditConsumed", "ProviderCreditExpired"].map((t) => ({
    type: t, producer: "kiorly-clinic", aggregateType: "CreditWallet", status: "v2-draft", group: "growth",
    description: `INTERNAL to the Clinic (aggregate-only toward Kiorly ops). Provider credit wallet event ${t} (the existing CR-05 wallet: fee offsets, waivers, dispute-win credit, promotion credit). Tenant reference, category and amount only; it is a different ledger from the patient credit and never carries a patient identity (1.12.0).`,
    data: { properties: { walletRef: ID, orgRef: LINK_ORG_REF, category: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,40}$" }, reason: REASON_CODE, amountMinor: { type: "integer", minimum: 1 }, currency: { type: "string", minLength: 3, maxLength: 3 }, at: TS, ...AGG }, required: ["walletRef", "orgRef", "category", "amountMinor", "currency", "at"] },
    example: { aggregateId: "cwl_01JF3ZR000", data: { walletRef: "cwl_01JF3ZR000", orgRef: "ten_01JF3Z0000", category: "FEE_OFFSET", reason: t === "ProviderCreditGranted" ? "DISPUTE_WON" : t === "ProviderCreditConsumed" ? "COMMISSION_DRAWDOWN" : "EXPIRED", amountMinor: 4000, currency: "EGP", at: "2027-03-04T09:12:44.000Z", aggregateType: "CreditWallet", aggregateId: "cwl_01JF3ZR000" } },
  })),
  {
    type: "PROVIDER_PROMOTION_UPDATED", producer: "kiorly-clinic", aggregateType: "SponsoredPromotion", status: "v2-draft", group: "growth",
    description: "A clinic created, changed, paused or ended a provider-sponsored promotion; Kiorly keeps a projection of the ACTIVE ones to show 'Discount sponsored by <clinic>' and to quote (1.12.0, work package P2-S). The patient copy is public advertising text, reviewed before activation; never clinical content.",
    data: { properties: { promotionId: ID, version: { type: "integer", minimum: 1 }, orgRef: LINK_ORG_REF, clinicId: ID, status: { enum: ["DRAFT", "SUBMITTED", "IN_REVIEW", "APPROVED", "ACTIVE", "PAUSED", "EXHAUSTED", "EXPIRED", "REJECTED", "ARCHIVED"] }, discount: { type: "object", properties: { kind: { enum: ["FIXED_MINOR", "PERCENT_BP"] }, value: { type: "integer", minimum: 1 }, maxPerBookingMinor: { type: "integer", minimum: 1 } }, required: ["kind", "value"] }, scope: { type: "object", properties: { doctorIds: { type: "array", items: ID, maxItems: 200 }, appointmentTypeIds: { type: "array", items: ID, maxItems: 200 }, careTypes: { type: "array", items: { enum: ["IN_CLINIC", "VIDEO", "HOME_VISIT"] } } } }, startsAt: TS, endsAt: TS, patientCopy: { type: "object", properties: { ar: { type: "string", maxLength: 300 }, en: { type: "string", maxLength: 300 } } }, contentHash: { type: "string", pattern: "^[0-9a-f]{64}$" }, name: { type: "object", properties: { ar: { type: "string", maxLength: 120 }, en: { type: "string", maxLength: 120 } }, description: "Promotion name in both languages (1.13.0, optional)." }, budgetCapMinor: { type: "integer", minimum: 0, description: "Funding ceiling in minor units (1.13.0, optional)." }, perPatientLimit: { type: "integer", minimum: 1, description: "Redemptions per patient (1.13.0, optional)." }, eligibility: { type: "object", description: "Non-clinical eligibility rules the Kiorly quote evaluates (1.13.0, optional)." }, fundingMode: { enum: ["WALLET_ONLY", "WALLET_THEN_INVOICE"], description: "1.13.0, optional." }, reviewKinds: { type: "array", items: { type: "string", pattern: "^[A-Z][A-Z_]{2,40}$" }, maxItems: 10, description: "Why the review was required (1.13.0, optional)." }, at: TS, ...AGG }, required: ["promotionId", "version", "orgRef", "status", "at"] },
    example: { aggregateId: "spr_01JF3ZS000", data: { promotionId: "spr_01JF3ZS000", version: 2, orgRef: "ten_01JF3Z0000", clinicId: "clinic_01JF3Z7ZZZ", status: "ACTIVE", discount: { kind: "FIXED_MINOR", value: 10000, maxPerBookingMinor: 10000 }, scope: { careTypes: ["IN_CLINIC"] }, startsAt: "2027-03-10T00:00:00.000Z", endsAt: "2027-04-10T00:00:00.000Z", patientCopy: { ar: "خصم برعاية العيادة", en: "Discount sponsored by the clinic" }, contentHash: "c".repeat(64), at: "2027-03-04T09:12:44.000Z", aggregateType: "SponsoredPromotion", aggregateId: "spr_01JF3ZS000" } },
  },
  {
    type: "PromotionReviewDecided", producer: "kiorly", aggregateType: "SponsoredPromotion", status: "v2-draft", group: "growth",
    description: "Kiorly ops decided the advertising and compliance review of a promotion version (content, scope or high value; high value needs a second approver). Delivered to the Clinic that owns the promotion (1.12.0, work package P2-S).",
    data: { properties: { promotionId: ID, version: { type: "integer", minimum: 1 }, orgRef: LINK_ORG_REF, reviewKind: { enum: ["CONTENT", "SCOPE", "HIGH_VALUE"] }, decision: { enum: ["APPROVED", "REJECTED", "NEEDS_CHANGES"] }, note: { type: "string", maxLength: 300 }, decidedAt: TS, ...AGG }, required: ["promotionId", "version", "orgRef", "reviewKind", "decision", "decidedAt"] },
    example: { aggregateId: "spr_01JF3ZS000", data: { promotionId: "spr_01JF3ZS000", version: 2, orgRef: "ten_01JF3Z0000", reviewKind: "CONTENT", decision: "APPROVED", decidedAt: "2027-03-05T09:12:44.000Z", aggregateType: "SponsoredPromotion", aggregateId: "spr_01JF3ZS000" } },
  },
  ...["SponsoredDiscountReserved", "SponsoredDiscountDebited", "SponsoredDiscountReleased", "SponsoredDiscountReversed"].map((t) => ({
    type: t, producer: "kiorly-clinic", aggregateType: "SponsoredPromotion", status: "v2-draft", group: "growth",
    description: `The Clinic tells Kiorly the state of the budget entry of a sponsored discount for one booking: ${t}. Opaque booking and reservation references and amounts only; never a patient identity (1.12.0, work package P2-S). Kiorly keeps one BookingSponsoredDiscount per booking and compares it with the Clinic ledger every day.`,
    data: { properties: { promotionId: ID, version: { type: "integer", minimum: 1 }, reservationRef: ID, bookingRef: ID, amountMinor: { type: "integer", minimum: 1 }, currency: { type: "string", minLength: 3, maxLength: 3 }, reason: REASON_CODE, at: TS, ...AGG }, required: ["promotionId", "version", "reservationRef", "bookingRef", "amountMinor", "currency", "at"] },
    example: { aggregateId: "spr_01JF3ZS000", data: { promotionId: "spr_01JF3ZS000", version: 2, reservationRef: "rsv_01JF3ZT000", bookingRef: "kx_bk_01JF3Z8P2M", amountMinor: 10000, currency: "EGP", reason: t === "SponsoredDiscountReserved" ? "HELD" : t === "SponsoredDiscountDebited" ? "VISIT_COMPLETED" : t === "SponsoredDiscountReleased" ? "CANCELLED" : "REFUNDED", at: "2027-03-12T10:00:00.000Z", aggregateType: "SponsoredPromotion", aggregateId: "spr_01JF3ZS000" } },
  })),
  // ── Phase 4 corporate programme (GRW-P4-C; additive, work package order 1.14.0, still unreleased: see CHANGELOG "Unreleased")
  {
    type: "CorporateAccountCreated", producer: "kiorly", aggregateType: "CorporateAccount", status: "v2-draft", group: "growth",
    description: "INTERNAL. A corporate account was opened by Kiorly ops (status LEAD). Opaque account reference, market and funding mode only: no company contact, no contract text, no member data (work package P4-C).",
    data: { properties: { accountRef: ID, market: MARKET, fundingMode: { enum: ["SPONSOR_CREDIT", "PLATFORM_PROMO"] }, createdAt: TS, ...AGG }, required: ["accountRef", "fundingMode", "createdAt"] },
    example: { aggregateId: "cac_01JF3ZC000", data: { accountRef: "cac_01JF3ZC000", market: "EG", fundingMode: "SPONSOR_CREDIT", createdAt: "2027-03-04T09:12:44.000Z", aggregateType: "CorporateAccount", aggregateId: "cac_01JF3ZC000" } },
  },
  {
    type: "CorporateCodeRedeemed", producer: "kiorly", aggregateType: "CorporateAccount", status: "v2-draft", group: "growth",
    description: "INTERNAL. A verified patient joined a corporate programme with a code, an e-mail domain or an HR list. The employer never receives this event: it carries the verification method and an opaque member reference only, never the person, the code or any booking (work package P4-C).",
    data: { properties: { accountRef: ID, memberRef: ID, market: MARKET, verifiedBy: { enum: ["CODE", "DOMAIN_EMAIL", "HR_LIST"] }, at: TS, ...AGG }, required: ["accountRef", "memberRef", "verifiedBy", "at"] },
    example: { aggregateId: "cac_01JF3ZC000", data: { accountRef: "cac_01JF3ZC000", memberRef: "cmb_01JF3ZC111", market: "EG", verifiedBy: "CODE", at: "2027-03-04T09:12:44.000Z", aggregateType: "CorporateAccount", aggregateId: "cac_01JF3ZC000" } },
  },
  {
    type: "CorporateLeadReferred", producer: "kiorly-clinic", aggregateType: "ProviderB2BReferral", status: "v2-draft", group: "growth",
    description: "A provider referred a company to Kiorly as an enterprise lead (Clinic to Kiorly). Company name, an optional size bucket and an opaque contact reference only: never a staff member's name, phone or e-mail, never a patient datum. No fee share or reward is created by this event (work package P4-C; any fee share is counsel and CEO gated).",
    data: { properties: { referralId: ID, orgRef: LINK_ORG_REF, clinicId: ID, companyName: { type: "string", minLength: 2, maxLength: 120 }, sizeBucket: { enum: ["1_49", "50_199", "200_999", "1000_PLUS", "UNKNOWN"] }, contactRef: { type: "string", maxLength: 80, description: "Opaque reference held by the referring provider; Kiorly ops asks the provider for the contact. Never a name, phone or e-mail." }, referredAt: TS, ...AGG }, required: ["referralId", "orgRef", "companyName", "referredAt"] },
    example: { aggregateId: "b2b_01JF3ZC222", data: { referralId: "b2b_01JF3ZC222", orgRef: "ten_01JF3Z0000", clinicId: "clinic_01JF3Z7ZZZ", companyName: "Nile Logistics", sizeBucket: "200_999", contactRef: "ref-hr-1", referredAt: "2027-03-04T09:12:44.000Z", aggregateType: "ProviderB2BReferral", aggregateId: "b2b_01JF3ZC222" } },
  },
  // ── 1.13.0 consolidated additive set (wave 7 to 9 lanes; see CHANGELOG "1.13.0"). Kiorly-internal growth events: aggregate references and counters only, never a person.
  ...[
    ["ExperimentStarted", "GrowthExperiment", "An experiment moved to RUNNING."],
    ["ExperimentStopped", "GrowthExperiment", "An experiment was stopped by a person or by the kill switch (reason is a short operator text, never a person)."],
    ["ExperimentConcluded", "GrowthExperiment", "An experiment reached a verdict."],
    ["ExperimentSrmDetected", "GrowthExperiment", "The sample-ratio-mismatch check failed; results are hidden until a person looks."],
    ["ExperimentShipRequested", "GrowthExperiment", "A winner was proposed for shipping; a human turns the flag on through the maker-checker (ship-winner never flips a flag)."],
  ].map(([t, agg, d]) => ({
    type: t, producer: "kiorly", aggregateType: agg, status: "v2-draft", group: "growth",
    description: `INTERNAL (Kiorly outbox only). ${d} Experiment id, market and key; never a visitor, a person or a health datum (1.13.0).`,
    data: { properties: { experimentId: ID, market: MARKET, key: { type: "string", minLength: 1, maxLength: 80 }, surface: { type: "string", maxLength: 120 }, reason: { type: "string", maxLength: 200 }, by: { enum: ["HUMAN", "SYSTEM", "KILL_SWITCH"] }, verdict: { type: "string", pattern: "^[A-Z][A-Z_]{2,32}$" }, pValue: { type: "number", minimum: 0, maximum: 1 }, at: TS, ...AGG }, required: ["experimentId", "market", "at"] },
    example: { aggregateId: "exp_01JF3ZE000", data: { experimentId: "exp_01JF3ZE000", market: "EG", key: "winback-subject-a-b", at: "2027-03-04T09:12:44.000Z", aggregateType: agg, aggregateId: "exp_01JF3ZE000" } },
  })),
  ...["FraudCaseOpened", "FraudCaseResolved"].map((t) => ({
    type: t, producer: "kiorly", aggregateType: "FraudCase", status: "v2-draft", group: "growth",
    description: `INTERNAL (Kiorly outbox only). ${t === "FraudCaseOpened" ? "A fraud case was opened (shadow or enforced)" : "A fraud case was resolved by a person or expired"}. Case id, surface, band and rule ids only: never an identity, a phone, a device id or a reward holder (identity lookup is a separate audited action). 1.13.0.`,
    data: { properties: { caseId: ID, market: MARKET, surface: { enum: ["REFERRAL_CLAIM", "REWARD", "REFERRAL_ELIGIBILITY", "WIDGET", "TOUCH", "PROVIDER_REVIEW"] }, band: { enum: ["LOW", "MEDIUM", "HIGH"] }, ruleIds: { type: "array", items: { type: "string", pattern: "^r_[a-z_]{2,30}$" }, maxItems: 20 }, enforced: { type: "boolean" }, resolution: { enum: ["CONFIRMED", "DISMISSED", "UPHELD_APPEAL", "EXPIRED"] }, at: TS, ...AGG }, required: ["caseId", "surface", "at"] },
    example: { aggregateId: "fc_01JF3ZF000", data: { caseId: "fc_01JF3ZF000", market: "EG", surface: "REWARD", band: "HIGH", ruleIds: ["r_farm"], enforced: false, ...(t === "FraudCaseResolved" ? { resolution: "DISMISSED" } : {}), at: "2027-03-04T09:12:44.000Z", aggregateType: "FraudCase", aggregateId: "fc_01JF3ZF000" } },
  })),
  ...["GrowthRecommendationProposed", "GrowthRecommendationDecided"].map((t) => ({
    type: t, producer: "kiorly", aggregateType: "GrowthRecommendation", status: "v2-draft", group: "growth",
    description: `INTERNAL (Kiorly outbox only). ${t === "GrowthRecommendationProposed" ? "A recommendation was proposed from aggregate counts" : "A person accepted, dismissed or let a recommendation expire"}. Rule id, kind and market only; a recommendation is built from aggregates (k >= 10) and never carries a person (error RECOMMENDATION_NOT_AGGREGATE). 1.13.0.`,
    data: { properties: { recommendationId: ID, market: MARKET, kind: { type: "string", pattern: "^[A-Z][A-Z_]{2,40}$" }, ruleId: { type: "string", maxLength: 60 }, decision: { enum: ["ACCEPTED", "DISMISSED", "EXPIRED"] }, at: TS, ...AGG }, required: ["recommendationId", "kind", "at"] },
    example: { aggregateId: "rec_01JF3ZG000", data: { recommendationId: "rec_01JF3ZG000", market: "EG", kind: "PAUSE_CAMPAIGN", ruleId: "campaign-cpa-high", ...(t === "GrowthRecommendationDecided" ? { decision: "DISMISSED" } : {}), at: "2027-03-04T09:12:44.000Z", aggregateType: "GrowthRecommendation", aggregateId: "rec_01JF3ZG000" } },
  })),
  ...["GrowthJourneyPublished", "GrowthJourneyKilled"].map((t) => ({
    type: t, producer: "kiorly", aggregateType: "GrowthJourney", status: "v2-draft", group: "growth",
    description: `INTERNAL (Kiorly outbox only). ${t === "GrowthJourneyPublished" ? "A custom automation journey was published (two-person rule)" : "A custom journey was killed or auto-stopped"}. Journey id, version and checksum only; never an audience list or message text. Any MARKETING send still needs growth.marketing_messaging. 1.13.0.`,
    data: { properties: { journeyId: ID, version: { type: "integer", minimum: 1 }, market: MARKET, checksum: { type: "string", pattern: "^[0-9a-f]{16,64}$" }, reason: { type: "string", maxLength: 200 }, at: TS, ...AGG }, required: ["journeyId", "at"] },
    example: { aggregateId: "jny_01JF3ZH000", data: { journeyId: "jny_01JF3ZH000", version: 1, market: "EG", checksum: "a".repeat(32), at: "2027-03-04T09:12:44.000Z", aggregateType: "GrowthJourney", aggregateId: "jny_01JF3ZH000" } },
  })),
  {
    type: "MarketOnboardingStateChanged", producer: "kiorly", aggregateType: "MarketOnboarding", status: "v2-draft", group: "growth",
    description: "INTERNAL (Kiorly outbox only). A market moved between onboarding states (DRAFT, STAGED, READY, LIVE_REQUESTED, PAUSED). `market.<cc>.live` stays the human gate; this event records the step, never turns anything on (1.13.0).",
    data: { properties: { market: MARKET, from: { type: "string", pattern: "^[A-Z][A-Z_]{2,30}$" }, to: { type: "string", pattern: "^[A-Z][A-Z_]{2,30}$" }, at: TS, ...AGG }, required: ["market", "to", "at"] },
    example: { aggregateId: "ZY", data: { market: "ZY", from: "DRAFT", to: "STAGED", at: "2027-03-04T09:12:44.000Z", aggregateType: "MarketOnboarding", aggregateId: "ZY" } },
  },
  {
    type: "SeoQualityGateFailed", producer: "kiorly", aggregateType: "SeoPage", status: "v2-draft", group: "growth",
    description: "INTERNAL (Kiorly outbox only). A public page failed a blocking SEO quality check (thin content, near duplicate, AR/EN parity, structured data, canonical, hreflang, claims, empty page, review markup, available providers). Page key and check ids only. `wouldNoindex` says what autoNoindex would do; nothing changes unless SEO_AUTOMATION.autoNoindex is on (1.13.0).",
    data: { properties: { market: MARKET, pageKey: { type: "string", minLength: 1, maxLength: 300 }, locale: { enum: ["ar", "en", "fr", "es"] }, templateKind: { type: "string", maxLength: 40 }, score: { type: "number", minimum: 0, maximum: 100 }, failedChecks: { type: "array", items: { type: "string", maxLength: 60 }, maxItems: 30 }, wouldNoindex: { type: "boolean" }, at: TS, ...AGG }, required: ["market", "pageKey", "locale", "failedChecks", "at"] },
    example: { aggregateId: "doctor/dr-sample|ar", data: { market: "EG", pageKey: "doctor/dr-sample", locale: "ar", templateKind: "doctor", score: 61, failedChecks: ["thin-content"], wouldNoindex: true, at: "2027-03-04T09:12:44.000Z", aggregateType: "SeoPage", aggregateId: "doctor/dr-sample|ar" } },
  },
  {
    type: "SeoVitalBudgetBreached", producer: "kiorly", aggregateType: "SeoVital", status: "v2-draft", group: "growth",
    description: "INTERNAL (Kiorly outbox only). A Core Web Vitals p75 (lab or field) of a template went over its budget from SEO_AUTOMATION.vitals. Template kind, metric, source and the p75 only. Blocks nothing in code (1.13.0).",
    data: { properties: { market: MARKET, templateKind: { type: "string", maxLength: 40 }, metric: { enum: ["lcpMs", "inpMs", "cls", "tbtMs", "perfScore"] }, source: { enum: ["LAB", "FIELD"] }, p75: { type: "number" }, budget: { type: "number" }, day: { type: "string", pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$" }, targets: { type: "array", items: { type: "string", maxLength: 80 }, maxItems: 10 }, ...AGG }, required: ["market", "templateKind", "metric", "source", "p75", "day"] },
    example: { aggregateId: "doctor|lcpMs|FIELD", data: { market: "EG", templateKind: "doctor", metric: "lcpMs", source: "FIELD", p75: 3100, budget: 2500, day: "2027-03-04", targets: ["ops"], aggregateType: "SeoVital", aggregateId: "doctor|lcpMs|FIELD" } },
  },
  // ── Phase 4 loyalty and partnerships (GRW-P4-D; additive, still unreleased: see CHANGELOG "Unreleased")
  {
    type: "LoyaltyPointsAccrued", producer: "kiorly", aggregateType: "LoyaltyAccount", status: "v2-draft", group: "growth",
    description: "INTERNAL. Loyalty points were added to a patient's separate points ledger for a COMPLETED booking (or a tier bonus). Opaque account reference and amounts only: no booking, provider, specialty or person. Points are not money (work package P4-D).",
    data: { properties: { accountRef: ID, market: MARKET, entryType: { enum: ["ACCRUE", "TIER_BONUS"] }, points: { type: "integer", minimum: 1 }, tier: { enum: ["NONE", "SILVER", "GOLD", "PLATINUM"] }, at: TS, ...AGG }, required: ["accountRef", "entryType", "points", "at"] },
    example: { aggregateId: "lac_01JF4DA000", data: { accountRef: "lac_01JF4DA000", market: "EG", entryType: "ACCRUE", points: 10, tier: "SILVER", at: "2027-03-04T09:12:44.000Z", aggregateType: "LoyaltyAccount", aggregateId: "lac_01JF4DA000" } },
  },
  {
    type: "LoyaltyPointsConverted", producer: "kiorly", aggregateType: "LoyaltyAccount", status: "v2-draft", group: "growth",
    description: "INTERNAL. Points were converted into a reward lot of kind LOYALTY in the existing patient reward ledger (one transaction). The lot reference and its value are the only link; there is no cash, top-up or transfer path (work package P4-D).",
    data: { properties: { accountRef: ID, market: MARKET, points: { type: "integer", minimum: 1 }, lotRef: ID, amountMinor: { type: "integer", minimum: 1 }, currency: { type: "string", minLength: 3, maxLength: 3 }, at: TS, ...AGG }, required: ["accountRef", "points", "lotRef", "amountMinor", "currency", "at"] },
    example: { aggregateId: "lac_01JF4DA000", data: { accountRef: "lac_01JF4DA000", market: "EG", points: 100, lotRef: "rwl_01JF4DB000", amountMinor: 5000, currency: "EGP", at: "2027-03-04T09:12:44.000Z", aggregateType: "LoyaltyAccount", aggregateId: "lac_01JF4DA000" } },
  },
  {
    type: "PartnershipCodeRedeemed", producer: "kiorly", aggregateType: "PartnershipProgram", status: "v2-draft", group: "growth",
    description: "INTERNAL. A patient redeemed a partnership code; a reward lot was issued inside the program budget (enforced in the database). Opaque program, redemption and lot references only: never the person or the code (work package P4-D).",
    data: { properties: { programRef: ID, redemptionRef: ID, lotRef: ID, market: MARKET, kind: { enum: ["CODE_DISCOUNT", "CO_PROMO", "CARD_OFFER"] }, amountMinor: { type: "integer", minimum: 1 }, currency: { type: "string", minLength: 3, maxLength: 3 }, at: TS, ...AGG }, required: ["programRef", "redemptionRef", "lotRef", "amountMinor", "currency", "at"] },
    example: { aggregateId: "ptp_01JF4DC000", data: { programRef: "ptp_01JF4DC000", redemptionRef: "pcr_01JF4DD000", lotRef: "rwl_01JF4DB001", market: "EG", kind: "CODE_DISCOUNT", amountMinor: 3000, currency: "EGP", at: "2027-03-04T09:12:44.000Z", aggregateType: "PartnershipProgram", aggregateId: "ptp_01JF4DC000" } },
  },
  // ---- 1.19.0 Radiology programme (additive). Ids, hashes and closed codes only: never findings, impressions, names or contacts. ----
  {
    type: "RadiologyReferralIssued", producer: "kiorly-clinic", aggregateType: "RadiologyReferral", status: "v2-draft", group: "radiology",
    description: "A verified practitioner issued an electronic radiology referral (1.19.0, additive). Immutable hashed snapshot per version; same trust model as the Prescription and Lab order events. The opaque referral reference is NEVER in the event: it is shown to the patient only. Needs patient consent; patient self-booking never uses this event.",
    data: {
      properties: {
        referralId: ID, clinicId: ID, encounterId: ID, patientRef: { type: "string", minLength: 1 }, version: { type: "integer", minimum: 1 },
        modality: { enum: ["XR", "US", "CT", "MR", "MG", "DX", "NM", "PT", "FL", "BMD", "OPG", "CBCT", "CEPH", "OTHER"] },
        priority: { enum: ["ROUTINE", "URGENT", "STAT"] },
        issuedAt: TS, validUntil: TS, digestSha256: { type: "string", pattern: "^[a-f0-9]{64}$" },
        trustLevel: { enum: ["PLATFORM_ATTESTED"] }, consentToken: ID,
        ...AGG,
      },
      required: ["referralId", "clinicId", "patientRef", "version", "modality", "priority", "issuedAt", "validUntil", "digestSha256", "trustLevel", "consentToken"],
    },
    example: { aggregateId: "rr_01JF5R0000", data: { referralId: "rr_01JF5R0000", clinicId: "clinic_01JF3Z7ZZZ", encounterId: "enc_01JF3ZB000", patientRef: "sub_01JF3Z0001", version: 1, modality: "XR", priority: "ROUTINE", issuedAt: "2027-03-04T09:00:00.000Z", validUntil: "2027-04-03T09:00:00.000Z", digestSha256: "b".repeat(64), trustLevel: "PLATFORM_ATTESTED", consentToken: "ct_01JF3ZC112" } },
  },
  {
    type: "RadiologyReferralCancelled", producer: "kiorly-clinic", aggregateType: "RadiologyReferral", status: "v2-draft", group: "radiology",
    description: "The issuer cancelled a radiology referral (1.19.0, additive). The imaging centre must revoke the reference and stop booking against it; examinations already performed are unaffected. Ids and a closed reason code only.",
    data: {
      properties: { referralId: ID, clinicId: ID, patientRef: { type: "string", minLength: 1 }, version: { type: "integer", minimum: 1 }, reasonCode: { enum: ["ISSUED_IN_ERROR", "CLINICAL_CHANGE", "PATIENT_REQUEST", "DUPLICATE", "OTHER"] }, cancelledAt: TS, ...AGG },
      required: ["referralId", "clinicId", "patientRef", "version", "cancelledAt"],
    },
    example: { aggregateId: "rr_01JF5R0000", data: { referralId: "rr_01JF5R0000", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "sub_01JF3Z0001", version: 1, reasonCode: "DUPLICATE", cancelledAt: "2027-03-04T10:00:00.000Z" } },
  },
  {
    type: "RadiologyReferralSuperseded", producer: "kiorly-clinic", aggregateType: "RadiologyReferral", status: "v2-draft", group: "radiology",
    description: "The issuer amended a radiology referral; the earlier version and its reference are replaced (1.19.0, additive). Work already started under the old version is kept; the new version governs everything not yet started.",
    data: {
      properties: { referralId: ID, supersededBy: ID, clinicId: ID, patientRef: { type: "string", minLength: 1 }, version: { type: "integer", minimum: 1 }, supersededByVersion: { type: "integer", minimum: 2 }, reasonCode: { enum: ["AMENDED", "MODALITY_CHANGED", "CORRECTED", "OTHER"] }, supersededAt: TS, ...AGG },
      required: ["referralId", "supersededBy", "clinicId", "patientRef", "version", "supersededByVersion", "supersededAt"],
    },
    example: { aggregateId: "rr_01JF5R0000", data: { referralId: "rr_01JF5R0000", supersededBy: "rr_01JF5R0000:v2", clinicId: "clinic_01JF3Z7ZZZ", patientRef: "sub_01JF3Z0001", version: 1, supersededByVersion: 2, reasonCode: "AMENDED", supersededAt: "2027-03-04T11:00:00.000Z" } },
  },
  {
    type: "RadiologyReportReleased", producer: "kiorly-radiology", aggregateType: "RadiologyReport", status: "v2-draft", group: "radiology",
    description: "A signed radiology report version was released to the patient and the referrer (1.19.0, additive). Ids, version and the sealed content hash only: the report text and findings are fetched by the authorised reader from the Radiology service, never carried in the event.",
    data: {
      properties: { reportId: ID, versionNo: { type: "integer", minimum: 1 }, organizationId: ID, patientRef: { type: "string", minLength: 1 }, contentHash: { type: "string", pattern: "^[a-f0-9]{64}$" }, releasedAt: TS, ...AGG },
      required: ["reportId", "versionNo", "organizationId", "patientRef", "contentHash", "releasedAt"],
    },
    example: { aggregateId: "rp_01JF5R1000", data: { reportId: "rp_01JF5R1000", versionNo: 1, organizationId: "org_01JF5R2000", patientRef: "sub_01JF3Z0001", contentHash: "c".repeat(64), releasedAt: "2027-03-05T09:00:00.000Z" } },
  },
  {
    type: "RadiologyCriticalFindingEscalated", producer: "kiorly-radiology", aggregateType: "RadiologyReport", status: "v2-draft", group: "radiology",
    description: "A critical imaging finding was not acknowledged in time and moved to the next escalation level (1.19.0, additive). Ids and the level only: the finding text is never in the event; the referrer is reached through a non-push channel by the Radiology service.",
    data: {
      properties: { findingId: ID, reportId: ID, organizationId: ID, toLevel: { type: "integer", minimum: 1 }, escalatedAt: TS, ...AGG },
      required: ["findingId", "reportId", "organizationId", "toLevel", "escalatedAt"],
    },
    example: { aggregateId: "rp_01JF5R1000", data: { findingId: "cf_01JF5R3000", reportId: "rp_01JF5R1000", organizationId: "org_01JF5R2000", toLevel: 2, escalatedAt: "2027-03-05T09:30:00.000Z" } },
  },
  // ---- 1.26.0 Radiology and Dental domain events (additive, G-P1-03). Wire names are the producers' existing local names, unchanged. events/classification.json carries
  // privacy (NO_PATIENT_REFERENCE | PSEUDONYMOUS_PATIENT_REF: an organisation-local opaque key, never a name, contact, national id, finding or note) and
  // scope (CROSS_PRODUCT: a consumer in another product may subscribe; LOCAL: the producer's own outbox and audit trail, a consumer needs a reviewed change).
  ...RAD_DENTAL_EVENTS,
  // ---- 1.21.0 Patient identity programme (additive). Opaque ids, closed codes, counts and timestamps only: never names, phones, national ids, dates of birth, addresses, e-mail or free text. Mirrors @kiorly/patient-identity src/events.ts. ----
  ...PATIENT_IDENTITY_EVENTS,
  ...COMMS_EVENTS,
  // ── 1.29.0 (G-P1-03, additive): Kiorly Clinic telehealth session events, registered under the wire names the Clinic already emits (lowercase dotted, ADR-039; proposal Docs/contracts/telehealth-contract-change.md in the Clinic repo). Sent to Kiorly only for Kiorly-booked visits. Ids, times and closed codes; `joinUrl` is the patient's bearer link (shown by Kiorly to the booking patient only), never logged.
  ...[
    ["telehealth.session.created", "A telehealth session was created for a VIDEO visit (one per appointment).", { status: { const: "SCHEDULED" }, mode: { enum: ["VIDEO", "AUDIO"] }, linkVersion: { type: "integer", minimum: 1 }, joinUrl: { type: "string", format: "uri", maxLength: 2000 }, opensAt: TS, closesAt: TS }, ["joinUrl", "opensAt", "closesAt"], { status: "SCHEDULED", mode: "VIDEO", linkVersion: 1, joinUrl: "https://app.kiorly.example/v/tok_example", opensAt: "2027-03-04T09:50:00.000Z", closesAt: "2027-03-04T11:30:00.000Z" }],
    ["telehealth.session.started", "Both parties joined and the session became ACTIVE.", { status: { const: "ACTIVE" }, startedAt: TS }, ["startedAt"], { status: "ACTIVE", startedAt: "2027-03-04T10:01:00.000Z" }],
    ["telehealth.session.ended", "The session ended. `attended` says whether a consultation took place.", { status: { const: "ENDED" }, endedAt: TS, endReason: { enum: ["ENDED_BY_PARTICIPANT", "DISCONNECTED", "WINDOW_CLOSED"] }, attended: { type: "boolean" } }, ["endedAt", "endReason", "attended"], { status: "ENDED", endedAt: "2027-03-04T10:21:00.000Z", endReason: "ENDED_BY_PARTICIPANT", attended: true }],
    ["telehealth.session.missed", "Nobody, or one party, joined before the window closed. Doctor absent: needsStaffReview true, the appointment stays open and the patient is never charged; patient absent: the usual NO_SHOW follows.", { status: { const: "MISSED" }, missedAt: TS, absentParty: { enum: ["PATIENT", "CLINICIAN"] }, patientCharged: { const: false }, needsStaffReview: { type: "boolean" } }, ["missedAt", "absentParty", "patientCharged", "needsStaffReview"], { status: "MISSED", missedAt: "2027-03-04T11:30:00.000Z", absentParty: "CLINICIAN", patientCharged: false, needsStaffReview: true }],
  ].map(([t, d, props, req, ex]) => ({
    // 1.31.0 (additive): a PascalCase alias so the Kiorly vertical-framework manifest (event names PascalCase) can declare the event; the Clinic keeps sending the dotted wire name, which stays the type
    type: t, aliases: ["TelehealthSession" + t.split(".").pop()[0].toUpperCase() + t.split(".").pop().slice(1)], file: t, producer: "kiorly-clinic", aggregateType: "TelehealthSession", status: "v2-draft", privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT",
    description: `${d} Kiorly Clinic telehealth (ADR-039), additive 1.29.0. Ids, times and closed codes only; never a name, phone, note or clinical content.`,
    data: { properties: { sessionId: ID, appointmentId: ID, clinicId: ID, externalReference: { type: ["string", "null"], maxLength: 200 }, serviceLocation: { const: "VIDEO" }, visitType: { const: "TELEHEALTH" }, ...props, ...AGG }, required: ["sessionId", "appointmentId", "clinicId", "serviceLocation", "visitType", "status", ...req], additionalProperties: false },
    example: { aggregateId: "ths_01JF3ZT000", data: { sessionId: "ths_01JF3ZT000", appointmentId: "apt_01JF3Z8Q0K", clinicId: "clinic_01JF3Z7ZZZ", externalReference: "kx_bk_01JF3Z", serviceLocation: "VIDEO", visitType: "TELEHEALTH", ...ex, aggregateType: "TelehealthSession", aggregateId: "ths_01JF3ZT000" } },
  })),
  // ---- Kiorly Pay (1.46.0, additive; WS1). Produced by the Kiorly Pay orchestration core in kiorly-platform. Ids, amounts in integer minor units and closed codes only:
  // never a provider credential, card data, payer contact or clinical content. Products fulfil on SUCCEEDED (or AUTHORIZED with MANUAL capture), never on a redirect.
  ...[
    { type: "PaymentIntentStatusChanged", aggregateType: "PaymentIntent", desc: "A Kiorly Pay payment intent changed status. Ordered per intent (`sequence`); a consumer ignores a sequence it has already applied. UNKNOWN means the outcome is being resolved with the provider: never fulfil and never fail the order on it.",
      props: { intentId: ID, status: { enum: ["REQUIRES_METHOD", "REQUIRES_ACTION", "PROCESSING", "AUTHORIZED", "SUCCEEDED", "PARTIALLY_REFUNDED", "REFUNDED", "CANCELED", "FAILED", "UNKNOWN"] }, previousStatus: { enum: ["REQUIRES_METHOD", "REQUIRES_ACTION", "PROCESSING", "AUTHORIZED", "SUCCEEDED", "PARTIALLY_REFUNDED", "REFUNDED", "CANCELED", "FAILED", "UNKNOWN"] }, captureMode: { enum: ["AUTO", "MANUAL"] }, capturedMinor: { type: "integer", minimum: 0 }, refundedMinor: { type: "integer", minimum: 0 }, methodFamily: { enum: ["card", "wallet", "cash_reference", "bank_transfer", "qr", "pos", "link", "instalments", "bnpl", "offline_cash", "corporate"] }, failureClass: { enum: ["DEFINITIVE", "RETRYABLE", "UNKNOWN", "PENDING", "CUSTOMER_CANCEL", "AUTH_REQUIRED", "PROVIDER_UNAVAILABLE", "BUSINESS_REJECTION"] } },
      req: ["intentId", "status", "captureMode", "capturedMinor", "refundedMinor"],
      ex: { intentId: "pi_01JF3ZP000", status: "SUCCEEDED", previousStatus: "PROCESSING", captureMode: "AUTO", capturedMinor: 15000, refundedMinor: 0, methodFamily: "card" } },
    { type: "PaymentRefundStatusChanged", aggregateType: "PaymentRefund", desc: "A Kiorly Pay refund changed status. The refund always runs on the original provider and provider account. UNKNOWN means it is being resolved with the provider.",
      props: { refundId: ID, intentId: ID, status: { enum: ["REQUESTED", "SUBMITTED", "PENDING", "SUCCEEDED", "FAILED", "UNKNOWN"] }, reason: { enum: ["REQUESTED_BY_CUSTOMER", "DUPLICATE", "CANCELLED_SERVICE", "PARTIAL_SERVICE", "OTHER"] }, failureClass: { enum: ["DEFINITIVE", "RETRYABLE", "UNKNOWN", "PENDING", "CUSTOMER_CANCEL", "AUTH_REQUIRED", "PROVIDER_UNAVAILABLE", "BUSINESS_REJECTION"] } },
      req: ["refundId", "intentId", "status"],
      ex: { refundId: "rf_01JF3ZR000", intentId: "pi_01JF3ZP000", status: "SUCCEEDED", reason: "CANCELLED_SERVICE" } },
  ].map(({ type, aggregateType, desc, props, req, ex }) => ({
    type, producer: "kiorly", aggregateType, status: "v2-draft", privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT",
    description: `${desc} Additive in 1.46.0 (Kiorly Pay WS1).`,
    data: {
      properties: {
        ...props,
        merchantRef: { type: "object", properties: { product: { enum: ["CLINIC", "PHARMACY", "LAB", "RADIOLOGY", "DENTAL", "NURSE", "KIORLY"] }, orgId: ID, merchantId: ID, branchId: ID }, required: ["product", "orgId"], additionalProperties: false },
        subject: { type: "object", properties: { type: { type: "string", pattern: "^[A-Za-z_]{2,40}$" }, id: ID }, required: ["type", "id"], additionalProperties: false },
        amountMinor: { type: "integer", minimum: 0, description: "Integer minor units of `currency` (ISO 4217 exponent: JPY 0, EGP 2, KWD 3)." },
        currency: { type: "string", pattern: "^[A-Z]{3}$" },
        sequence: { type: "integer", minimum: 1, description: "One counter per payment across PaymentIntentStatusChanged and PaymentRefundStatusChanged (1.52.0 clarification): apply events in sequence order and ignore one already applied." }, occurredAt: TS, ...AGG,
      },
      required: [...req, "merchantRef", "subject", "amountMinor", "currency", "sequence", "occurredAt"], additionalProperties: false,
    },
    example: { aggregateId: ex.intentId && type === "PaymentIntentStatusChanged" ? ex.intentId : ex.refundId, data: { ...ex, merchantRef: { product: "CLINIC", orgId: "org_01JF3Z7AAA", branchId: "br_01JF3Z7BBB" }, subject: { type: "appointment", id: "apt_01JF3Z8Q0K" }, amountMinor: type === "PaymentIntentStatusChanged" ? 15000 : 5000, currency: "EGP", sequence: 3, occurredAt: "2027-03-04T09:12:44.000Z", aggregateType, aggregateId: ex.intentId && type === "PaymentIntentStatusChanged" ? ex.intentId : ex.refundId } },
  })),
  // 1.56.0 vertical world-class programme, wave 0 (additive): cross-product facts for vertical bookings, forms, insurance claims, serialised dispensing and
  // scored assessments. Ids, states and organisation-local patient keys only: never names, contacts, answers, scores, findings, notes or free text (rule 6).
  ...(() => {
    const VP = { enum: ["DENTAL", "RADIOLOGY", "PHARMACY", "NURSE", "PHYSIO", "CLINIC"], description: "Vertical the fact belongs to (NURSE and PHYSIO are Kiorly Clinic organisations of the NURSE edition or with pack_physio)." };
    const ORG = { type: "string", minLength: 1, maxLength: 128, description: "Producing organisation (tenant) reference." };
    const wc = (type, aggregateType, producer, producers, privacy, description, properties, required, example) => ({
      type, producer, ...(producers ? { producers } : {}), aggregateType, status: "v2-draft", group: "verticals-wc", scope: "CROSS_PRODUCT", privacy,
      description: `${description} (1.56.0, additive). ${privacy === "NO_PATIENT_REFERENCE" ? "No patient reference." : "Patient appears only as an organisation-local opaque key."} Never names, contacts, answers, scores, findings, notes or free text.`,
      data: { properties: { ...properties, ...AGG }, required, additionalProperties: false },
      example: { aggregateId: example[Object.keys(example)[0]], data: example },
    });
    const VERT = ["kiorly-dental", "kiorly-radiology", "kiorly-clinic"];
    return [
      wc("VerticalBookingHeld", "VerticalBookingHold", "kiorly-dental", VERT, "PSEUDONYMOUS_PATIENT_REF", "A slot was held for an online self-booking in a vertical product (S01); a deposit, when the provider requires one, is recorded and never charged here",
        { holdId: ID, product: VP, orgRef: ORG, serviceRef: ID, startsAt: TS, endsAt: TS, holdExpiresAt: TS, channel: { enum: ["KIORLY_APP", "WEB_WIDGET", "STAFF"] }, patientRef: RD_PKEY, depositRequiredMinor: RD_MINOR, currency: RD_CUR },
        ["holdId", "product", "orgRef", "serviceRef", "startsAt", "endsAt", "holdExpiresAt", "channel"],
        { holdId: "hold_01JG0A0000", product: "DENTAL", orgRef: "org_01JG0A0001", serviceRef: "svc_01JG0A0002", startsAt: T1, endsAt: "2027-03-04T09:30:00.000Z", holdExpiresAt: "2027-03-03T21:10:00.000Z", channel: "KIORLY_APP", patientRef: "pt_01JG0A0003" }),
      wc("VerticalBookingHoldResolved", "VerticalBookingHold", "kiorly-dental", VERT, "NO_PATIENT_REFERENCE", "A vertical booking hold ended: confirmed into a booking, expired or released",
        { holdId: ID, product: VP, orgRef: ORG, outcome: { enum: ["CONFIRMED", "EXPIRED", "RELEASED"] }, bookingRef: ID, resolvedAt: TS },
        ["holdId", "product", "orgRef", "outcome", "resolvedAt"],
        { holdId: "hold_01JG0A0000", product: "DENTAL", orgRef: "org_01JG0A0001", outcome: "CONFIRMED", bookingRef: "bk_01JG0A0004", resolvedAt: T1 }),
      // 1.66.0 patient reliability (founder 4 Dec 2026: no public patient rating; a private, fact-based record). Kiorly records it only for a booking made in the Kiorly
      // app at the SENDING organisation. Facts only: no patient reference, no service, diagnosis, note, opinion or free text.
      { type: "VerticalVisitOutcome", producer: "kiorly-dental", producers: VERT, aggregateType: "VerticalBooking", status: "v2-draft", group: "verticals-wc", scope: "CROSS_PRODUCT", privacy: "NO_PATIENT_REFERENCE",
        description: "What happened at a Kiorly vertical booking: attended, no-show or late cancellation, and optionally whether its payment is settled or overdue (1.66.0, additive). Kiorly applies it only to a booking made in the Kiorly app at the sending organisation. No patient reference. Never names, contacts, services, diagnoses, findings, notes, opinions or free text.",
        data: { properties: { holdId: ID, bookingRef: ID, product: { enum: ["DENTAL", "RADIOLOGY", "NURSE", "PHYSIO"] }, orgRef: ORG, outcome: { enum: ["ATTENDED", "NO_SHOW", "LATE_CANCELLED"] },
          payment: { enum: ["SETTLED", "OVERDUE"], description: "Optional: a settled payment supersedes an earlier overdue one for the same booking." },
          urgent: { type: "boolean", description: "Urgent or emergency visit: recorded for the patient's own view only, never counted against them." }, occurredAt: TS, ...AGG },
          required: ["holdId", "product", "orgRef", "outcome", "occurredAt"], additionalProperties: false },
        example: { aggregateId: "hold_01JG0A0000", data: { holdId: "hold_01JG0A0000", bookingRef: "bk_01JG0A0004", product: "DENTAL", orgRef: "org_01JG0A0001", outcome: "NO_SHOW", occurredAt: T1 } } },
      wc("FormSubmitted", "FormSubmission", "kiorly-dental", ["kiorly-dental", "kiorly-radiology", "kiorly-pharmacy", "kiorly-clinic"], "PSEUDONYMOUS_PATIENT_REF", "A patient or staff member submitted a digital intake, consent or questionnaire form (S03); only the sealed hash of the answers travels",
        { submissionId: ID, product: VP, orgRef: ORG, templateRef: ID, templateVersion: { type: "integer", minimum: 1 }, kind: { enum: ["INTAKE", "CONSENT", "QUESTIONNAIRE", "MEDICAL_HISTORY"] }, channel: { enum: ["PATIENT_APP", "KIOSK", "STAFF"] }, patientRef: RD_PKEY, answersSha256: RD_HASH, submittedAt: TS },
        ["submissionId", "product", "orgRef", "templateRef", "templateVersion", "kind", "channel", "patientRef", "answersSha256", "submittedAt"],
        { submissionId: "fs_01JG0B0000", product: "RADIOLOGY", orgRef: "org_01JG0B0001", templateRef: "ft_01JG0B0002", templateVersion: 3, kind: "CONSENT", channel: "KIOSK", patientRef: "pt_01JG0B0003", answersSha256: "a".repeat(64), submittedAt: T1 }),
      wc("InsuranceClaimStateChanged", "InsuranceClaim", "kiorly-dental", ["kiorly-dental", "kiorly-radiology", "kiorly-pharmacy", "kiorly-clinic"], "PSEUDONYMOUS_PATIENT_REF", "An insurance eligibility check, pre-authorisation or claim changed state (S06); payers are MANUAL or MOCK until a real payer adapter exists (no invented payer interface)",
        { claimId: ID, product: VP, orgRef: ORG, payerRef: { type: "string", minLength: 1, maxLength: 128, description: "Payer registered by the organisation (or a mock payer id)." }, payerMode: { enum: ["MANUAL", "MOCK", "REAL"], description: "REAL only once a payer adapter passed its sandbox evidence." },
          stage: { enum: ["ELIGIBILITY", "PREAUTHORISATION", "CLAIM"] }, status: { enum: ["DRAFT", "SUBMITTED", "IN_REVIEW", "APPROVED", "PARTIALLY_APPROVED", "REJECTED", "PAID", "CANCELLED"] },
          amountMinor: RD_MINOR, approvedMinor: RD_MINOR, currency: RD_CUR, patientRef: RD_PKEY, changedAt: TS },
        ["claimId", "product", "orgRef", "payerRef", "payerMode", "stage", "status", "currency", "patientRef", "changedAt"],
        { claimId: "clm_01JG0C0000", product: "DENTAL", orgRef: "org_01JG0C0001", payerRef: "payer_mock_1", payerMode: "MOCK", stage: "CLAIM", status: "SUBMITTED", amountMinor: 150000, currency: "EGP", patientRef: "pt_01JG0C0002", changedAt: T1 }),
      wc("SerialDispensed", "SerialisedPack", "kiorly-pharmacy", null, "NO_PATIENT_REFERENCE", "A serialised medicine pack (GS1 GTIN + serial) was dispensed (P01); national track-and-trace verification is MOCK or NOT_CHECKED until an adapter is verified",
        { packId: ID, orgRef: ORG, gtin: { type: "string", pattern: "^[0-9]{14}$" }, serial: { type: "string", minLength: 1, maxLength: 20 }, lot: { type: "string", minLength: 1, maxLength: 20 }, expiry: { type: "string", format: "date" },
          verification: { enum: ["NOT_CHECKED", "VERIFIED_MOCK", "VERIFIED", "FAILED"] }, dispensedAt: TS },
        ["packId", "orgRef", "gtin", "serial", "lot", "expiry", "verification", "dispensedAt"],
        { packId: "pk_01JG0D0000", orgRef: "org_01JG0D0001", gtin: "06223000000014", serial: "SN0001", lot: "L2027A", expiry: "2028-01-31", verification: "NOT_CHECKED", dispensedAt: T1 }),
      wc("AssessmentScored", "Assessment", "kiorly-clinic", ["kiorly-clinic", "kiorly-dental", "kiorly-radiology"], "PSEUDONYMOUS_PATIENT_REF", "A structured assessment or outcome measure was completed and scored (N01, T02); the score itself is read through the product API by an authorised reader",
        { recordId: ID, product: VP, orgRef: ORG, instrumentRef: ID, instrumentVersion: { type: "integer", minimum: 1 }, completedBy: { enum: ["PATIENT", "CLINICIAN"] }, patientRef: RD_PKEY, scoredAt: TS },
        ["recordId", "product", "orgRef", "instrumentRef", "instrumentVersion", "completedBy", "patientRef", "scoredAt"],
        { recordId: "as_01JG0E0000", product: "PHYSIO", orgRef: "org_01JG0E0001", instrumentRef: "inst_local_pain_scale", instrumentVersion: 1, completedBy: "PATIENT", patientRef: "pt_01JG0E0002", scoredAt: T1 }),
      // 1.67.0 patient feedback engine: Kiorly tells the products the public rating of a provider after every change. Ids and numbers only.
      {
        ...wc("ProviderRatingUpdated", "ProviderRating", "kiorly", null, "NO_PATIENT_REFERENCE", "x",
          { ratingId: { type: "string", minLength: 1, maxLength: 160, description: "providerType:providerRef (stable per provider)." },
            providerType: { enum: ["CLINIC_DOCTOR", "NURSE", "PHYSIO", "PHARMACY", "LAB", "RADIOLOGY", "DENTAL"] },
            providerRef: { type: "string", minLength: 1, maxLength: 128, description: "Kiorly listing id (Clinic listing, pharmacy id, lab id, imaging facility id) or the product organisation reference." },
            orgRef: { type: "string", minLength: 1, maxLength: 128, description: "Producing organisation reference in the product, when known." },
            average: { type: "number", minimum: 0, maximum: 5, description: "Mean of the overall stars of the reviews that count (two decimals); 0 when count is 0." },
            count: { type: "integer", minimum: 0 },
            distribution: { type: "object", description: "Number of reviews per overall star.", properties: { "1": { type: "integer", minimum: 0 }, "2": { type: "integer", minimum: 0 }, "3": { type: "integer", minimum: 0 }, "4": { type: "integer", minimum: 0 }, "5": { type: "integer", minimum: 0 } }, required: ["1", "2", "3", "4", "5"], additionalProperties: false },
            dimensions: { type: "object", description: "Average per rating dimension key (1-5, two decimals); only dimensions with at least one answer.", additionalProperties: { type: "number", minimum: 1, maximum: 5 }, propertyNames: { pattern: "^[a-z][a-z0-9_]{1,39}$" } },
            lowScoreReviewRef: { type: "string", minLength: 1, maxLength: 64, description: "Set when the change was a new review with overall 1 or 2 stars: the opaque review id, so the product may open an internal complaint. No text, no patient." },
            updatedAt: TS },
          ["ratingId", "providerType", "providerRef", "average", "count", "distribution", "dimensions", "updatedAt"],
          { ratingId: "RADIOLOGY:fac_01JG0F0001", providerType: "RADIOLOGY", providerRef: "fac_01JG0F0001", orgRef: "org_01JG0F0002", average: 4.62, count: 37, distribution: { "1": 0, "2": 1, "3": 2, "4": 7, "5": 27 }, dimensions: { overall: 4.62, comfort: 4.7, report_turnaround: 4.4 }, updatedAt: T1 }),
        description: "The public rating of a provider changed on Kiorly (1.67.0, additive): a review was published, edited, hidden or restored. Ids and numbers only: never review text, tags, a patient, a visit or anything clinical. Consumers keep the latest per ratingId (compare updatedAt).",
      },
    ];
  })(),
  ...PROVIDER_ONBOARDING_EVENTS,
  ...ERX_TRUST_EVENTS,
  ...WALLET_ISSUANCE_EVENTS,
  ...ACCOUNTING_PERIOD_EVENTS,
  ...PAY_RECOVERY_EVENTS,
  // ── 2.1.0 (V21 P2 wave 1, additive): growth.slug-projection.v1. The Marketplace owns the SEO slug; the Provider keeps a read-only projection (market, entityType, slug) -> entityId fed by these events plus the cursor snapshot of openapi/kiorly-growth-owner.v1.openapi.json. Public URL slugs only (lowercase ASCII, ARCH 4.1): no patient reference, no name, no contact.
  ...[
    ["growth.slug.upserted.v1", "A public slug now belongs to an entity (created or renamed). The projection keeps ONE row per (market, entityType, entityId): a higher `version` replaces the row (the old slug stops resolving here; the Marketplace keeps answering 301 from its own history). Same (market, entityType, entityId, version) is a duplicate and is ignored.", { occurredAt: TS }],
    ["growth.slug.removed.v1", "The slug of an entity was withdrawn (the entity no longer exists or is no longer public). The projection deletes the row when `version` is at least the stored one; an older version is ignored.", { occurredAt: TS }],
  ].map(([t, d, extra]) => ({
    type: t, producer: "kiorly", aggregateType: "GrowthSlug", status: "v2-draft", group: "growth", privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT",
    description: `${d} Contract growth.slug-projection.v1, additive 2.1.0. Public slug and opaque entity id only; idempotent by (market, entityType, entityId, version). aggregateId is "<market>:<entityType>:<entityId>".`,
    data: { properties: { market: MARKET, entityType: { enum: ["DOCTOR", "CLINIC", "PHARMACY", "LAB", "SPECIALTY", "CITY", "DISTRICT"] }, slug: { type: "string", pattern: "^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$" }, entityId: ID, version: { type: "integer", minimum: 1, description: "Monotonic per (market, entityType, entityId). The producer may use the epoch milliseconds of the row's last update." }, ...extra, ...AGG }, required: ["market", "entityType", "slug", "entityId", "version", "occurredAt"], additionalProperties: false },
    example: { aggregateId: "EG:CLINIC:cln_01JF3ZS000", data: { market: "EG", entityType: "CLINIC", slug: "sample-clinic", entityId: "cln_01JF3ZS000", version: 1798967564000, occurredAt: "2027-03-04T09:12:44.000Z", aggregateType: "GrowthSlug", aggregateId: "EG:CLINIC:cln_01JF3ZS000" } },
  })),
  // ── 2.3.0 (provider handle-reads wave 3, additive): analytics.event.v1. The Marketplace owns the AnalyticsEvent table; the Provider emits this event instead of writing it. Closed name list, bounded tokens only (no free text, no patient or account reference), idempotent by `eventKey`.
  {
    type: "analytics.event.recorded.v1", producer: "kiorly-provider", aggregateType: "AnalyticsEvent", status: "v2-draft", group: "growth", privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT",
    description: "One tracked, anonymous product action (a search was viewed, a booking was confirmed, a visit was attended). The owner stores one row per `eventKey`; a repeated key is a duplicate and is ignored. `action` is a CLOSED list (an unknown name is rejected). Contract analytics.event.v1, additive 2.3.0. aggregateId is the `eventKey`.",
    data: {
      properties: {
        eventKey: { type: "string", pattern: "^[A-Za-z0-9_.:-]{8,128}$", description: "Opaque idempotency key derived once per tracked action and reused on every retry." },
        action: { enum: ["results_viewed", "slot_viewed", "booking_confirmed", "booking_failed", "visit_checked_in", "visit_attended", "no_show", "aborted_unsafe", "home_out_of_coverage", "emergency_guidance_shown", "home_visit_safety_alert"] },
        market: MARKET,
        occurredAt: TS,
        specialtyCode: { type: "string", pattern: "^[A-Za-z0-9_.:-]{1,64}$" },
        providerId: ID,
        code: { type: "string", pattern: "^[A-Za-z0-9_.:-]{1,64}$", description: "Bounded reason or qualifier token (keyword, SLOT_TAKEN, a safety kind). Never free text." },
        district: { type: "string", pattern: "^[a-z0-9][a-z0-9-]{0,62}$", description: "District slug only; never an address." },
        careType: { enum: ["DOCTORS", "PHYSIOTHERAPY", "HOME_NURSING"] },
        serviceLocation: { enum: ["IN_CLINIC", "HOME"] },
        ...AGG,
      },
      required: ["eventKey", "action", "market", "occurredAt"],
      additionalProperties: false,
    },
    example: { aggregateId: "booking_confirmed:bki_01JF3ZS020", data: { eventKey: "booking_confirmed:bki_01JF3ZS020", action: "booking_confirmed", market: "EG", occurredAt: "2027-03-04T09:12:44.000Z", providerId: "prv_01JF3ZS010", careType: "DOCTORS", serviceLocation: "IN_CLINIC", aggregateType: "AnalyticsEvent", aggregateId: "booking_confirmed:bki_01JF3ZS020" } },
  },
];

export const ENVELOPE = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://contracts.kiorly.com/events/envelope.schema.json",
  title: "KiorlyEventEnvelope",
  description: "Outbox/webhook envelope. Kiorly's body is exactly {eventId,type,aggregateType,aggregateId,target,occurredAt,data}. Consumers de-duplicate on eventId (at-least-once).",
  type: "object",
  properties: {
    eventId: { type: "string", minLength: 1, description: "Unique per event (Kiorly: outbox row id). De-dup key." },
    type: { type: "string", minLength: 1 },
    aggregateType: { type: "string", minLength: 1 },
    aggregateId: { type: "string", minLength: 1 },
    target: { type: "string", description: "Kiorly outbox target, e.g. KIORLY. Optional for other producers." },
    occurredAt: { type: "string", format: "date-time" },
    data: { type: "object" },
  },
  required: ["eventId", "type", "aggregateType", "aggregateId", "occurredAt", "data"],
};

export function buildSchema(ev) {
  const file = ev.file ?? ev.type;
  const types = [ev.type, ...(ev.aliases ?? [])];
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `https://contracts.kiorly.com/events/${file}.schema.json`,
    title: file,
    description: ev.description,
    "x-producer": ev.producer,
    "x-status": ev.status,
    allOf: [{ $ref: "envelope.schema.json" }],
    type: "object",
    properties: {
      type: types.length === 1 ? { const: ev.type } : { enum: types },
      aggregateType: ev.aggregateTypeAlt ? { enum: [ev.aggregateType, ...ev.aggregateTypeAlt] } : { const: ev.aggregateType },
      data: { type: "object", ...ev.data },
    },
    required: ["type", "aggregateType", "data"],
  };
}

export function buildExample(ev) {
  return {
    eventId: `01JF3ZEVT${ev.type.replace(/[^A-Za-z]/g, "").slice(0, 8).toUpperCase().padEnd(8, "X")}`,
    type: ev.type,
    aggregateType: ev.aggregateType,
    aggregateId: ev.example.aggregateId,
    ...(ev.producer === "kiorly-clinic" || (ev.producer === "kiorly-lab" && ev.type !== "LabResultReleased") ? { target: "KIORLY" } : {}),
    occurredAt: "2027-03-04T09:12:44.000Z",
    data: ev.example.data,
  };
}
