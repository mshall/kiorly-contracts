// Kiorly Pay refund recovery and payout holds (contracts 2.27.0, additive; D-FIN-PAYOUT-REVERSAL-1 and D-FIN-SUSPENDED-PAYOUT-1, unit U10 contract stubs).
// Design: Clinic `_docs/architecture-hardening/KIORLY_PAY_RECOVERY_AND_HOLDS_DESIGN.md` sections 5, 6, 7, 8 and 10.2.
// Pure constants and one pure function: no I/O, no clock, no money, no legal, regulatory or country value.
// The vocabulary below MIRRORS `@kiorly/pay-contract` 2.3.0 (`./recovery`, `./holds`, `./policy`); contracts does not depend on it, so test/pay-recovery-2.27.test.ts pins every list
// and a drift fails closed. Events live in events/ (group `pay-recovery`); DTOs and route stubs in openapi/kiorly-pay-recovery.v1.openapi.json (types: PayRecoveryApi).

export const PAY_RECOVERY_STATES = ["EVALUATING", "INELIGIBLE", "NEEDS_REVIEW", "ELIGIBLE", "LIABILITY_SET", "REFUND_FUNDED", "RECOVERY_OPEN", "RECOVERING", "PAUSED_DISPUTED", "COLLECTIONS", "RECOVERED", "WRITTEN_OFF", "CANCELLED"] as const;
export type PayRecoveryState = (typeof PAY_RECOVERY_STATES)[number];
export const PAY_HOLD_STATES = ["PROPOSED", "ACTIVE", "REVIEW_DUE", "APPEALED", "PARTIALLY_RELEASED", "RELEASED", "CONVERTED", "ORDER_PENDING", "CLOSED"] as const;
export type PayHoldState = (typeof PAY_HOLD_STATES)[number];
export const PAY_HOLD_CLASSES = ["LICENCE_EXPIRY", "ADMIN_SUSPENSION", "SUSPECTED_FRAUD", "CONFIRMED_FRAUD", "FINANCIAL_DISPUTE", "COMPLIANCE_INVESTIGATION", "REGULATORY_OR_JUDICIAL_ORDER", "PERMANENT_TERMINATION"] as const;
export type PayHoldClass = (typeof PAY_HOLD_CLASSES)[number];
export const PAY_HOLD_SCOPE_KINDS = ["PROVIDER_FULL", "PROVIDER_PARTIAL", "TRANSACTION", "DISPUTED_AMOUNT"] as const;
export type PayHoldScopeKind = (typeof PAY_HOLD_SCOPE_KINDS)[number];
export const PAY_POLICY_STATES = ["DRAFT", "PENDING_VALIDATION", "VALIDATED", "APPROVED", "SCHEDULED", "ACTIVE", "SUSPENDED", "EXPIRED", "SUPERSEDED"] as const;
export type PayPolicyState = (typeof PAY_POLICY_STATES)[number];
export const PAY_RECOVERY_CLAIM_KINDS = ["REFUND", "DISPUTE", "CHARGEBACK"] as const;
export type PayRecoveryClaimKind = (typeof PAY_RECOVERY_CLAIM_KINDS)[number];
export const PAY_LIABILITY_ATTRIBUTIONS = ["PLATFORM", "PROVIDER"] as const;
export type PayLiabilityAttribution = (typeof PAY_LIABILITY_ATTRIBUTIONS)[number];
export const PAY_ACTOR_CLASSES = ["SYSTEM", "PSP", "SCHEDULER", "REVIEWER", "CHECKER", "PROVIDER"] as const;
export type PayActorClass = (typeof PAY_ACTOR_CLASSES)[number];

/** Countries with a policy overlay. No fallback between countries: a provider whose country has no overlay is INACTIVE for every gated operation. */
export const PAY_POLICY_COUNTRIES = ["EG", "SA", "AE"] as const;
export type PayPolicyCountry = (typeof PAY_POLICY_COUNTRIES)[number];

