// Builds openapi/kiorly-pay-recovery.v1.openapi.json: ROUTE AND DTO STUBS for Kiorly Pay refund recovery and payout holds (contracts 2.27.0, unit U10).
// Three audiences on one base path: PRODUCT (signed product API), PROVIDER (own organisation only, Business apps) and ADMIN (Control Center, GLOBAL_FINANCIAL_GOVERNANCE).
// Contract first: the Pay runtime (backend-components `src/pay`) serves these shapes after U4 to U9; until then UI units build against the schemas and the fixtures in this contract.
// Nothing here carries a legal, regulatory or country value; a policy parameter VALUE has a typed shape per key in `@kiorly/pay-contract` and is `unknown` here.
// Run: node scripts/kiorly-pay-recovery-openapi.mjs. test/pay-recovery-2.27.test.ts fails on drift.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PAY_RECOVERY_VOCAB as V } from "./pay-recovery-vocab.mjs";

export const ERROR_CODES_BY_STATUS = {
  400: ["IDEMPOTENCY_KEY_REQUIRED", "INVALID_AMOUNT", "INVALID_QUERY", "REASON_REQUIRED", "REVIEW_DATE_REQUIRED", "SCOPE_INVALID"],
  401: ["PRODUCT_KEY_REQUIRED", "UNKNOWN_PRODUCT_KEY", "NONCE_REUSED", "SESSION_REQUIRED", "HMAC_*"],
  403: ["MERCHANT_SCOPE", "PROVIDER_SCOPE", "ADMIN_SCOPE_REQUIRED", "MAKER_CHECKER_REQUIRED", "FRESH_MFA_REQUIRED", "RELEASE_AUTHORITY_INSUFFICIENT"],
  404: ["FEATURE_DISABLED", "NOT_FOUND"],
  409: ["IDEMPOTENCY_KEY_REUSED", "DUPLICATE_RISK", "STATE_NOT_ALLOWED", "GATE_INACTIVE", "KILL_SWITCH_OFF", "CONCURRENT_MODIFICATION", "HOLD_PAYOUT_RACE"],
  422: ["AMOUNT_EXCEEDS_LIMIT", "CURRENCY_MISMATCH", "POLICY_NOT_ACTIVE"],
  503: ["PAY_ENVIRONMENT_REFUSED"],
};

const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const str = (extra = {}) => ({ type: "string", ...extra });
const id = { type: "string", pattern: "^[A-Za-z0-9_.:-]{1,120}$" };
const minor = (d) => ({ type: "integer", minimum: 0, description: `${d} Integer minor units of the row's currency (never a float).` });
const signed = (d) => ({ type: "integer", description: `${d} Signed integer minor units of the row's currency.` });
const ts = { type: "string", format: "date-time" };
const code = { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,63}$" };
const reasonCode = { ...code, description: "Closed reason code chosen by the actor. The free-text justification, where the workflow has one, stays in the Pay record." };
const json = (schema) => ({ "application/json": { schema } });
const err = (status) => ({ description: ERROR_CODES_BY_STATUS[status].join(", "), content: json(ref("Error")) });
const idem = { name: "Idempotency-Key", in: "header", required: true, schema: { type: "string", pattern: "^[A-Za-z0-9_.:-]{8,120}$" }, description: "Required on every POST. The same key with a different body is refused 409 IDEMPOTENCY_KEY_REUSED; the same key and body returns the first result." };
const orgQ = { name: "orgId", in: "query", required: true, schema: { type: "string", minLength: 1, maxLength: 128 }, description: "Organisation the product acts for (checked against the product key scope: 403 MERCHANT_SCOPE)." };
const cursorQ = { name: "cursor", in: "query", required: false, schema: str({ maxLength: 256 }) };
const limitQ = { name: "limit", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 200, default: 50 } };
const currencyQ = { name: "currency", in: "query", required: false, schema: ref("Currency"), description: "Filter to one currency; rows are never mixed." };
const pathId = (n) => ({ name: n, in: "path", required: true, schema: id });
const listOf = (name, extra = {}) => ({ type: "object", required: ["items"], properties: { items: { type: "array", items: ref(name) }, nextCursor: str({ maxLength: 256 }), ...extra }, additionalProperties: false });

const SEC = { PRODUCT: [{ productKeyHmac: [] }], PROVIDER: [{ providerSession: [] }], ADMIN: [{ adminSession: ["GLOBAL_FINANCIAL_GOVERNANCE"] }] };
const errors = (audience) => ({ 400: err(400), [audience === "PRODUCT" ? 401 : 401]: err(401), 403: err(403), 404: err(404), 409: err(409), 503: err(503) });

const op = (audience, operationId, summary, { parameters = [], body, response, status = 200, write = false, extraErrors = {} }) => ({
  operationId, summary, "x-kiorly-audience": audience, security: SEC[audience],
  parameters: [...parameters, ...(write ? [idem] : [])],
  ...(body ? { requestBody: { required: true, content: json(typeof body === "string" ? ref(body) : body) } } : {}),
  responses: { [status]: { description: "OK", content: json(typeof response === "string" ? ref(response) : response) }, ...errors(audience), ...extraErrors },
});

