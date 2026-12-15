// Provider onboarding and credentialing (contracts 1.72.0, additive). ONE source for the canonical domain model (OB-04: types/provider-domain.schema.json)
// and the onboarding API (openapi/kiorex-provider-onboarding.v1.openapi.json). Enums follow the shared engine (@kiorex/engines providerOnboarding).
//
// Rules carried by the shapes:
//  - The nine business entities stay DISTINCT and refer to each other by id only: a legal entity is not a facility, a facility is not a tenant, a professional
//    (a person's professional identity) is not an employee (a role in one tenant), an affiliation links a professional to a facility, a marketplace provider is
//    a listing scope, a billing account is who Kiorex bills and a settlement beneficiary is who receives payouts.
//  - Persons are references (Passport subject refs), never names or national ids. Credentials are evidence records, never token claims (ADR-029).
//  - A tax card is document evidence only; Kiorex submits nothing to any government revenue body (ADR-011). Bank details are a pointer to the payout store, never a number.
//  - verificationSource FIXTURE or SIMULATED can never open a regulated or marketplace gate (mock verification never approves a real provider).

const ID = (prefix, description) => ({ type: "string", minLength: 1, maxLength: 128, ...(prefix ? { pattern: `^${prefix}_[A-Za-z0-9_-]{4,120}$` } : {}), ...(description ? { description } : {}) });
const TS = { type: "string", format: "date-time" };
const MARKET = { type: "string", pattern: "^[A-Z]{2}$", description: "ISO 3166-1 alpha-2 market; a provider belongs to its market for life." };
const NAME = { type: "string", minLength: 1, maxLength: 200 };
const NAME_AR = { type: ["string", "null"], maxLength: 200 };
const PERSON_REF = { type: "string", minLength: 1, maxLength: 128, description: "Opaque Passport subject reference of a person. Never a name, phone or national id." };

export const VERTICALS = ["CLINIC", "NURSE", "PHYSIO", "PHARMACY", "LAB", "RADIOLOGY", "DENTAL"];
export const ORGANIZATION_TYPES = ["INDEPENDENT_PROFESSIONAL", "SINGLE_BRANCH", "MULTI_BRANCH", "MULTI_VERTICAL", "ENTERPRISE_GROUP", "HOSPITAL", "DEPARTMENT", "FRANCHISE"];
export const OPERATING_MODES = ["KIORLY_STANDALONE", "KIOREX_MARKETPLACE", "COMBINED"];
export const APPLICATION_STATUSES = ["DRAFT", "AWAITING_SUBMISSION", "SUBMITTED", "AWAITING_DOCUMENTS", "DOCUMENTS_PROCESSING", "AWAITING_VERIFICATION", "VERIFICATION_IN_PROGRESS", "AWAITING_PROVIDER_ACTION", "AWAITING_MANUAL_REVIEW", "AWAITING_AGREEMENT", "AWAITING_PAYMENT", "PROVISIONING", "CONFIGURATION_IN_PROGRESS", "AWAITING_READINESS", "READY_FOR_ACTIVATION", "ACTIVATED", "RESTRICTED", "REJECTED", "SUSPENDED", "WITHDRAWN", "EXPIRED"];
export const TASK_STATUSES = ["NOT_REQUESTED", "REQUIRED", "SUBMITTED", "PROCESSING", "VERIFIED", "UNVERIFIED", "INCONCLUSIVE", "REJECTED", "EXPIRED", "REVOKED", "SUPERSEDED"];
export const VERIFICATION_MODES = ["FIXTURE", "SIMULATED", "PRODUCTION"];
export const VERIFICATION_SOURCES = ["FIXTURE", "SIMULATED", "PRODUCTION", "HUMAN"];
export const CREDENTIAL_KINDS = ["PROFESSIONAL_LICENCE", "SYNDICATE_REGISTRATION", "SPECIALTY_CERTIFICATE", "RADIATION_SAFETY", "FACILITY_LICENCE", "COMMERCIAL_REGISTRATION", "OTHER"];
export const REGISTRIES = ["EMS", "EDA", "MOH", "COMMERCIAL_REGISTRY", "DENTAL_SYNDICATE", "PHARMACISTS_SYNDICATE", "NURSING_SYNDICATE", "PHYSIOTHERAPY_SYNDICATE", "PHYSIO_SYNDICATE", "OTHER"]; // 1.73.0: PHYSIO_SYNDICATE is the engine name; PHYSIOTHERAPY_SYNDICATE (1.72.0) is deprecated
export const ACTIVATION_GATES = ["SOFTWARE_SUBSCRIPTION", "MARKETPLACE_PARTICIPATION", "PAYMENT_ACCEPTANCE", "PAYOUT_ELIGIBILITY", "REGULATED_CLINICAL"];
export const SCOPE_LEVELS = ["ORGANISATION", "FACILITY", "SERVICE", "PROFESSIONAL"];
export const RISK_TIERS = ["LOW", "MEDIUM", "HIGH", "BLOCK"];
export const PRODUCTS = ["CLINIC", "NURSE", "PHARMACY", "LAB", "RADIOLOGY", "DENTAL"];