/** Parameter KEYS only. Every value is empty and UNVALIDATED until counsel validates it per country (D-FIN-LEGAL-VALIDATION-1); this repo never carries one. */
export const PAY_PARAMETER_KEYS = [
  "recovery.eligibilityWindow", "recovery.liabilityRule", "recovery.commissionOnRefund", "recovery.pspFeeBearer",
  "recovery.offsetCapPerRun", "recovery.offsetCapPerPeriod", "recovery.instalmentSchedule", "recovery.priorityOrder",
  "recovery.collectionsStartAfter", "recovery.writeOffRule", "recovery.terminationTreatment", "recovery.providerDisputeWindow",
  "reserve.rolling.percent", "reserve.rolling.releaseAfter", "reserve.risk.classes",
  "hold.reviewIntervalMax", "hold.autoPlaceClasses", "hold.partialReleaseRule", "hold.notificationByClass", "hold.appealWindow", "hold.escalationAfter", "hold.orderRequiredFields",
  "approval.thresholds", "offsetAuthorisation.contractClause",
] as const;
export type PayParameterKey = (typeof PAY_PARAMETER_KEYS)[number];

export const PAY_OPERATIONS = [
  "FUND_REFUND_AFTER_PAYOUT", "OFFSET_FUTURE_PAYOUT", "APPLY_RESERVE", "WRITE_OFF", "TERMINATION_TREATMENT",
  "AUTO_PLACE_HOLD", "AUTO_EXPIRE_HOLD", "PARTIAL_RELEASE_HOLD", "CONVERT_HOLD_TO_RECOVERY", "NOTIFY_HOLD_REASON", "HONOUR_ORDER", "AUTOMATIC_BANK_DEBIT",
] as const;
export type PayOperation = (typeof PAY_OPERATIONS)[number];

export const PAY_GATE_STATUSES = ["ACTIVE", "INACTIVE_UNVALIDATED", "NOT_OFFERED"] as const;
export type PayGateStatus = (typeof PAY_GATE_STATUSES)[number];
export const PAY_GATE_REASONS = ["MISSING", "UNVALIDATED", "NO_OVERLAY", "NO_CLOCK", "NOT_ACTIVE", "NOT_YET_EFFECTIVE", "EXPIRED", "SUSPENDED", "SUPERSEDED", "CONFLICT"] as const;
export type PayGateReason = (typeof PAY_GATE_REASONS)[number];

export const PAY_REFUND_OUTCOMES = ["ELIGIBLE", "INELIGIBLE", "NEEDS_REVIEW", "INACTIVE_UNVALIDATED", "NOT_AFTER_PAYOUT", "DUPLICATE_RISK"] as const;
export type PayRefundOutcome = (typeof PAY_REFUND_OUTCOMES)[number];
export const PAY_REFUND_REASON_CODES = ["CURRENCY_MISMATCH", "AMOUNT_NOT_POSITIVE", "EXCEEDS_REFUNDABLE", "NOT_PAID_OUT", "PAYOUT_IN_FLIGHT", "GATE_INACTIVE", "OUTSIDE_WINDOW", "PAYOUT_DATE_INVALID", "OPEN_DISPUTE", "LIABILITY_UNDECIDED", "RECOVERY_CAP_EXCEEDED"] as const;
export type PayRefundReasonCode = (typeof PAY_REFUND_REASON_CODES)[number];

export const PAY_HOLD_PROPOSAL_ERRORS = [
  "REASON_REQUIRED", "REVIEW_DATE_REQUIRED", "REVIEW_DATE_NOT_FUTURE", "REVIEW_DATE_BEYOND_MAX", "PLACER_NOT_ALLOWED", "SCOPE_NOT_ALLOWED_FOR_CLASS",
  "SCOPE_INVALID", "AUTO_NOT_ALLOWED_FOR_CLASS", "AUTO_GATE_INACTIVE", "AUTO_CLASS_NOT_VALIDATED", "SYSTEM_PLACER_REQUIRED_FOR_AUTO", "MAKER_REQUIRED",
] as const;
export type PayHoldProposalError = (typeof PAY_HOLD_PROPOSAL_ERRORS)[number];
export const PAY_HOLD_ACTIONS = ["RELEASE_PARTIAL", "RELEASE_FULL", "CONVERT_TO_RECOVERY", "LEGAL_DISPOSITION"] as const;
export type PayHoldAction = (typeof PAY_HOLD_ACTIONS)[number];
export const PAY_HOLD_ACTION_REASONS = [
  "STATE_NOT_ALLOWED", "AMOUNT_INVALID", "CURRENCY_MISMATCH", "EXCEEDS_REMAINDER", "FULL_RELEASE_MUST_EQUAL_REMAINDER", "PARTIAL_NOT_ALLOWED_FOR_CLASS", "PARTIAL_RULE_NOT_ALLOWED",
  "EXCEEDS_RELEASABLE", "DISPUTED_AMOUNT_RETAINED", "GATE_INACTIVE", "APPROVAL_INSUFFICIENT", "CLAIM_REQUIRED", "EXCEEDS_CLAIM_OUTSTANDING", "LEGAL_BASIS_REQUIRED",
  "ORDER_FIELDS_MISSING", "BENEFICIARY_REQUIRED", "FORFEITURE_REFUSED", "ORDER_PENDING_REQUIRED", "RELEASE_AUTHORITY_INSUFFICIENT",
] as const;
export type PayHoldActionReason = (typeof PAY_HOLD_ACTION_REASONS)[number];
/** The whole vocabulary of where held money can go. There is no Kiorly revenue account and no forfeit account. */
export const PAY_HOLD_EFFECT_DESTINATIONS = ["PAYABLE", "PROVIDER_RECEIVABLE", "LEGAL_DISPOSITION"] as const;
export type PayHoldEffectDestination = (typeof PAY_HOLD_EFFECT_DESTINATIONS)[number];