const MONEY = { type: "object", required: ["amountMinor", "currency"], properties: { amountMinor: minor("Amount."), currency: ref("Currency") }, additionalProperties: false };
const POS_MONEY = { type: "object", required: ["amountMinor", "currency"], properties: { amountMinor: { type: "integer", minimum: 1, description: "Amount in integer minor units, greater than zero." }, currency: ref("Currency") }, additionalProperties: false };
const keyEnum = { enum: V.PAY_PARAMETER_KEYS };

const schemas = {
  Currency: { type: "string", pattern: "^[A-Z]{3}$", description: "ISO 4217 code; rows are never converted or mixed." },
  Country: { enum: V.PAY_POLICY_COUNTRIES, description: "Policy overlay country. No fallback between countries: a provider outside this list is INACTIVE for every gated operation." },
  Money: MONEY,
  PositiveMoney: POS_MONEY,
  Error: { type: "object", required: ["code"], properties: { code: str(), message: str(), gate: ref("GateResult") }, additionalProperties: false, description: "A 409 GATE_INACTIVE carries the gate result so a screen can show which parameters are missing." },
  // ---- gate (design 6, 7, 10.3) ----
  GateResult: {
    description: "Legal parameter gate result for one operation and country (evaluateGate of @kiorly/pay-contract). INACTIVE_UNVALIDATED is a recorded, intended state, not an error: no default is substituted and nothing moves.",
    oneOf: [
      { type: "object", required: ["status", "operation", "country", "policyVersionIds"], properties: { status: { const: "ACTIVE" }, operation: { enum: V.PAY_OPERATIONS }, country: ref("Country"), policyVersionIds: { type: "array", items: id, maxItems: 16 } }, additionalProperties: false },
      { type: "object", required: ["status", "operation", "country", "missingKeys", "reasons", "policyVersionIds"], properties: { status: { const: "INACTIVE_UNVALIDATED" }, operation: { enum: V.PAY_OPERATIONS }, country: str({ pattern: "^[A-Z]{2}$" }), missingKeys: { type: "array", items: keyEnum, maxItems: 24, uniqueItems: true }, reasons: { type: "object", propertyNames: keyEnum, additionalProperties: { enum: V.PAY_GATE_REASONS } }, policyVersionIds: { type: "array", items: id, maxItems: 16 } }, additionalProperties: false },
      { type: "object", required: ["status", "operation", "country"], properties: { status: { const: "NOT_OFFERED" }, operation: { enum: V.PAY_OPERATIONS }, country: str({ pattern: "^[A-Z]{2}$" }) }, additionalProperties: false },
    ],
    discriminator: { propertyName: "status" },
  },
  // ---- product API ----
  RefundLiability: { type: "object", required: ["customerRefund", "providerAttributed", "platformAttributed", "commissionReversal", "pspFeeLoss"], properties: { customerRefund: ref("Money"), providerAttributed: ref("Money"), platformAttributed: ref("Money"), commissionReversal: ref("Money"), pspFeeLoss: ref("Money") }, additionalProperties: false, description: "providerAttributed + platformAttributed = customerRefund + pspFeeLoss." },
  EvaluateRefundResponse: { type: "object", required: ["outcome", "reasonCodes", "gate", "policyVersionIds"], properties: { outcome: { enum: V.PAY_REFUND_OUTCOMES, description: "Evaluated, never auto-rejected: an unvalidated country is INACTIVE_UNVALIDATED, not INELIGIBLE." }, reasonCodes: { type: "array", items: { enum: V.PAY_REFUND_REASON_CODES } }, gate: ref("GateResult"), liability: ref("RefundLiability"), policyVersionIds: { type: "array", items: id, maxItems: 16 } }, additionalProperties: false },
  RequestRefundAfterPayoutRequest: { type: "object", required: ["refundId", "amount"], properties: { refundId: id, amount: POS_MONEY }, additionalProperties: false },
  RecoveryClaimSummary: { type: "object", required: ["claimId", "sourceKind", "sourceRef", "state", "currency", "outstandingMinor"], properties: { claimId: id, sourceKind: { enum: V.PAY_RECOVERY_CLAIM_KINDS }, sourceRef: id, state: { enum: V.PAY_RECOVERY_STATES }, currency: ref("Currency"), outstandingMinor: minor("Still owed by the provider on this claim.") }, additionalProperties: false },
  PaymentRecoveryView: { type: "object", required: ["paymentId", "claims"], properties: { paymentId: id, recoveryRootId: id, currency: ref("Currency"), paidOutMinor: minor("Provider share actually paid out for this payment (the recovery cap)."), recoveredMinor: minor("Recovered so far."), outstandingMinor: minor("Outstanding."), claims: { type: "array", items: ref("RecoveryClaimSummary") }, gate: ref("GateResult") }, additionalProperties: false },
  // ---- provider views (own organisation only; provider-safe) ----
  ProviderBalance: { type: "object", required: ["providerId", "currency", "availableMinor", "pendingMinor", "reservedMinor", "heldMinor", "negativeMinor", "inTransitMinor", "asOf"], properties: {
    providerId: id, currency: ref("Currency"), availableMinor: minor("Owed to the provider and payable now."), pendingMinor: minor("Not yet released for payout."), reservedMinor: minor("Retained as a reserve; still owed to the provider."),
    heldMinor: minor("Held under a payout hold; still owed to the provider. No class or reason here."), negativeMinor: minor("What the provider owes the platform (a receivable magnitude, never a negative payable)."), inTransitMinor: minor("In a submitted payout."), asOf: ts }, additionalProperties: false },
  ProviderBalancesResponse: { type: "object", required: ["balances"], properties: { balances: { type: "array", items: ref("ProviderBalance"), description: "One row per currency." } }, additionalProperties: false },
  PayoutDeduction: { type: "object", required: ["kind", "amountMinor", "currency"], properties: { kind: { enum: V.PAY_DEDUCTION_KINDS }, amountMinor: minor("Deducted."), currency: ref("Currency"), claimId: id, holdRef: id }, additionalProperties: false },
  UpcomingPayout: { type: "object", required: ["payoutRef", "currency", "scheduledFor", "grossMinor", "deductions", "netMinor"], properties: { payoutRef: id, currency: ref("Currency"), scheduledFor: ts, grossMinor: minor("Before deductions."), deductions: { type: "array", items: ref("PayoutDeduction"), description: "Fixed order: commission netting first, then recovery offsets." }, netMinor: minor("After deductions.") }, additionalProperties: false },
  ProviderDeduction: { type: "object", required: ["deductionRef", "kind", "amountMinor", "currency", "postedAt", "ledgerTxId"], properties: { deductionRef: id, kind: { enum: V.PAY_DEDUCTION_KINDS }, amountMinor: minor("Deducted."), currency: ref("Currency"), postedAt: ts, ledgerTxId: id, claimId: id }, additionalProperties: false },
  RecoveryInstalment: { type: "object", required: ["dueAt", "amountMinor", "status"], properties: { dueAt: ts, amountMinor: minor("Scheduled allocation."), status: { enum: ["SCHEDULED", "PAID", "PAUSED", "SKIPPED"] } }, additionalProperties: false },
  ProviderRecoveryView: { type: "object", required: ["claimId", "state", "sourceKind", "currency", "originalAmountMinor", "recoveredMinor", "outstandingMinor", "instalments"], properties: { claimId: id, state: { enum: V.PAY_RECOVERY_STATES }, sourceKind: { enum: V.PAY_RECOVERY_CLAIM_KINDS }, currency: ref("Currency"), originalAmountMinor: minor("Provider-attributed amount of the claim."), recoveredMinor: minor("Recovered so far."), outstandingMinor: minor("Still owed."), instalments: { type: "array", items: ref("RecoveryInstalment"), description: "Schedule derived from the validated policy; empty while the schedule parameter is unvalidated." }, disputeOpen: { type: "boolean" }, policyVersionIds: { type: "array", items: id, maxItems: 16, description: "Policy versions the terms came from, so the provider can cite them." } }, additionalProperties: false },
  ProviderHoldView: {
    description: "What a provider may see of a hold. NEUTRAL by default (status only, no class, no reason): tipping-off is a legal question. The class and template are present only when the validated notification wording for the class says disclose.",
    oneOf: [
      { type: "object", required: ["holdRef", "status", "reasonCode", "disclosed", "currency", "heldMinor"], properties: { holdRef: id, status: { enum: V.PAY_PROVIDER_HOLD_STATUSES }, reasonCode: { const: "NEUTRAL_UNDER_REVIEW" }, disclosed: { const: false }, currency: ref("Currency"), heldMinor: minor("Still held."), appealable: { type: "boolean" }, appealByAt: ts }, additionalProperties: false },
      { type: "object", required: ["holdRef", "status", "reasonCode", "disclosed", "holdClass", "templateRef", "currency", "heldMinor"], properties: { holdRef: id, status: { enum: V.PAY_PROVIDER_HOLD_STATUSES }, reasonCode: { const: "DISCLOSED_BY_TEMPLATE" }, disclosed: { const: true }, holdClass: { enum: V.PAY_HOLD_CLASSES }, templateRef: id, currency: ref("Currency"), heldMinor: minor("Still held."), appealable: { type: "boolean" }, appealByAt: ts }, additionalProperties: false },
    ],
    discriminator: { propertyName: "disclosed" },
  },
  StatementLine: { type: "object", required: ["kind", "amountMinor", "ledgerTxId", "postedAt"], properties: { kind: { enum: V.PAY_STATEMENT_LINE_KINDS }, amountMinor: signed("Movement."), ledgerTxId: id, postedAt: ts, claimId: id, holdRef: id }, additionalProperties: false },
  ProviderStatementSummary: { type: "object", required: ["statementId", "currency", "periodStart", "periodEnd", "generatedAt"], properties: { statementId: id, currency: ref("Currency"), periodStart: ts, periodEnd: ts, generatedAt: ts }, additionalProperties: false },
  ProviderStatement: { type: "object", required: ["statementId", "currency", "periodStart", "periodEnd", "openingMinor", "closingMinor", "lines", "generatedAt"], properties: { statementId: id, currency: ref("Currency"), periodStart: ts, periodEnd: ts, openingMinor: signed("Opening balance."), closingMinor: signed("Closing balance."), lines: { type: "array", items: ref("StatementLine"), description: "Every line links one ledger transaction." }, generatedAt: ts }, additionalProperties: false },
  CreateProviderFinancialDisputeRequest: { type: "object", required: ["claimId", "reasonCode", "message"], properties: { claimId: id, reasonCode, message: str({ minLength: 1, maxLength: 2000, description: "The provider's own words; stored in the Pay record, never copied into an event." }) }, additionalProperties: false },
  CreateProviderAppealRequest: { type: "object", required: ["holdRef", "message"], properties: { holdRef: id, message: str({ minLength: 1, maxLength: 2000, description: "The provider's own words; stored in the Pay record, never copied into an event." }) }, additionalProperties: false },
  ProviderCaseReceipt: { type: "object", required: ["caseId", "status", "submittedAt"], properties: { caseId: id, status: { enum: ["RECEIVED", "IN_REVIEW", "DECIDED"] }, submittedAt: ts }, additionalProperties: false },
  // ---- admin: shared ----
  AdminActionReceipt: { type: "object", required: ["requestId", "actorRef", "actorRole", "approvalId", "policyVersionIds", "recordedAt"], properties: { requestId: id, actorRef: id, actorRole: { enum: ["FINANCE_OPERATOR", "FINANCE_CHECKER", "RISK", "COMPLIANCE", "LEGAL", "OPS_ADMIN", "PLATFORM_ADMIN"] }, approvalId: { anyOf: [id, { type: "null" }], description: "The approval record for a checked action; null for a plain proposal." }, policyVersionIds: { type: "array", items: id, maxItems: 16 }, recordedAt: ts }, additionalProperties: false, description: "Every admin write records actor, role, approval id, policy version ids and request id (design 8.1)." },
  // ---- admin: policies ----
  PolicyScope: { type: "object", required: ["country"], properties: { country: ref("Country"), providerClass: id, providerId: id }, additionalProperties: false, description: "Resolution: platform default, country overlay, provider class, provider override. An override may only be stricter unless a second approver allows otherwise." },
  PolicyParameterView: { type: "object", required: ["key", "status", "countryRef"], properties: { key: keyEnum, valueType: str({ maxLength: 64 }), value: { description: "Typed per key by @kiorly/pay-contract; null until entered. Never supplied by an agent." }, status: { enum: ["UNVALIDATED", "VALIDATED"] }, countryRef: ref("Country"), validatedBy: id, evidenceRef: id, validatedAt: ts }, additionalProperties: false },
  PolicyVersionSummary: { type: "object", required: ["policyVersionId", "scope", "state", "parameters"], properties: { policyVersionId: id, scope: ref("PolicyScope"), state: { enum: V.PAY_POLICY_STATES }, effectiveFrom: ts, expiresAt: ts, supersedes: id, makerRef: id, checkerRef: id, parameters: { type: "array", items: ref("PolicyParameterView") } }, additionalProperties: false },
  ProposePolicyVersionRequest: { type: "object", required: ["scope", "parameters"], properties: { scope: ref("PolicyScope"), effectiveFrom: ts, parameters: { type: "array", maxItems: 24, items: { type: "object", required: ["key"], properties: { key: keyEnum, value: { description: "Typed per key by the server." } }, additionalProperties: false } } }, additionalProperties: false },
  ValidatePolicyParameterRequest: { type: "object", required: ["key", "country", "policyVersionId", "evidenceRef"], properties: { key: keyEnum, country: ref("Country"), policyVersionId: id, evidenceRef: { ...id, description: "Counsel evidence reference (D-FIN-LEGAL-VALIDATION-1). Required: no parameter becomes VALIDATED without one." } }, additionalProperties: false },
  PolicyWriteResult: { type: "object", required: ["receipt", "policy"], properties: { receipt: ref("AdminActionReceipt"), policy: ref("PolicyVersionSummary") }, additionalProperties: false },
  // ---- admin: claims ----
  ClaimAllocation: { type: "object", required: ["allocationId", "allocationKind", "amountMinor", "postedAt", "ledgerTxId"], properties: { allocationId: id, allocationKind: { enum: V.PAY_RECOVERY_ALLOCATION_KINDS }, amountMinor: minor("Allocated."), postedAt: ts, ledgerTxId: id, payoutId: id }, additionalProperties: false },
  ClaimAdminView: { type: "object", required: ["claimId", "recoveryRootId", "providerId", "country", "sourceKind", "state", "currency", "originalAmountMinor", "providerAttributedMinor", "platformAttributedMinor", "recoveredMinor", "outstandingMinor", "policyVersionIds", "openedAt", "updatedAt"], properties: {
    claimId: id, recoveryRootId: id, providerId: id, country: str({ pattern: "^[A-Z]{2}$" }), sourceKind: { enum: V.PAY_RECOVERY_CLAIM_KINDS }, state: { enum: V.PAY_RECOVERY_STATES }, currency: ref("Currency"),
    originalAmountMinor: minor("Customer refund amount."), providerAttributedMinor: minor("Debited to the provider receivable."), platformAttributedMinor: minor("Carried by the platform."), recoveredMinor: minor("Recovered."), outstandingMinor: minor("Outstanding."),
    liability: { enum: ["PROVIDER", "PLATFORM", "UNDECIDED"] }, gate: ref("GateResult"), allocations: { type: "array", items: ref("ClaimAllocation") }, policyVersionIds: { type: "array", items: id, maxItems: 16 }, openedAt: ts, updatedAt: ts }, additionalProperties: false },
  ReviewRecoveryClaimRequest: { type: "object", required: ["decision", "reasonCode"], properties: { decision: { enum: ["ELIGIBLE", "INELIGIBLE"] }, reasonCode }, additionalProperties: false },
  AttributeRecoveryClaimRequest: { type: "object", required: ["attribution", "reasonCode"], properties: { attribution: { enum: V.PAY_LIABILITY_ATTRIBUTIONS }, reasonCode }, additionalProperties: false },
  ClaimActionRequest: { type: "object", required: ["reasonCode"], properties: { reasonCode }, additionalProperties: false },
  ProposeWriteOffRequest: { type: "object", required: ["reasonCode", "amount"], properties: { reasonCode, amount: POS_MONEY }, additionalProperties: false },
  ApproveWriteOffRequest: { type: "object", required: ["writeOffRef"], properties: { writeOffRef: id }, additionalProperties: false },
  ClaimWriteResult: { type: "object", required: ["receipt", "claim"], properties: { receipt: ref("AdminActionReceipt"), claim: ref("ClaimAdminView") }, additionalProperties: false },
  // ---- admin: holds ----
  HoldScope: { oneOf: [
    { type: "object", required: ["kind"], properties: { kind: { const: "PROVIDER_FULL" } }, additionalProperties: false },
    { type: "object", required: ["kind", "amount"], properties: { kind: { const: "PROVIDER_PARTIAL" }, amount: POS_MONEY }, additionalProperties: false },
    { type: "object", required: ["kind", "paymentIds"], properties: { kind: { const: "TRANSACTION" }, paymentIds: { type: "array", items: id, minItems: 1, maxItems: 500, uniqueItems: true } }, additionalProperties: false },
    { type: "object", required: ["kind", "disputeId", "amount"], properties: { kind: { const: "DISPUTED_AMOUNT" }, disputeId: id, amount: POS_MONEY }, additionalProperties: false },
  ], discriminator: { propertyName: "kind" } },
  HoldAdminView: { type: "object", required: ["holdId", "providerId", "country", "holdClass", "scope", "state", "reasonCode", "reviewDueAt", "currency", "heldMinor", "remainingMinor", "policyVersionIds", "createdAt"], properties: { holdId: id, providerId: id, country: str({ pattern: "^[A-Z]{2}$" }), holdClass: { enum: V.PAY_HOLD_CLASSES }, scope: ref("HoldScope"), state: { enum: V.PAY_HOLD_STATES }, reasonCode, reviewDueAt: ts, currency: ref("Currency"), heldMinor: minor("Placed."), remainingMinor: minor("Still held."), legalReferenceId: id, policyVersionIds: { type: "array", items: id, maxItems: 16 }, createdAt: ts }, additionalProperties: false },
  ProposeHoldRequest: { type: "object", required: ["holdClass", "scope", "reasonCode", "reviewDueAt"], properties: { holdClass: { enum: V.PAY_HOLD_CLASSES }, scope: ref("HoldScope"), reasonCode, reviewDueAt: { ...ts, description: "Chosen by a human. There is no default date: a hold without one is refused (REVIEW_DATE_REQUIRED)." } }, additionalProperties: false, description: "The provider comes from the path. Protective placement by a human is always available; automation needs the validated policy and its gate." },
  ApproveHoldRequest: { type: "object", properties: { note: str({ maxLength: 500, description: "Optional approver note, kept in the Pay approval record." }) }, additionalProperties: false },
  ReviewHoldRequest: { type: "object", required: ["outcome", "reasonCode"], properties: { outcome: { enum: ["KEEP", "RELEASE"] }, reasonCode, nextReviewDueAt: { ...ts, description: "Required when the outcome keeps the hold." } }, additionalProperties: false },
  ReleaseHoldRequest: { type: "object", required: ["action", "reasonCode"], properties: { action: { enum: ["RELEASE_PARTIAL", "RELEASE_FULL"] }, amount: POS_MONEY, disputedAmount: POS_MONEY, disputeWon: { type: "boolean" }, reasonCode }, additionalProperties: false },
  ConvertHoldRequest: { type: "object", required: ["claimId", "amount"], properties: { claimId: id, amount: POS_MONEY }, additionalProperties: false },
  DecideAppealRequest: { type: "object", required: ["decision", "reasonCode"], properties: { decision: { enum: V.PAY_APPEAL_DECISIONS }, reasonCode, releaseAmount: POS_MONEY }, additionalProperties: false },
  RegisterHoldOrderRequest: { type: "object", required: ["legalReferenceId"], properties: { legalReferenceId: { ...id, description: "Opaque legal reference id recorded for the case; never the order text." }, fields: { type: "object", maxProperties: 32, additionalProperties: str({ maxLength: 200 }), description: "Order fields required by the validated `hold.orderRequiredFields`." } }, additionalProperties: false, description: "Registers an order against a hold (ORDER_PENDING). Honouring it is the HONOUR_ORDER operation, inactive until its parameters are validated." },
  HoldActionDecision: { type: "object", required: ["allowed", "reasons"], properties: { allowed: { type: "boolean" }, reasons: { type: "array", items: { enum: V.PAY_HOLD_ACTION_REASONS } }, targetState: { enum: V.PAY_HOLD_STATES }, effect: { type: "object", required: ["kind", "from", "to", "amount"], properties: { kind: { enum: ["RELEASE", "CONVERT_TO_RECOVERY", "LEGAL_DISPOSITION"] }, from: { const: "PAYOUT_HOLD" }, to: { enum: V.PAY_HOLD_EFFECT_DESTINATIONS }, amount: POS_MONEY }, additionalProperties: false }, gate: ref("GateResult") }, additionalProperties: false },
  HoldWriteResult: { type: "object", required: ["receipt", "hold"], properties: { receipt: ref("AdminActionReceipt"), hold: ref("HoldAdminView"), decision: ref("HoldActionDecision") }, additionalProperties: false },
  AppealAdminView: { type: "object", required: ["appealId", "holdId", "providerId", "status", "submittedAt"], properties: { appealId: id, holdId: id, providerId: id, status: { enum: ["RECEIVED", "IN_REVIEW", "DECIDED"] }, decision: { enum: V.PAY_APPEAL_DECISIONS }, submittedAt: ts, decidedAt: ts }, additionalProperties: false },
  // ---- admin: reports, inbox, kill switches ----
  ExposureRow: { type: "object", required: ["currency", "receivableTotalMinor", "negativeBalanceProviderCount", "heldTotalMinor", "heldByClass", "overdueReviewCount"], properties: { currency: ref("Currency"), receivableTotalMinor: minor("Open provider receivables."), negativeBalanceProviderCount: { type: "integer", minimum: 0 }, heldTotalMinor: minor("Held under open holds."), heldByClass: { type: "array", items: { type: "object", required: ["holdClass", "heldMinor"], properties: { holdClass: { enum: V.PAY_HOLD_CLASSES }, heldMinor: minor("Held in this class.") }, additionalProperties: false } }, overdueReviewCount: { type: "integer", minimum: 0 } }, additionalProperties: false },
  ExposureReport: { type: "object", required: ["rows", "asOf"], properties: { rows: { type: "array", items: ref("ExposureRow"), description: "One row per currency." }, asOf: ts }, additionalProperties: false },
  AgingBucket: { type: "object", required: ["fromDays", "outstandingMinor", "claimCount"], properties: { fromDays: { type: "integer", minimum: 0 }, toDays: { type: "integer", minimum: 0, description: "Absent on the open-ended last bucket." }, outstandingMinor: minor("Outstanding in the bucket."), claimCount: { type: "integer", minimum: 0 } }, additionalProperties: false },
  AgingReport: { type: "object", required: ["currency", "buckets", "asOf"], properties: { currency: ref("Currency"), buckets: { type: "array", items: ref("AgingBucket") }, asOf: ts }, additionalProperties: false },
  ApprovalInboxItem: { type: "object", required: ["approvalId", "kind", "subjectRef", "makerRef", "requestedAt", "requiredApprovers", "approvedCount", "requiresFreshMfa"], properties: { approvalId: id, kind: { enum: ["POLICY_PUBLISH", "PARAMETER_VALIDATION", "CLAIM_REVIEW", "WRITE_OFF", "HOLD_ACTIVATION", "HOLD_RELEASE", "HOLD_CONVERSION", "LEGAL_DISPOSITION", "APPEAL_DECISION"] }, subjectRef: id, makerRef: id, requestedAt: ts, requiredApprovers: { type: "integer", minimum: 1 }, approvedCount: { type: "integer", minimum: 0 }, requiresFreshMfa: { type: "boolean" } }, additionalProperties: false },
  KillSwitchView: { type: "object", required: ["flagKey", "enabled"], properties: { flagKey: { enum: ["pay.recovery_v1", "pay.recovery_funding", "pay.recovery_offsets", "pay.holds_v1", "pay.holds_autoplace", "pay.holds_release", "pay.provider_balance_views_v1"] }, killTarget: { enum: ["recovery.funding", "recovery.offsets", "holds.autoplace", "holds.release"] }, enabled: { type: "boolean", description: "ON means permitted. A switch only restricts: ON never activates an operation the legal gate holds inactive." }, changedAt: ts, changedByRef: id }, additionalProperties: false },
};