const SCOPE = { type: "object", required: ["level", "ref"], additionalProperties: false, description: "What a gate or listing applies to: the whole organisation, one facility (branch), one service, or one professional (partial activation).",
  properties: { level: { enum: SCOPE_LEVELS }, ref: { type: "string", minLength: 1, maxLength: 128 } } };

/** OB-04: canonical provider domain model. */
export const DOMAIN = {
  LegalEntity: { type: "object", additionalProperties: false, required: ["legalEntityId", "market", "legalName", "form", "status"],
    description: "The company or person that contracts with Kiorex and owns facilities. Not a facility, not a tenant.",
    properties: {
      legalEntityId: ID("le"), market: MARKET, legalName: NAME, legalNameAr: NAME_AR,
      form: { enum: ["INDIVIDUAL_PRACTITIONER", "SOLE_PROPRIETOR", "PARTNERSHIP", "LLC", "JOINT_STOCK", "NON_PROFIT", "GOVERNMENT", "OTHER"] },
      commercialRegistrationEvidenceRef: { type: ["string", "null"], maxLength: 128, description: "Evidence record of the commercial registration (KYB); the registry number itself lives in the evidence, not here." },
      taxCardEvidenceRef: { type: ["string", "null"], maxLength: 128, description: "Document evidence only (ADR-011): Kiorex files nothing on the provider's behalf." },
      beneficialOwners: { type: "array", maxItems: 50, items: { type: "object", additionalProperties: false, required: ["personRef", "verificationStatus"],
        properties: { personRef: PERSON_REF, sharePercent: { type: ["number", "null"], minimum: 0, maximum: 100 }, verificationStatus: { enum: TASK_STATUSES } } } },
      status: { enum: ["PENDING", "VERIFIED", "RESTRICTED", "CLOSED"] },
    } },
  Facility: { type: "object", additionalProperties: false, required: ["facilityId", "legalEntityId", "market", "name", "verticals", "status"],
    description: "A physical site or branch where care is delivered. Belongs to one legal entity; can be served by several tenants (one per product).",
    properties: {
      facilityId: ID("fac"), legalEntityId: ID("le"), market: MARKET, name: NAME, nameAr: NAME_AR,
      verticals: { type: "array", minItems: 1, uniqueItems: true, items: { enum: VERTICALS } },
      parentFacilityId: { type: ["string", "null"], maxLength: 128, description: "Department inside a hospital, or branch of a group." },
      licenceEvidenceRef: { type: ["string", "null"], maxLength: 128 },
      status: { enum: ["PENDING", "ACTIVE", "RESTRICTED", "CLOSED"] },
    } },
  Tenant: { type: "object", additionalProperties: false, required: ["tenantId", "product", "legalEntityId", "status"],
    description: "A product workspace (Kiorly Clinic, Pharmacy, Lab, Radiology, Dental) provisioned for a legal entity. Not the legal entity and not a facility.",
    properties: {
      tenantId: ID(null, "The product's own organisation id."), product: { enum: PRODUCTS }, legalEntityId: ID("le"),
      facilityIds: { type: "array", maxItems: 500, uniqueItems: true, items: ID("fac") },
      applicationId: { type: ["string", "null"], maxLength: 128, description: "The approved application that drove provisioning (OB-21)." },
      provisioningTemplateVersion: { type: ["string", "null"], maxLength: 60 },
      status: { enum: ["PROVISIONING", "ACTIVE", "SUSPENDED", "CLOSED"] },
    } },
  Professional: { type: "object", additionalProperties: false, required: ["professionalId", "personRef", "market", "professions"],
    description: "A person's professional identity (doctor, nurse, pharmacist...) across tenants. Not an employee: employment is per tenant.",
    properties: {
      professionalId: ID("pro"), personRef: PERSON_REF, market: MARKET,
      professions: { type: "array", minItems: 1, maxItems: 10, uniqueItems: true, items: { enum: ["PHYSICIAN", "DENTIST", "NURSE", "PHYSIOTHERAPIST", "PHARMACIST", "LAB_SPECIALIST", "RADIOLOGIST", "RADIOGRAPHER", "OTHER"] } },
      credentialEvidenceRefs: { type: "array", maxItems: 50, items: ID("cev") },
    } },
  Employee: { type: "object", additionalProperties: false, required: ["employeeId", "tenantId", "personRef", "role", "status"],
    description: "A person's role inside one tenant (staff link). May point at a Professional; receptionists and accountants have none.",
    properties: {
      employeeId: ID("emp"), tenantId: ID(), personRef: PERSON_REF, professionalId: { type: ["string", "null"], maxLength: 128 },
      role: { type: "string", minLength: 1, maxLength: 60 }, status: { enum: ["INVITED", "ACTIVE", "SUSPENDED", "LEFT"] },
      invitationRef: { type: ["string", "null"], maxLength: 128, description: "Passport staff_links invitation that created it." },
    } },
  Affiliation: { type: "object", additionalProperties: false, required: ["affiliationId", "professionalId", "facilityId", "type", "status", "from"],
    description: "Links a professional to a facility where they practise (employed, visiting, contracted or owner). Partial activation can target it.",
    properties: {
      affiliationId: ID("aff"), professionalId: ID("pro"), facilityId: ID("fac"),
      type: { enum: ["EMPLOYED", "VISITING", "CONTRACTED", "OWNER"] }, from: { type: "string", format: "date" }, to: { type: ["string", "null"], format: "date" },
      status: { enum: ["PENDING", "ACTIVE", "RESTRICTED", "ENDED"] },
    } },
  MarketplaceProvider: { type: "object", additionalProperties: false, required: ["marketplaceProviderId", "legalEntityId", "scope", "listingStatus"],
    description: "A Kiorex marketplace listing scope. An expired or revoked credential restricts only the listing it backs (OB-18), never the whole provider, and never re-activates by itself.",
    properties: {
      marketplaceProviderId: ID("mpp"), legalEntityId: ID("le"), scope: SCOPE,
      listingStatus: { enum: ["DRAFT", "ACTIVE", "RESTRICTED", "SUSPENDED", "DELISTED"] },
      restrictedReasons: { type: "array", maxItems: 20, items: { enum: ["CREDENTIAL_EXPIRED", "CREDENTIAL_REVOKED", "GATE_CLOSED", "OPS_HOLD", "PAYOUT_BLOCKED"] } },
    } },
  BillingAccount: { type: "object", additionalProperties: false, required: ["billingAccountId", "legalEntityId", "status"],
    description: "Who Kiorex or a Kiorly product bills (subscriptions, commission). Not the settlement beneficiary.",
    properties: {
      billingAccountId: ID("bac"), legalEntityId: ID("le"), tenantId: { type: ["string", "null"], maxLength: 128 },
      planRef: { type: ["string", "null"], maxLength: 128 }, status: { enum: ["PENDING", "ACTIVE", "PAST_DUE", "CLOSED"] },
    } },
  SettlementBeneficiary: { type: "object", additionalProperties: false, required: ["beneficiaryId", "legalEntityId", "verificationStatus", "status"],
    description: "Who receives payouts. The bank destination is a pointer to the payout store (never an account number here). Payouts need it VERIFIED by a person.",
    properties: {
      beneficiaryId: ID("sbn"), legalEntityId: ID("le"), payoutDestinationRef: { type: ["string", "null"], maxLength: 128 },
      verificationStatus: { enum: TASK_STATUSES }, status: { enum: ["PENDING", "ACTIVE", "BLOCKED", "CLOSED"] },
    } },
  CredentialEvidence: { type: "object", additionalProperties: false, required: ["evidenceId", "subjectType", "subjectRef", "credentialKind", "status", "verificationSource"],
    description: "Evidence that a credential was checked. Never a token claim (ADR-029); products and Passport refer to it by id with consent.",
    properties: {
      evidenceId: ID("cev"), subjectType: { enum: ["PROFESSIONAL", "FACILITY", "LEGAL_ENTITY"] }, subjectRef: { type: "string", minLength: 1, maxLength: 128 },
      credentialKind: { enum: CREDENTIAL_KINDS }, registry: { enum: REGISTRIES }, status: { enum: TASK_STATUSES },
      validUntil: { type: ["string", "null"], format: "date" }, documentRef: { type: ["string", "null"], maxLength: 200, description: "Object-store reference of the uploaded document." },
      verificationSource: { enum: VERIFICATION_SOURCES }, verifiedBy: { type: ["string", "null"], maxLength: 128, description: "Ops person reference when HUMAN." }, verifiedAt: { anyOf: [TS, { type: "null" }] },
    } },
  ApplicationTask: { type: "object", additionalProperties: false, required: ["taskKey", "kind", "status"],
    properties: {
      taskKey: { type: "string", pattern: "^[a-z][a-z0-9_]{1,60}$" }, kind: { enum: ["DOCUMENT", "CREDENTIAL", "AGREEMENT", "KYC", "KYB", "PAYMENT", "PROVISIONING", "TRAINING"] },
      status: { enum: TASK_STATUSES }, required: { type: "boolean" }, evidenceRefs: { type: "array", maxItems: 20, items: { type: "string", minLength: 1, maxLength: 200 } },
      verificationSource: { enum: VERIFICATION_SOURCES }, dueAt: { anyOf: [TS, { type: "null" }] },
      dependsOn: { type: "array", maxItems: 20, items: { type: "string", pattern: "^[a-z][a-z0-9_]{1,60}$" }, description: "1.78.0: tasks that must be VERIFIED first (a credential waits for its evidence documents)." },
      expiresOn: { type: ["string", "null"], format: "date", description: "1.78.0: expiry of the verified credential; a past date can never be recorded as current." },
    } },
  ActivationGate: { type: "object", additionalProperties: false, required: ["gate", "scope", "open", "evaluatedAt"],
    description: "One activation gate for one scope (partial activation per branch, service or professional). Never open on FIXTURE or SIMULATED verification for MARKETPLACE_PARTICIPATION or REGULATED_CLINICAL.",
    properties: {
      gate: { enum: ACTIVATION_GATES }, scope: SCOPE, open: { type: "boolean" },
      blockedBy: { type: "array", maxItems: 30, items: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,60}$" } },
      policyPackVersion: { type: "string", maxLength: 255 }, evaluatedAt: TS,
    } },
  ActivationDecision: { type: "object", additionalProperties: false, required: ["applicationId", "risk", "unmetMandatory", "gates"],
    description: "1.78.0: the server-side activation decision of an application: risk, unmet mandatory requirements, restricted capabilities and the five gates with reason codes.",
    properties: {
      applicationId: ID("pap"),
      risk: { type: "object", additionalProperties: false, required: ["tier", "reasons", "forceManualReview"], properties: { tier: { enum: RISK_TIERS }, reasons: { type: "array", items: { type: "string", maxLength: 80 } }, forceManualReview: { type: "boolean" } } },
      unmetMandatory: { type: "array", maxItems: 100, items: { type: "string", maxLength: 80 } },
      restrictedCapabilities: { type: "array", maxItems: 50, items: { type: "string", maxLength: 80 } },
      gates: { type: "array", minItems: 1, items: { $ref: "#/$defs/ActivationGate" } },
    } },
  ProviderApplication: { type: "object", additionalProperties: false,
    required: ["applicationId", "market", "policyPackVersion", "verticals", "organizationType", "operatingMode", "status", "verificationMode", "tasks", "createdAt", "updatedAt"],
    description: "One provider's application, driven by the engine's transition(). Idempotent creation (Idempotency-Key). Mode D groups are a parent with child applications per branch or vertical.",
    properties: {
      applicationId: ID("pap"), market: MARKET, policyPackVersion: { type: "string", minLength: 1, maxLength: 255, description: "1.78.0: up to 255 (the engine composes one version per policy layer used)." },
      orgRef: { type: "string", minLength: 1, maxLength: 128, description: "1.78.0: the organisation the application belongs to (on the signed product API, always the authenticated organisation)." },
      revision: { type: "integer", minimum: 0, description: "1.78.0: optimistic-concurrency revision of the application." },
      expiresAt: { anyOf: [TS, { type: "null" }], description: "1.78.0: when a stalled application expires." },
      riskSignals: { type: "array", maxItems: 20, items: { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,60}$" }, description: "1.78.0: Kiorex-held risk signals (never partner input)." },
      restrictedCapabilities: { type: "array", maxItems: 50, items: { type: "string", maxLength: 80 }, description: "1.78.0: capabilities restricted because a credential lapsed (OB-18)." },
      verticals: { type: "array", minItems: 1, uniqueItems: true, items: { enum: VERTICALS } },
      organizationType: { enum: ORGANIZATION_TYPES }, operatingMode: { enum: OPERATING_MODES },
      status: { enum: APPLICATION_STATUSES }, verificationMode: { enum: VERIFICATION_MODES },
      legalEntityId: { type: ["string", "null"], maxLength: 128 }, facilityIds: { type: "array", maxItems: 500, items: ID("fac") },
      parentApplicationId: { type: ["string", "null"], maxLength: 128 }, partnerConnectionId: { type: ["string", "null"], maxLength: 128 },
      tasks: { type: "array", maxItems: 100, items: { $ref: "#/$defs/ApplicationTask" } },
      riskTier: { enum: RISK_TIERS }, createdAt: TS, updatedAt: TS, submittedAt: { anyOf: [TS, { type: "null" }] },
    } },
};

/** Domain JSON Schema document ($defs). */
export const DOMAIN_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://contracts.kiorex.com/types/provider-domain.schema.json",
  title: "ProviderDomain",
  description: "Canonical provider onboarding and credentialing model (contracts 1.72.0, OB-04). Nine distinct business entities plus the application, its tasks, credential evidence and activation gates. Ids only between entities; no PHI, no national ids, no bank numbers, no government revenue filing fields (ADR-011).",
  $defs: DOMAIN,
};