// ---- provider-safe vocabulary (what a provider may ever be shown) ----
/** Status shown to a provider. The hold class and reason are NOT part of it unless a validated template discloses them (tipping-off is a legal question). */
export const PAY_PROVIDER_HOLD_STATUSES = ["UNDER_REVIEW", "ON_HOLD", "APPEAL_IN_REVIEW", "PARTIALLY_RELEASED", "RELEASED"] as const;
export type PayProviderHoldStatus = (typeof PAY_PROVIDER_HOLD_STATUSES)[number];
export const PAY_PROVIDER_REASON_CODES = ["NEUTRAL_UNDER_REVIEW", "DISCLOSED_BY_TEMPLATE"] as const;
export type PayProviderReasonCode = (typeof PAY_PROVIDER_REASON_CODES)[number];
export const PAY_DEDUCTION_KINDS = ["COMMISSION", "RECOVERY_OFFSET", "RESERVE_FUNDING", "HOLD"] as const;
export type PayDeductionKind = (typeof PAY_DEDUCTION_KINDS)[number];
/** Statement line kinds (design 8.4); every line links one ledger transaction id. */
export const PAY_STATEMENT_LINE_KINDS = ["RELEASED", "PAID_OUT", "COMMISSION_NETTED", "RECOVERY_OFFSET", "RESERVE_FUNDED", "RESERVE_RELEASED", "HOLD_PLACED", "HOLD_RELEASED", "RECEIVABLE_OPENED", "RECEIVABLE_REDUCED", "PSP_FEE"] as const;
export type PayStatementLineKind = (typeof PAY_STATEMENT_LINE_KINDS)[number];
export const PAY_APPEAL_DECISIONS = ["HOLD_KEPT", "HOLD_RELEASED", "HOLD_PARTIALLY_RELEASED"] as const;
export type PayAppealDecision = (typeof PAY_APPEAL_DECISIONS)[number];
/** Recovery reconciliation exception kinds (invariants I4 to I9 of the design, section 4.7). */
export const PAY_RECONCILIATION_EXCEPTION_KINDS = ["RECEIVABLE_VS_CLAIMS", "HOLD_ACCOUNT_VS_HOLDS", "RECOVERED_PLUS_OUTSTANDING_EXCEEDS_PAID", "PAYOUT_COMPONENTS_MISMATCH", "STATEMENT_VS_LEDGER", "CURRENCY_OR_PROVIDER_CROSSING"] as const;
export type PayReconciliationExceptionKind = (typeof PAY_RECONCILIATION_EXCEPTION_KINDS)[number];

// ---- flags (kill switches, class Module, default ON, not launch-locked; the legal parameter gate is the money lock, not a flag) ----
export const PAY_RECOVERY_FLAG_KEYS = ["pay.recovery_v1", "pay.recovery_funding", "pay.recovery_offsets"] as const;
export const PAY_HOLDS_FLAG_KEYS = ["pay.holds_v1", "pay.holds_autoplace", "pay.holds_release"] as const;
export const PAY_RECOVERY_HOLDS_FLAG_KEYS = [...PAY_RECOVERY_FLAG_KEYS, ...PAY_HOLDS_FLAG_KEYS, "pay.provider_balance_views_v1"] as const;
export type PayRecoveryHoldsFlagKey = (typeof PAY_RECOVERY_HOLDS_FLAG_KEYS)[number];

