// D-FIN-PERIOD-CLOSE-1 U6 (contracts 2.24.0, additive): Accounting Period Engine vocabulary and the guard-mode resolver.
// Pure constants and one pure function: no I/O, no clock, no money, no statutory or country value. The events live in events/ (group accounting-period).
// Design: Clinic `_docs/architecture-hardening/ACCOUNTING_PERIOD_ENGINE_DESIGN.md` (sections 4, 5.3, 9, 10.1).

export const ACCOUNTING_PERIOD_STATES = ["OPEN", "SOFT_CLOSED", "UNDER_REVIEW", "HARD_CLOSED", "REOPEN_REQUESTED", "REOPENED", "RECLOSED"] as const;
export type AccountingPeriodState = (typeof ACCOUNTING_PERIOD_STATES)[number];
/** The "locked" class: no posting, no amend; corrections go to the next open period. */
export const ACCOUNTING_LOCKED_STATES = ["HARD_CLOSED", "RECLOSED"] as const;
export const ACCOUNTING_PERIOD_KINDS = ["DAILY_OPERATIONAL", "MONTH", "QUARTER", "FISCAL_YEAR", "CUSTOM"] as const;
export type AccountingPeriodKind = (typeof ACCOUNTING_PERIOD_KINDS)[number];
export const ACCOUNTING_GUARD_REFUSAL_CODES = ["POSTING_PERIOD_CLOSED", "PERIOD_UNDER_REVIEW", "PERIOD_NOT_DEFINED", "OUTSIDE_REOPEN_SCOPE"] as const;
export type AccountingGuardRefusalCode = (typeof ACCOUNTING_GUARD_REFUSAL_CODES)[number];

export const ACCOUNTING_PERIOD_FLAG_KEYS = [
  "accounting.period_engine_v1",
  "accounting.period_guard_shadow",
  "accounting.period_guard_enforce",
  "accounting.reopen_workflow_v1",
] as const;

export const ACCOUNTING_PERIOD_EVENT_TYPES = [
  "accounting.period.state_changed.v1",
  "accounting.period.close_requested.v1",
  "accounting.period.close_approved.v1",
  "accounting.period.reopen_requested.v1",
  "accounting.period.reopen_approved.v1",
  "accounting.adjustment.posted.v1",
  "accounting.period.readiness_evaluated.v1",
  "accounting.guard.decision_audited.v1",
] as const;

export type AccountingGuardMode = "OFF" | "SHADOW" | "ENFORCE";
export interface AccountingGuardModeInput {
  /** `accounting.period_engine_v1` */
  engine: boolean;
  /** `accounting.period_guard_shadow` */
  shadow: boolean;
  /** `accounting.period_guard_enforce` */
  enforceFlag: boolean;
  /** Tenant policy value; absent means SHADOW. Set to ENFORCE by an operator after a clean shadow run. */
  tenantGuardMode?: "SHADOW" | "ENFORCE";
}

/**
 * Effective closed-period guard mode. Fails toward "writes proceed as before":
 * OFF when the engine is off; ENFORCE only when engine, enforce flag and an explicit tenant ENFORCE all agree;
 * otherwise SHADOW while the shadow flag is on, else OFF.
 */
export function resolveAccountingGuardMode(i: AccountingGuardModeInput): AccountingGuardMode {
  if (!i.engine) return "OFF";
  if (i.enforceFlag && i.tenantGuardMode === "ENFORCE") return "ENFORCE";
  return i.shadow ? "SHADOW" : "OFF";
}