const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const PROBLEM = { type: "object", required: ["code", "message"], properties: { code: { type: "string" }, message: { type: "string" } } };
const err = (d) => ({ description: d, content: { "application/json": { schema: ref("Problem") } } });
const ok = (d, s) => ({ description: d, content: { "application/json": { schema: s } } });
const toOpenapi = (s) => JSON.parse(JSON.stringify(s).replace(/#\/\$defs\//g, "#/components/schemas/"));

/** Onboarding API (OB-09 contract). */
export const OPENAPI = {
  openapi: "3.1.0",
  info: { title: "Kiorex provider onboarding API", version: "1.0.0", description: "Provider applications (contracts 1.72.0). Creation is idempotent per Idempotency-Key (a replay answers the first result, a different body with the same key is 409). Status moves only through the engine's transitions; activation gates are computed server-side and fixture or simulated verification never opens a regulated or marketplace gate." },
  servers: [{ url: "/api/v1/partners/v1", description: "1.78.0: product-facing, signed. Every request carries the Kiorly request signature (X-Kiorly-Client-Key, -Timestamp, -Nonce, -Signature) and X-Kiorly-Org-Ref; the organisation is ALWAYS the authenticated one, never a body field." }],
  security: [{ KiorlySignedRequest: [] }],
  paths: {
    "/provider-applications": {
      post: { operationId: "createProviderApplication", summary: "Create (or replay) an application",
        parameters: [{ name: "Idempotency-Key", in: "header", required: true, schema: { type: "string", minLength: 8, maxLength: 128 } }],
        requestBody: { required: true, content: { "application/json": { schema: ref("CreateProviderApplication") } } },
        responses: { 201: ok("Created", ref("ProviderApplication")), 200: ok("Replay of the same key", ref("ProviderApplication")), 400: err("Invalid"), 401: err("Signature missing or wrong"), 409: err("IDEMPOTENCY_KEY_REUSED (same key, different body) or APPLICATION_ALREADY_OPEN (one open application per organisation, market and vertical set)"), 422: err("MARKET_NOT_SUPPORTED: no policy pack for the market (fails closed)") } },
    },
    "/provider-applications/{applicationId}": {
      get: { operationId: "getProviderApplication", parameters: [{ name: "applicationId", in: "path", required: true, schema: { type: "string" } }], responses: { 200: ok("The application", ref("ProviderApplication")), 404: err("Not found") } },
    },
    "/provider-applications/{applicationId}/submit": {
      post: { operationId: "submitProviderApplication", parameters: [{ name: "applicationId", in: "path", required: true, schema: { type: "string" } }], responses: { 200: ok("Submitted", ref("ProviderApplication")), 409: err("INVALID_TRANSITION") } },
    },
    "/provider-applications/{applicationId}/tasks/{taskKey}/evidence": {
      post: { operationId: "attachProviderTaskEvidence", parameters: [{ name: "applicationId", in: "path", required: true, schema: { type: "string" } }, { name: "taskKey", in: "path", required: true, schema: { type: "string" } }],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["evidenceRef"], additionalProperties: false, properties: { evidenceRef: { type: "string", minLength: 1, maxLength: 200 } } } } } },
        responses: { 200: ok("Evidence attached; the task waits for verification", ref("ProviderApplication")), 404: err("Unknown task"), 409: err("TASK_CLOSED") } },
    },
    "/provider-applications/{applicationId}/activation-gates": {
      get: { operationId: "getProviderActivationGates", parameters: [{ name: "applicationId", in: "path", required: true, schema: { type: "string" } }], responses: { 200: ok("1.78.0: the activation decision (risk, unmet requirements, restricted capabilities, gates per scope)", ref("ActivationDecision")) } },
    },
  },
  components: {
    schemas: {
      ...toOpenapi(DOMAIN),
      CreateProviderApplication: { type: "object", additionalProperties: false, required: ["market", "verticals", "organizationType", "operatingMode"],
        properties: { market: MARKET, verticals: { type: "array", minItems: 1, uniqueItems: true, items: { enum: VERTICALS } }, organizationType: { enum: ORGANIZATION_TYPES }, operatingMode: { enum: OPERATING_MODES },
          parentApplicationId: { type: ["string", "null"], maxLength: 128 }, partnerConnectionId: { type: ["string", "null"], maxLength: 128 } } },
      Problem: PROBLEM,
    },
    securitySchemes: { KiorlySignedRequest: { type: "apiKey", in: "header", name: "X-Kiorly-Client-Key", description: "Kiorly request signature (contracts signKiorlyRequest) with X-Kiorly-Org-Ref naming the organisation." } },
  },
};