const prov = (path) => `/providers/me/${path}`;
export function buildPayRecoveryOpenApi(version) {
  return {
    openapi: "3.1.0",
    info: { title: "Kiorly Pay refund recovery and payout holds API (route and DTO stubs)", version: "1.0.0", "x-contracts-version": version,
      description: "Contract-first stubs for units U10 to U12 of the Kiorly Pay recovery and holds programme. Three audiences: PRODUCT (signed product key), PROVIDER (own organisation only) and ADMIN (Control Center). Money-moving operations stay INACTIVE until their legal parameters are VALIDATED for the provider's country (GateResult); read-only evaluation, protective holds with a human-set review date, simulation and reports are always available. No legal value, no automatic bank debit, no forfeiture." },
    servers: [{ url: "/api/v1/kiorly-pay/v1", description: "Relative to the Kiorly API origin (global prefix api/v1)" }],
    paths: {
      "/refunds/{refundId}/evaluate": { post: op("PRODUCT", "evaluateRefundAfterPayout", "Evaluate a refund requested after the provider was paid: decision, liability split and gate status (never auto-rejected)", { parameters: [pathId("refundId"), orgQ], write: true, response: "EvaluateRefundResponse" }) },
      "/refunds/{refundId}/request-after-payout": { post: op("PRODUCT", "requestRefundAfterPayout", "Open a recovery claim for a refund after payout (idempotent by header key)", { parameters: [pathId("refundId"), orgQ], write: true, body: "RequestRefundAfterPayoutRequest", response: "ClaimWriteResult", status: 201 }) },
      "/payments/{paymentId}/recovery": { get: op("PRODUCT", "getPaymentRecovery", "The recovery root of a payment and its claims", { parameters: [pathId("paymentId"), orgQ], response: "PaymentRecoveryView" }) },
      [prov("balance")]: { get: op("PROVIDER", "getProviderBalance", "Own balance per currency: available, pending, reserved, held, negative, in transit", { response: "ProviderBalancesResponse" }) },
      [prov("upcoming-payouts")]: { get: op("PROVIDER", "listProviderUpcomingPayouts", "Upcoming payouts with their deductions", { parameters: [currencyQ, limitQ, cursorQ], response: listOf("UpcomingPayout") }) },
      [prov("deductions")]: { get: op("PROVIDER", "listProviderDeductions", "Deductions taken from own payouts (commission, recovery offsets, reserve funding, holds)", { parameters: [currencyQ, limitQ, cursorQ], response: listOf("ProviderDeduction") }) },
      [prov("recoveries")]: { get: op("PROVIDER", "listProviderRecoveries", "Own recovery claims and their schedule", { parameters: [currencyQ, limitQ, cursorQ], response: listOf("ProviderRecoveryView") }) },
      [prov("holds")]: { get: op("PROVIDER", "listProviderHolds", "Own holds: neutral status unless a validated template discloses the class", { parameters: [currencyQ, limitQ, cursorQ], response: listOf("ProviderHoldView") }) },
      [prov("statements")]: { get: op("PROVIDER", "listProviderStatements", "Own statements per period and currency", { parameters: [currencyQ, limitQ, cursorQ], response: listOf("ProviderStatementSummary") }) },
      [prov("statements/{statementId}")]: { get: op("PROVIDER", "getProviderStatement", "One statement with every line linked to a ledger transaction", { parameters: [pathId("statementId")], response: "ProviderStatement" }) },
      [prov("disputes")]: { post: op("PROVIDER", "createProviderFinancialDispute", "Open a financial dispute on a recovery claim (pauses allocations while it is open)", { write: true, body: "CreateProviderFinancialDisputeRequest", response: "ProviderCaseReceipt", status: 201 }) },
      [prov("appeals")]: { post: op("PROVIDER", "createProviderAppeal", "Appeal a hold", { write: true, body: "CreateProviderAppealRequest", response: "ProviderCaseReceipt", status: 201 }) },
      "/admin/policies": {
        get: op("ADMIN", "listPolicyVersions", "Policy versions and their parameters per country (UNVALIDATED or VALIDATED)", { parameters: [{ name: "country", in: "query", required: false, schema: ref("Country") }, limitQ, cursorQ], response: listOf("PolicyVersionSummary") }),
        post: op("ADMIN", "proposePolicyVersion", "Propose a policy version (maker). Values are entered by the owners, never by an agent", { write: true, body: "ProposePolicyVersionRequest", response: "PolicyWriteResult", status: 201 }),
      },
      "/admin/policies/{policyVersionId}/approve": { post: op("ADMIN", "approvePolicyVersion", "Approve or publish a policy version (checker, not the maker, fresh MFA)", { parameters: [pathId("policyVersionId")], write: true, response: "PolicyWriteResult" }) },
      "/admin/policies/{policyVersionId}/validate-parameter": { post: op("ADMIN", "validatePolicyParameter", "Mark one parameter VALIDATED for a country with the counsel evidence reference", { parameters: [pathId("policyVersionId")], write: true, body: "ValidatePolicyParameterRequest", response: "PolicyWriteResult" }) },
      "/admin/recovery-claims": { get: op("ADMIN", "listRecoveryClaims", "Recovery claims queue", { parameters: [{ name: "state", in: "query", required: false, schema: { enum: V.PAY_RECOVERY_STATES } }, { name: "providerId", in: "query", required: false, schema: id }, currencyQ, limitQ, cursorQ], response: listOf("ClaimAdminView") }) },
      "/admin/recovery-claims/{claimId}/review": { post: op("ADMIN", "reviewRecoveryClaim", "Decide a claim in NEEDS_REVIEW", { parameters: [pathId("claimId")], write: true, body: "ReviewRecoveryClaimRequest", response: "ClaimWriteResult" }) },
      "/admin/recovery-claims/{claimId}/attribute": { post: op("ADMIN", "attributeRecoveryClaim", "Set liability on an undecided claim", { parameters: [pathId("claimId")], write: true, body: "AttributeRecoveryClaimRequest", response: "ClaimWriteResult" }) },
      "/admin/recovery-claims/{claimId}/pause": { post: op("ADMIN", "pauseRecoveryClaim", "Pause allocations (provider financial dispute)", { parameters: [pathId("claimId")], write: true, body: "ClaimActionRequest", response: "ClaimWriteResult" }) },
      "/admin/recovery-claims/{claimId}/collections": { post: op("ADMIN", "openCollections", "Move a claim to COLLECTIONS", { parameters: [pathId("claimId")], write: true, body: "ClaimActionRequest", response: "ClaimWriteResult" }) },
      "/admin/recovery-claims/{claimId}/write-off": { post: op("ADMIN", "proposeWriteOff", "Propose a write-off (maker; legal gate; maker-checker)", { parameters: [pathId("claimId")], write: true, body: "ProposeWriteOffRequest", response: "ClaimWriteResult" }) },
      "/admin/recovery-claims/{claimId}/write-off/approve": { post: op("ADMIN", "approveWriteOff", "Approve a proposed write-off (checker)", { parameters: [pathId("claimId")], write: true, body: "ApproveWriteOffRequest", response: "ClaimWriteResult" }) },
      "/admin/holds": { get: op("ADMIN", "listHolds", "Holds queue (including review due)", { parameters: [{ name: "state", in: "query", required: false, schema: { enum: V.PAY_HOLD_STATES } }, { name: "holdClass", in: "query", required: false, schema: { enum: V.PAY_HOLD_CLASSES } }, { name: "providerId", in: "query", required: false, schema: id }, { name: "reviewOverdue", in: "query", required: false, schema: { type: "boolean" } }, currencyQ, limitQ, cursorQ], response: listOf("HoldAdminView") }) },
      "/admin/providers/{providerId}/holds": { post: op("ADMIN", "proposeHold", "Propose a hold (maker): reason, class, scope and a review date chosen by a person", { parameters: [pathId("providerId")], write: true, body: "ProposeHoldRequest", response: "HoldWriteResult", status: 201 }) },
      "/admin/holds/{holdId}/approve": { post: op("ADMIN", "approveHold", "Activate a proposed hold (checker, not the maker, fresh MFA)", { parameters: [pathId("holdId")], write: true, body: "ApproveHoldRequest", response: "HoldWriteResult" }) },
      "/admin/holds/{holdId}/review": { post: op("ADMIN", "reviewHold", "Record a review outcome: keep with a new date, or release", { parameters: [pathId("holdId")], write: true, body: "ReviewHoldRequest", response: "HoldWriteResult" }) },
      "/admin/holds/{holdId}/release": { post: op("ADMIN", "releaseHold", "Partially or fully release a hold (undisputed funds; release authority per class)", { parameters: [pathId("holdId")], write: true, body: "ReleaseHoldRequest", response: "HoldWriteResult" }) },
      "/admin/holds/{holdId}/convert": { post: op("ADMIN", "convertHold", "Apply held funds to an approved, attributed recovery claim", { parameters: [pathId("holdId")], write: true, body: "ConvertHoldRequest", response: "HoldWriteResult" }) },
      "/admin/holds/{holdId}/order": { post: op("ADMIN", "registerHoldOrder", "Register a regulatory or judicial order against a hold (legal reference id only)", { parameters: [pathId("holdId")], write: true, body: "RegisterHoldOrderRequest", response: "HoldWriteResult" }) },
      "/admin/appeals": { get: op("ADMIN", "listAppeals", "Provider appeals", { parameters: [limitQ, cursorQ], response: listOf("AppealAdminView") }) },
      "/admin/appeals/{appealId}/decide": { post: op("ADMIN", "decideAppeal", "Decide an appeal with a reason code (the hold stays unless a release is approved)", { parameters: [pathId("appealId")], write: true, body: "DecideAppealRequest", response: "HoldWriteResult" }) },
      "/admin/reports/exposure": { get: op("ADMIN", "getExposureReport", "Receivables, negative-balance providers, held totals by class, overdue reviews (read from the ledger)", { parameters: [currencyQ], response: "ExposureReport" }) },
      "/admin/reports/aging": { get: op("ADMIN", "getAgingReport", "Recovery aging buckets", { parameters: [currencyQ, { name: "bucketDays", in: "query", required: false, schema: { type: "array", items: { type: "integer", minimum: 1 }, maxItems: 12 }, style: "form", explode: false, description: "Bucket boundaries in days; the contract supplies none." }], response: "AgingReport" }) },
      "/admin/approval-inbox": { get: op("ADMIN", "listApprovalInbox", "Maker-checker inbox for the signed-in approver", { parameters: [limitQ, cursorQ], response: listOf("ApprovalInboxItem") }) },
      "/admin/kill-switches": { get: op("ADMIN", "listKillSwitches", "State of the recovery and hold kill switches (lifting reuses the existing two-step lift)", { response: { type: "object", required: ["items"], properties: { items: { type: "array", items: ref("KillSwitchView") } }, additionalProperties: false } }) },
    },
    components: {
      securitySchemes: {
        productKeyHmac: { type: "apiKey", in: "header", name: "X-Kiorly-Product-Key", description: "Same signing as the Kiorly Pay product API (X-Kiorly-Timestamp, X-Kiorly-Nonce, X-Kiorly-Signature)." },
        providerSession: { type: "http", scheme: "bearer", description: "Signed-in provider user. The organisation comes from the session, never from a parameter: a provider can only read and act on its own organisation." },
        adminSession: { type: "http", scheme: "bearer", description: "Signed-in Kiorly staff user with the GLOBAL_FINANCIAL_GOVERNANCE scope. Checked actions need a second person and, where configured, fresh MFA." },
      },
      schemas,
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const { readFileSync } = await import("node:fs");
  const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
  writeFileSync(join(root, "openapi/kiorly-pay-recovery.v1.openapi.json"), JSON.stringify(buildPayRecoveryOpenApi(version), null, 2) + "\n");
  console.log("generated openapi/kiorly-pay-recovery.v1.openapi.json");
}