/** `PayKillSwitch` targets of the design (section 10.2) and the flag that mirrors each in the catalogue. */
export const PAY_KILL_SWITCH_TARGETS = {
  "recovery.funding": "pay.recovery_funding",
  "recovery.offsets": "pay.recovery_offsets",
  "holds.autoplace": "pay.holds_autoplace",
  "holds.release": "pay.holds_release",
} as const;

const SWITCH_BY_OPERATION: Readonly<Record<PayOperation, PayRecoveryHoldsFlagKey | null>> = Object.freeze({
  FUND_REFUND_AFTER_PAYOUT: "pay.recovery_funding",
  APPLY_RESERVE: "pay.recovery_funding",
  WRITE_OFF: "pay.recovery_funding",
  TERMINATION_TREATMENT: "pay.recovery_funding",
  OFFSET_FUTURE_PAYOUT: "pay.recovery_offsets",
  AUTO_PLACE_HOLD: "pay.holds_autoplace",
  AUTO_EXPIRE_HOLD: "pay.holds_autoplace",
  PARTIAL_RELEASE_HOLD: "pay.holds_release",
  CONVERT_HOLD_TO_RECOVERY: "pay.holds_release",
  HONOUR_ORDER: "pay.holds_release",
  NOTIFY_HOLD_REASON: "pay.holds_v1",
  AUTOMATIC_BANK_DEBIT: null,
});

/**
 * The kill switch that must be ON (besides the legal gate being ACTIVE) for an operation to run; `null` for an operation that is not offered at all.
 * A switch only ever restricts: ON never activates an operation the legal gate holds INACTIVE_UNVALIDATED. Advisory routing for the Pay runtime and the Control Center.
 */
export function payKillSwitchFor(operation: PayOperation): PayRecoveryHoldsFlagKey | null {
  return SWITCH_BY_OPERATION[operation] ?? null;
}

export const PAY_RECOVERY_EVENT_TYPES = [
  "pay.recovery.refund_after_payout_requested.v1",
  "pay.recovery.refund_after_payout_approved.v1",
  "pay.recovery.refund_after_payout_executed.v1",
  "pay.recovery.planned.v1",
  "pay.recovery.executed.v1",
  "pay.recovery.failed.v1",
  "pay.recovery.closed.v1",
  "pay.balance.negative_opened.v1",
  "pay.balance.negative_closed.v1",
  "pay.reserve.created.v1",
  "pay.reserve.released.v1",
  "pay.hold.requested.v1",
  "pay.hold.activated.v1",
  "pay.hold.review_due.v1",
  "pay.hold.extended.v1",
  "pay.hold.partially_released.v1",
  "pay.hold.released.v1",
  "pay.hold.legally_restricted.v1",
  "pay.hold.resolved.v1",
  "pay.appeal.submitted.v1",
  "pay.appeal.decided.v1",
  "pay.policy.version_state_changed.v1",
  "pay.reconciliation.exception_raised.v1",
  "pay.gate.inactive_blocked.v1",
] as const;
export type PayRecoveryEventType = (typeof PAY_RECOVERY_EVENT_TYPES)[number];

/** Who may place a hold (mirrors `HOLD_PLACERS` of pay-contract 2.3.0). SYSTEM is an automated rule. */
export const PAY_HOLD_PLACERS = ["OPS", "RISK", "COMPLIANCE", "LEGAL", "CHECKER", "SYSTEM"] as const;
export type PayHoldPlacer = (typeof PAY_HOLD_PLACERS)[number];
/** How an allocation against a provider receivable was funded (design 4.3 and 4.4). */
export const PAY_RECOVERY_ALLOCATION_KINDS = ["FROM_AVAILABLE_BALANCE", "OFFSET_FUTURE_PAYOUT", "FROM_RESERVE", "MANUAL_COLLECTION", "FROM_HOLD"] as const;
export type PayRecoveryAllocationKind = (typeof PAY_RECOVERY_ALLOCATION_KINDS)[number];
/** Why a recovery step did not post. Closed codes only; the failing detail stays in the Pay decision record. */
export const PAY_RECOVERY_FAILURE_CODES = ["GATE_INACTIVE", "KILL_SWITCH_OFF", "PAYABLE_INSUFFICIENT", "CAP_REACHED", "PAYOUT_IN_FLIGHT", "CONCURRENT_MODIFICATION", "LEDGER_REJECTED", "PSP_REFUND_FAILED"] as const;
export type PayRecoveryFailureCode = (typeof PAY_RECOVERY_FAILURE_CODES)[number];