/** OB-02: the country policy pack schema (data, versioned; unknown markets fail closed). */
export const POLICY_PACK_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://contracts.kiorex.com/schemas/provider-policy-pack.schema.json",
  title: "ProviderPolicyPack",
  description: "Provider onboarding policy for one market (contracts 1.72.0, OB-02). Data, not code: a pack change is a new version. A market without a pack fails closed (no onboarding).",
  type: "object", additionalProperties: false,
  required: ["countryCode", "version", "effectiveFrom", "supportedVerticals", "supportedOrganizationTypes", "supportedOperatingModes", "documents", "credentials", "renewalOpenDays", "marketplaceTwoPersonApproval", "allowStraightThrough", "manualReviewWhen"],
  properties: {
    countryCode: { type: "string", pattern: "^[A-Z]{2}$" }, version: { type: "string", pattern: "^[a-z]{2}-provider-onboarding-\\d+\\.\\d+\\.\\d+$" }, effectiveFrom: { type: "string", format: "date" },
    supportedVerticals: { type: "array", minItems: 1, uniqueItems: true, items: { enum: VERTICALS } },
    supportedOrganizationTypes: { type: "array", minItems: 1, uniqueItems: true, items: { enum: ORGANIZATION_TYPES } },
    supportedOperatingModes: { type: "array", minItems: 1, uniqueItems: true, items: { enum: OPERATING_MODES } },
    documents: { type: "array", items: { type: "object", additionalProperties: false, required: ["key", "kind", "required"], properties: { key: { type: "string", pattern: "^[a-z][a-z0-9_]{1,60}$" }, kind: { type: "string", pattern: "^[A-Z][A-Z0-9_]{1,60}$" }, required: { type: "boolean" }, verticals: { type: "array", items: { enum: VERTICALS } }, organizationTypes: { type: "array", items: { enum: ORGANIZATION_TYPES } }, operatingModes: { type: "array", items: { enum: OPERATING_MODES } } } } },
    credentials: { type: "array", items: { type: "object", additionalProperties: false, required: ["key", "kind", "required"], properties: { key: { type: "string", pattern: "^[a-z][a-z0-9_]{1,60}$" }, kind: { enum: CREDENTIAL_KINDS }, required: { type: "boolean" }, registry: { enum: REGISTRIES }, verticals: { type: "array", items: { enum: VERTICALS } } } } },
    renewalOpenDays: { type: "integer", minimum: 1, maximum: 365 }, marketplaceTwoPersonApproval: { type: "boolean" }, allowStraightThrough: { type: "boolean" },
    manualReviewWhen: { type: "array", uniqueItems: true, items: { enum: ["HIGH_RISK", "FIXTURE_VERIFICATION", "LOW_OCR_CONFIDENCE", "NAME_MISMATCH", "DUPLICATE_SIGNAL", "EXPIRED_CREDENTIAL"] } },
  },
};

