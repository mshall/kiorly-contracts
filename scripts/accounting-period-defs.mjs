// D-FIN-PERIOD-CLOSE-1 U6 (contracts 2.24.0, additive): shared Accounting Period Engine events. Design: Clinic `_docs/architecture-hardening/ACCOUNTING_PERIOD_ENGINE_DESIGN.md` sections 3 to 5, 10.1.
// All eight events are NO_PATIENT_REFERENCE and carry opaque ids, closed codes, times, fingerprints and per-currency integer minor-unit totals only.
// No patient reference, no entry detail, no narrative or reason text, no actor name, no country or statutory value. Each product's period adapter emits them through the same envelope.
// Scope on every event: tenantId + ledgerId (the legal-entity ledger), optional branchId and orgId. Nothing here posts, closes, locks or refuses anything.
const ID = { type: "string", minLength: 1, maxLength: 128 };
const TS = { type: "string", format: "date-time" };
const CODE = { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,63}$" };
const FINGERPRINT = { type: "string", pattern: "^[a-f0-9]{64}$", description: "SHA-256 hex of the closed figures (daily-close fingerprint function generalised)." };
const COUNT = { type: "integer", minimum: 0 };
export const ACCOUNTING_PERIOD_STATES = ["OPEN", "SOFT_CLOSED", "UNDER_REVIEW", "HARD_CLOSED", "REOPEN_REQUESTED", "REOPENED", "RECLOSED"];
export const ACCOUNTING_PERIOD_KINDS = ["DAILY_OPERATIONAL", "MONTH", "QUARTER", "FISCAL_YEAR", "CUSTOM"];
export const ACCOUNTING_GUARD_REFUSAL_CODES = ["POSTING_PERIOD_CLOSED", "PERIOD_UNDER_REVIEW", "PERIOD_NOT_DEFINED", "OUTSIDE_REOPEN_SCOPE"];
export const ACCOUNTING_TRANSITION_EVENTS = ["SOFT_CLOSE", "REVERT_SOFT_CLOSE", "SUBMIT_FOR_REVIEW", "REQUEST_CHANGES", "APPROVE_CLOSE", "REQUEST_REOPEN", "REJECT_REOPEN", "WITHDRAW_REOPEN", "EXPIRE_REQUEST", "APPROVE_REOPEN", "EXPIRE_WINDOW"];
const SOURCE_PRODUCTS = ["clinic", "pharmacy", "lab", "radiology", "dental", "nurse", "physio", "pay", "marketplace"];
const AGG = {
  aggregateType: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
  aggregateId: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
};
const TOTALS = {
  type: "array", maxItems: 12,
  description: "Per-currency net totals in integer minor units. Currencies are never mixed or converted.",
  items: { type: "object", properties: { currency: { type: "string", pattern: "^[A-Z]{3}$" }, netMinor: { type: "integer" } }, required: ["currency", "netMinor"], additionalProperties: false },
};
const COMMON = {
  eventVersion: { type: "integer", minimum: 1, description: "Schema version of this event's data. Starts at 1; a breaking change is a new event type or a major." },
  tenantId: { ...ID, description: "Provider organisation (tenant) that owns the ledger. Periods never cross tenants." },
  orgId: { ...ID, description: "Provider organisation for consolidation reads, where it differs from the tenant key." },
  ledgerId: { ...ID, description: "Legal-entity ledger that owns the period. One legal-entity owner per ledger." },
  branchId: { ...ID, description: "Branch scope; absent for an entity-level period." },
  sourceProduct: { enum: SOURCE_PRODUCTS, description: "Product adapter that emitted the event." },
  periodKind: { enum: ACCOUNTING_PERIOD_KINDS },
  correlationId: { ...ID, description: "Carries one business transaction across services and traces." },
  actorRole: { enum: ["OWNER", "FINANCE_MANAGER", "ACCOUNTANT", "BRANCH_MANAGER", "SYSTEM", "SUPPORT", "ADMIN"], description: "Closed actor role class; never a name." },
  actorRef: { ...ID, description: "Opaque id of the acting user or system job; never a name." },
};
const PERIOD = { periodId: { ...ID, description: "Opaque period id." } };
const X = { tenantId: "ten_01JF3Z0001", ledgerId: "led_01JF3ZP001", branchId: "brn_01JF3ZP002", sourceProduct: "clinic", periodKind: "MONTH", correlationId: "cor_01JF3ZP003", eventVersion: 1, actorRole: "ACCOUNTANT", actorRef: "usr_01JF3ZP004", periodId: "per_01JF3ZP005" };
const FP = "0a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f9";
/** [type, description, extra properties, extra required, example, withPeriod?] */
const defs = [
  ["accounting.period.state_changed.v1", "A period moved between states of the seven-state machine. `fromState` is absent when the period is opened. Every transition carries the optimistic `version`. The closed figures' fingerprint is present once the period is closed.", {
    fromState: { enum: ACCOUNTING_PERIOD_STATES }, toState: { enum: ACCOUNTING_PERIOD_STATES },
    transitionEvent: { enum: ACCOUNTING_TRANSITION_EVENTS }, version: { type: "integer", minimum: 1 }, reopenCount: COUNT,
    fingerprint: FINGERPRINT, reasonCode: CODE, changedAt: TS,
  }, ["toState", "transitionEvent", "version", "reopenCount", "changedAt"], { fromState: "OPEN", toState: "SOFT_CLOSED", transitionEvent: "SOFT_CLOSE", version: 2, reopenCount: 0, changedAt: "2027-04-01T06:00:00.000Z" }],
  ["accounting.period.close_requested.v1", "A preparer submitted a period for review (SUBMIT_FOR_REVIEW) with a stored, fingerprinted readiness run. Counts only; the blockers stay in the owning product.", {
    closeRunId: ID, readinessFingerprint: FINGERPRINT, canFinalise: { type: "boolean" }, blockerCount: COUNT, exceptionCount: COUNT, requestedAt: TS,
  }, ["closeRunId", "readinessFingerprint", "canFinalise", "blockerCount", "exceptionCount", "requestedAt"], { closeRunId: "run_01JF3ZP006", readinessFingerprint: FP, canFinalise: true, blockerCount: 0, exceptionCount: 0, requestedAt: "2027-04-02T08:00:00.000Z" }],
  ["accounting.period.close_approved.v1", "An approver other than the preparer approved the close (maker-checker). Carries the closed figures' fingerprint and per-currency totals. `reopenCount` above zero means the result is RECLOSED.", {
    closeRunId: ID, resultingState: { enum: ["HARD_CLOSED", "RECLOSED"] }, fingerprint: FINGERPRINT, totalsByCurrency: TOTALS, exceptionCount: COUNT, reopenCount: COUNT, approvedAt: TS,
  }, ["closeRunId", "resultingState", "fingerprint", "totalsByCurrency", "exceptionCount", "reopenCount", "approvedAt"], { closeRunId: "run_01JF3ZP006", resultingState: "HARD_CLOSED", fingerprint: FP, totalsByCurrency: [{ currency: "EGP", netMinor: 1250000 }], exceptionCount: 0, reopenCount: 0, approvedAt: "2027-04-03T09:00:00.000Z", actorRole: "FINANCE_MANAGER" }],
  ["accounting.period.reopen_requested.v1", "A reopen of a locked period was requested. A structured reason code only: the free-text reason stays in the owning product. The scope is a closed kind, never a list of entries.", {
    reopenRequestId: ID, reasonCode: CODE, scopeKind: { enum: ["ENTRY_REFS", "ADJUSTMENT_TYPES", "ACCOUNTS", "WHOLE_PERIOD"] }, windowStart: TS, windowEnd: TS, requestedAt: TS,
  }, ["reopenRequestId", "reasonCode", "scopeKind", "windowStart", "windowEnd", "requestedAt"], { reopenRequestId: "rop_01JF3ZP007", reasonCode: "LATE_SUPPLIER_INVOICE", scopeKind: "ADJUSTMENT_TYPES", windowStart: "2027-04-10T08:00:00.000Z", windowEnd: "2027-04-11T08:00:00.000Z", requestedAt: "2027-04-09T10:00:00.000Z" }],
  ["accounting.period.reopen_approved.v1", "A reopen was approved by someone other than the requester, with fresh step-up verified. Postings are allowed only inside the stored scope and window.", {
    reopenRequestId: ID, approvalCount: { type: "integer", minimum: 1 }, stepUpVerified: { const: true }, windowStart: TS, windowEnd: TS, approvedAt: TS,
  }, ["reopenRequestId", "approvalCount", "stepUpVerified", "windowStart", "windowEnd", "approvedAt"], { reopenRequestId: "rop_01JF3ZP007", approvalCount: 1, stepUpVerified: true, windowStart: "2027-04-10T08:00:00.000Z", windowEnd: "2027-04-11T08:00:00.000Z", approvedAt: "2027-04-09T12:00:00.000Z", actorRole: "OWNER" }],
  ["accounting.adjustment.posted.v1", "A compensating, reversal or adjustment entry was posted in an OPEN period that references an entry of a locked period. Ids, kind and one signed per-currency amount; the original entry's detail never travels.", {
    adjustmentId: ID, adjustmentKind: { enum: ["CORRECTION", "REVERSAL", "REFUND", "FEE_CHANGE", "WRITE_OFF", "OTHER"] }, originalPeriodId: ID, postedPeriodId: ID,
    currency: { type: "string", pattern: "^[A-Z]{3}$" }, signedMinor: { type: "integer", description: "Signed integer minor units in `currency`; never converted." }, postedAt: TS,
  }, ["adjustmentId", "adjustmentKind", "originalPeriodId", "postedPeriodId", "currency", "signedMinor", "postedAt"], { adjustmentId: "adj_01JF3ZP008", adjustmentKind: "CORRECTION", originalPeriodId: "per_01JF3ZP005", postedPeriodId: "per_01JF3ZP009", currency: "EGP", signedMinor: -15000, postedAt: "2027-05-02T09:00:00.000Z" }],
  ["accounting.period.readiness_evaluated.v1", "A readiness run finished for a period. One summary line per check (id, severity, materiality, count); the discrepant rows stay in the owning product.", {
    closeRunId: ID, inputFingerprint: FINGERPRINT, canFinalise: { type: "boolean" },
    checks: { type: "array", maxItems: 64, items: { type: "object", properties: { checkId: CODE, severity: { enum: ["BLOCKER", "WARN", "INFO"] }, material: { type: "boolean" }, count: COUNT }, required: ["checkId", "severity", "material", "count"], additionalProperties: false } },
    totalsByCurrency: TOTALS, evaluatedAt: TS,
  }, ["closeRunId", "inputFingerprint", "canFinalise", "checks", "totalsByCurrency", "evaluatedAt"], { closeRunId: "run_01JF3ZP006", inputFingerprint: FP, canFinalise: false, checks: [{ checkId: "UNRECONCILED_PAYMENTS", severity: "BLOCKER", material: true, count: 2 }], totalsByCurrency: [{ currency: "EGP", netMinor: 1250000 }], evaluatedAt: "2027-04-02T07:55:00.000Z" }],
  ["accounting.guard.decision_audited.v1", "Closed-period guard decisions aggregated over a window (counters only, never a row id, entry, actor or amount). SHADOW counts would-refuse decisions that changed nothing; ENFORCE counts real refusals. This is how a missed write site is found before anything is blocked.", {
    mode: { enum: ["SHADOW", "ENFORCE"] }, decision: { enum: ["WOULD_REFUSE", "REFUSED"] }, refusalCode: { enum: ACCOUNTING_GUARD_REFUSAL_CODES },
    writeSite: { type: "string", pattern: "^[a-z0-9][a-z0-9_.:-]{0,95}$", description: "Reviewed write-site id from the write-site inventory (for example `revenue.amend`); never a table row." },
    count: { type: "integer", minimum: 1 }, windowStart: TS, windowEnd: TS,
  }, ["mode", "decision", "refusalCode", "writeSite", "count", "windowStart", "windowEnd"], { mode: "SHADOW", decision: "WOULD_REFUSE", refusalCode: "POSTING_PERIOD_CLOSED", writeSite: "revenue.amend", count: 3, windowStart: "2027-04-03T00:00:00.000Z", windowEnd: "2027-04-03T01:00:00.000Z", actorRole: "SYSTEM" }, false],
];
export const ACCOUNTING_PERIOD_EVENTS = defs.map(([type, description, props, required, example, withPeriod = true]) => {
  const { actorRole, ...rest } = example;
  const baseRequired = ["eventVersion", "tenantId", "ledgerId", "periodKind", "correlationId", ...(withPeriod ? ["periodId"] : [])];
  return {
    type, producer: "kiorly-platform", aggregateType: "AccountingPeriod", status: "v2-draft", group: "accounting-period", scope: "CROSS_PRODUCT", privacy: "NO_PATIENT_REFERENCE",
    description: `${description} (2.24.0, additive; D-FIN-PERIOD-CLOSE-1 U6). Opaque ids, closed codes, times, fingerprints and per-currency integer minor-unit totals only: no patient reference, no entry detail, no free text, no names, no statutory or country value. Idempotent on eventId.`,
    data: {
      properties: { ...COMMON, ...(withPeriod ? PERIOD : {}), ...props, ...AGG },
      required: [...new Set([...baseRequired, ...required])],
      additionalProperties: false,
    },
    example: { aggregateId: X.periodId, data: { ...X, ...(actorRole ? { actorRole } : {}), ...(withPeriod ? {} : { periodId: undefined, actorRole: "SYSTEM", actorRef: undefined }), ...rest, aggregateType: "AccountingPeriod", aggregateId: X.periodId } },
  };
});