/** 1.73.0 (OB-02, engines 0.14.0): the pack as versioned, effective-dated, composable LAYERS (country x vertical x organisation type x operating mode x
 * organisation) with maker-checker approval and rollback metadata, the shape the engine loader (providerPolicyPacks.loadPolicyPackJson) reads. */
const REQ_FILTERS = { verticals: { type: "array", items: { enum: VERTICALS } }, organizationTypes: { type: "array", items: { enum: ORGANIZATION_TYPES } }, operatingModes: { type: "array", items: { enum: OPERATING_MODES } } };
export const POLICY_LAYERS_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://contracts.kiorex.com/types/provider-policy-layers.schema.json",
  title: "ProviderPolicyLayers",
  description: "Provider onboarding policy as layers (contracts 1.73.0, OB-02): { layers: PolicyLayer[] }. A market with no country layer fails closed. An APPROVED layer names two approvers (maker-checker). Every regulator mapping stays NEEDS_COUNSEL_REVIEW until counsel signs it off. Tax registration is document evidence only (ADR-011).",
  type: "object", additionalProperties: false, required: ["layers"],
  properties: { layers: { type: "array", minItems: 1, items: { $ref: "#/$defs/PolicyLayer" } } },
  $defs: {
    PolicyLayer: { type: "object", additionalProperties: false, required: ["scope", "meta", "patch"], properties: {
      scope: { type: "object", additionalProperties: false, required: ["country"], properties: { country: { type: "string", pattern: "^[A-Z]{2}$" }, vertical: { enum: VERTICALS }, organizationType: { enum: ORGANIZATION_TYPES }, operatingMode: { enum: OPERATING_MODES }, orgRef: { type: "string", minLength: 1, maxLength: 128 } } },
      meta: { type: "object", additionalProperties: false, required: ["version", "effectiveFrom", "status", "approvedBy", "changeReason", "regulatoryReview"], properties: {
        version: { type: "string", pattern: "^\\d+\\.\\d+\\.\\d+$" }, effectiveFrom: { type: "string", format: "date" }, effectiveTo: { type: "string", format: "date" }, status: { enum: ["DRAFT", "APPROVED", "RETIRED"] },
        approvedBy: { type: "array", maxItems: 5, uniqueItems: true, items: { type: "string", minLength: 1, maxLength: 128 } }, approvedAt: { type: "string", format: "date-time" },
        changeReason: { type: "string", minLength: 3, maxLength: 500 }, supersedes: { type: "string" }, rollbackOf: { type: "string" },
        regulatoryReview: { enum: ["NEEDS_COUNSEL_REVIEW", "COUNSEL_APPROVED"] }, reviewNote: { type: "string", maxLength: 1000 } },
        if: { properties: { status: { const: "APPROVED" } } }, then: { properties: { approvedBy: { minItems: 2 } } } },
      patch: { type: "object", additionalProperties: false, properties: {
        documents: { type: "object", additionalProperties: false, properties: { add: { type: "array", items: { type: "object", additionalProperties: false, required: ["key", "kind", "required"], properties: { key: { type: "string", pattern: "^[a-z][a-z0-9_]{1,60}$" }, kind: { type: "string", pattern: "^[A-Z][A-Z0-9_]{1,60}$" }, required: { type: "boolean" }, evidence: { enum: ["DOCUMENT_ONLY"] }, ...REQ_FILTERS } } }, remove: { type: "array", items: { type: "string" } } } },
        credentials: { type: "object", additionalProperties: false, properties: { add: { type: "array", items: { type: "object", additionalProperties: false, required: ["key", "kind", "required"], properties: { key: { type: "string", pattern: "^[a-z][a-z0-9_]{1,60}$" }, kind: { enum: CREDENTIAL_KINDS }, required: { type: "boolean" }, registry: { enum: REGISTRIES }, evidence: { type: "array", items: { type: "string" } }, review: { enum: ["NEEDS_COUNSEL_REVIEW", "COUNSEL_APPROVED"] }, ...REQ_FILTERS } } }, remove: { type: "array", items: { type: "string" } } } },
        settings: { type: "object", additionalProperties: false, properties: { renewalOpenDays: { type: "integer", minimum: 1, maximum: 365 }, credentialReminderDays: { type: "array", items: { type: "integer", minimum: 0, maximum: 365 } }, marketplaceTwoPersonApproval: { type: "boolean" }, allowStraightThrough: { type: "boolean" }, manualReviewWhen: { type: "array", items: { enum: ["HIGH_RISK", "FIXTURE_VERIFICATION", "LOW_OCR_CONFIDENCE", "NAME_MISMATCH", "DUPLICATE_SIGNAL", "EXPIRED_CREDENTIAL"] } }, lowConfidenceThreshold: { type: "number", minimum: 0, maximum: 1 }, applicationExpiryDays: { type: "integer", minimum: 1, maximum: 730 } } },
        supports: { type: "object", additionalProperties: false, properties: { ...REQ_FILTERS } },
      } },
    } },
  },
};
