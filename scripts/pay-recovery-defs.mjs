// Kiorly Pay refund recovery and payout holds events (contracts 2.27.0, additive; D-FIN-PAYOUT-REVERSAL-1, D-FIN-SUSPENDED-PAYOUT-1; unit U10).
// Design: Clinic `_docs/architecture-hardening/KIORLY_PAY_RECOVERY_AND_HOLDS_DESIGN.md` sections 4.6, 5, 8.2.
// All events are NO_PATIENT_REFERENCE and CROSS_PRODUCT and carry opaque ids, closed codes, times, policy version ids and integer minor units in ONE currency only.
// No patient reference, card or bank data, name, free text, narrative, parameter value, legal value or order text. A parameter value never travels: only keys and states.
// Producer: the Kiorly Pay runtime (`kiorly-platform`). The events are facts about decisions already taken; nothing here posts, holds, recovers or releases anything.
const ID = { type: "string", minLength: 1, maxLength: 128 };
const TS = { type: "string", format: "date-time" };
const CODE = { type: "string", pattern: "^[A-Z][A-Z0-9_]{2,63}$" };
const COUNT = { type: "integer", minimum: 0 };
const CURRENCY = { type: "string", pattern: "^[A-Z]{3}$", description: "ISO 4217. One currency per event; amounts are never converted or mixed." };
const MINOR = (d) => ({ type: "integer", minimum: 0, description: `${d} Integer minor units of \`currency\`.` });
const POS_MINOR = (d) => ({ type: "integer", minimum: 1, description: `${d} Integer minor units of \`currency\`, greater than zero.` });
const IDEM = { type: "string", minLength: 8, maxLength: 160, pattern: "^[A-Za-z0-9._:-]+$", description: "Idempotency key of the posting or transition (design 4.6: `recovery:<claimId>:<step>:<n>`, `hold:<holdId>:<event>:<n>`, `offset:<payoutId>:<claimId>`, `reserve:<ruleId>:<paymentId>`). A replay carries the same key." };
const POLICY_IDS = { type: "array", maxItems: 16, uniqueItems: true, items: ID, description: "Policy version ids whose values this decision used, so the decision is reproducible after any later policy change." };
const AGG = {
  aggregateType: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
  aggregateId: { type: "string", description: "Injected by the Kiorly outbox; mirrors the envelope field." },
};

import { PAY_RECOVERY_VOCAB as V } from "./pay-recovery-vocab.mjs";

const COMMON = {
  eventVersion: { type: "integer", minimum: 1, description: "Schema version of this event's data. Starts at 1; a breaking change is a new event type or a major." },
  tenantId: { ...ID, description: "Tenant that owns the provider organisation (the Pay operator tenant for platform-level events)." },
  providerId: { ...ID, description: "Provider organisation id (the same reference `PAYABLE:<p>` uses). Providers never cross." },
  country: { type: "string", pattern: "^[A-Z]{2}$", description: "ISO 3166 country of the provider; selects the policy overlay. A country without an overlay is INACTIVE for gated operations (no fallback)." },
  correlationId: { ...ID, description: "Carries one business transaction across services and traces." },
  idempotencyKey: IDEM,
  actorClass: { enum: V.PAY_ACTOR_CLASSES, description: "Closed actor class; never a name." },
  actorRef: { ...ID, description: "Opaque id of the acting user or job; never a name." },
};
const RECOVERY = {
  claimId: { ...ID, description: "Recovery claim (one child under the payment's recovery root)." },
  recoveryRootId: { ...ID, description: "One recovery root per original payment: refund, dispute and chargeback never double recover." },
  sourceKind: { enum: V.PAY_RECOVERY_CLAIM_KINDS },
  paymentId: { ...ID, description: "Opaque id of the original payment (no card or customer data)." },
  policyVersionIds: POLICY_IDS,
};
const HOLD = {
  holdId: ID,
  holdClass: { enum: V.PAY_HOLD_CLASSES },
  scopeKind: { enum: V.PAY_HOLD_SCOPE_KINDS },
};
const LEDGER_TX = { ledgerTxId: { ...ID, description: "Ledger transaction that carries the postings of this step (links every statement line)." } };

const X = {
  tenantId: "ten_01JF3ZR001", providerId: "org_01JF3ZR002", country: "EG", correlationId: "cor_01JF3ZR003", eventVersion: 1, actorClass: "CHECKER", actorRef: "usr_01JF3ZR004",
};
const R = { claimId: "clm_01JF3ZR005", recoveryRootId: "rrt_01JF3ZR006", sourceKind: "REFUND", paymentId: "pay_01JF3ZR007", policyVersionIds: ["plv_01JF3ZR008"] };
const H = { holdId: "hld_01JF3ZR009", holdClass: "ADMIN_SUSPENSION", scopeKind: "PROVIDER_FULL" };
const TX = { ledgerTxId: "ltx_01JF3ZR010" };
const REVIEW = "2027-04-01T09:00:00.000Z";
const idem = (kind, n = 0) => `${kind}:01JF3ZR005:step:${n}`;
const HOLD_NOTE = "Not for a provider: the hold class is internal; a provider only ever sees the provider-safe view (ProviderHoldView), neutral unless a validated template discloses it.";

/** [type, aggregateType, description, props, required, example data (merged over the base), options] */
const defs = [
  // ---- refund after payout ----
  ["pay.recovery.refund_after_payout_requested.v1", "PayRecoveryClaim", "A refund after the provider was already paid was requested and a claim opened (EVALUATING). Reports the gate status so a product knows whether the operation is active for the provider's country.", {
    ...RECOVERY, refundId: { ...ID, description: "Pay refund id this claim covers." }, requestedMinor: POS_MINOR("Refund amount requested."), currency: CURRENCY, gateStatus: { enum: V.PAY_GATE_STATUSES },
  }, ["claimId", "recoveryRootId", "sourceKind", "paymentId", "policyVersionIds", "refundId", "requestedMinor", "currency", "gateStatus"], { ...R, refundId: "rfd_01JF3ZR011", requestedMinor: 25000, currency: "EGP", gateStatus: "INACTIVE_UNVALIDATED", idempotencyKey: idem("recovery"), actorClass: "SYSTEM" }],
  ["pay.recovery.refund_after_payout_approved.v1", "PayRecoveryClaim", "A refund after payout was approved (ELIGIBLE and liability attributed) by a decision that passed the legal parameter gate, with maker-checker where required. Carries the attributed split, never a parameter value.", {
    ...RECOVERY, refundId: ID, approvedMinor: POS_MINOR("Customer refund approved."), providerAttributedMinor: MINOR("Portion debited to the provider receivable."), platformAttributedMinor: MINOR("Portion carried by the platform."),
    currency: CURRENCY, approvalId: { ...ID, description: "Opaque approval record (maker-checker)." }, approverCount: { type: "integer", minimum: 1 },
  }, ["claimId", "recoveryRootId", "sourceKind", "paymentId", "policyVersionIds", "refundId", "approvedMinor", "providerAttributedMinor", "platformAttributedMinor", "currency", "approvalId", "approverCount"], { ...R, refundId: "rfd_01JF3ZR011", approvedMinor: 25000, providerAttributedMinor: 25000, platformAttributedMinor: 0, currency: "EGP", approvalId: "apr_01JF3ZR012", approverCount: 1, idempotencyKey: idem("recovery", 1) }],
  ["pay.recovery.refund_after_payout_executed.v1", "PayRecoveryClaim", "The refund was funded through the Pay refund path and the compensating entries posted (design 4.2 step 2). A failed PSP refund is a `pay.recovery.failed.v1`, never this event.", {
    ...RECOVERY, ...LEDGER_TX, refundId: ID, fundedMinor: POS_MINOR("Customer refund funded."), providerAttributedMinor: MINOR("Debited to the provider receivable."), platformAttributedMinor: MINOR("Carried by the platform."), currency: CURRENCY,
  }, ["claimId", "recoveryRootId", "sourceKind", "paymentId", "policyVersionIds", "ledgerTxId", "refundId", "fundedMinor", "providerAttributedMinor", "platformAttributedMinor", "currency"], { ...R, ...TX, refundId: "rfd_01JF3ZR011", fundedMinor: 25000, providerAttributedMinor: 25000, platformAttributedMinor: 0, currency: "EGP", idempotencyKey: idem("recovery", 2), actorClass: "PSP" }],
  // ---- recovery plan and execution ----
  ["pay.recovery.planned.v1", "PayRecoveryClaim", "A recovery plan was set for the provider receivable: how it will be allocated and when the first allocation is due. Instalment amounts and caps come from the validated policy and are not in the event.", {
    ...RECOVERY, outstandingMinor: POS_MINOR("Receivable still owed."), currency: CURRENCY, allocationKind: { enum: V.PAY_RECOVERY_ALLOCATION_KINDS }, instalmentCount: { type: "integer", minimum: 1, maximum: 1200 }, firstDueAt: TS,
  }, ["claimId", "recoveryRootId", "sourceKind", "paymentId", "policyVersionIds", "outstandingMinor", "currency", "allocationKind"], { ...R, outstandingMinor: 25000, currency: "EGP", allocationKind: "OFFSET_FUTURE_PAYOUT", instalmentCount: 3, firstDueAt: "2027-02-01T00:00:00.000Z", idempotencyKey: idem("recovery", 3) }],
  ["pay.recovery.executed.v1", "PayRecoveryClaim", "One allocation against the provider receivable posted (from available balance, a payout offset, a reserve, a hold or a manual collection receipt). Never takes the payable below zero; the offset inside a payout runs after commission netting.", {
    ...RECOVERY, ...LEDGER_TX, allocationId: ID, allocationKind: { enum: V.PAY_RECOVERY_ALLOCATION_KINDS }, allocatedMinor: POS_MINOR("Amount allocated in this step."), outstandingAfterMinor: MINOR("Receivable still owed after this step."), currency: CURRENCY, payoutId: { ...ID, description: "Payout the offset ran inside, when the kind is OFFSET_FUTURE_PAYOUT." },
  }, ["claimId", "recoveryRootId", "sourceKind", "paymentId", "policyVersionIds", "ledgerTxId", "allocationId", "allocationKind", "allocatedMinor", "outstandingAfterMinor", "currency"], { ...R, ...TX, allocationId: "alc_01JF3ZR013", allocationKind: "OFFSET_FUTURE_PAYOUT", allocatedMinor: 8000, outstandingAfterMinor: 17000, currency: "EGP", payoutId: "pot_01JF3ZR014", idempotencyKey: "offset:pot_01JF3ZR014:clm_01JF3ZR005", actorClass: "SCHEDULER" }],
  ["pay.recovery.failed.v1", "PayRecoveryClaim", "A recovery step did not post (closed failure code). Nothing moved. A closed gate or an OFF kill switch is a normal, recorded outcome, not a defect.", {
    ...RECOVERY, failureCode: { enum: V.PAY_RECOVERY_FAILURE_CODES }, allocationKind: { enum: V.PAY_RECOVERY_ALLOCATION_KINDS }, attemptedMinor: POS_MINOR("Amount the step tried to allocate."), currency: CURRENCY, retryable: { type: "boolean" },
  }, ["claimId", "recoveryRootId", "sourceKind", "paymentId", "policyVersionIds", "failureCode", "retryable"], { ...R, failureCode: "GATE_INACTIVE", allocationKind: "OFFSET_FUTURE_PAYOUT", attemptedMinor: 8000, currency: "EGP", retryable: true, idempotencyKey: idem("recovery", 4), actorClass: "SCHEDULER" }],
  ["pay.recovery.closed.v1", "PayRecoveryClaim", "A claim reached a terminal state (recovered, written off, cancelled or ineligible). A write-off carries maker-checker and the legal gate; the receivable is never silently deleted.", {
    ...RECOVERY, finalState: { enum: ["INELIGIBLE", "RECOVERED", "WRITTEN_OFF", "CANCELLED"] }, recoveredMinor: MINOR("Total recovered over the life of the claim."), writtenOffMinor: MINOR("Total written off."), currency: CURRENCY, approvalId: ID,
  }, ["claimId", "recoveryRootId", "sourceKind", "paymentId", "policyVersionIds", "finalState"], { ...R, finalState: "RECOVERED", recoveredMinor: 25000, writtenOffMinor: 0, currency: "EGP", idempotencyKey: idem("recovery", 5), actorClass: "SYSTEM" }],
  // ---- negative balance and reserves ----
  ["pay.balance.negative_opened.v1", "PayProviderBalance", "A provider now owes the platform (a debit-normal receivable, never a negative payable). Drives the provider's negative bucket and the exposure report.", {
    claimId: ID, recoveryRootId: ID, receivableMinor: POS_MINOR("Receivable now open for this provider and currency."), currency: CURRENCY, policyVersionIds: POLICY_IDS,
  }, ["claimId", "recoveryRootId", "receivableMinor", "currency"], { claimId: R.claimId, recoveryRootId: R.recoveryRootId, receivableMinor: 25000, currency: "EGP", policyVersionIds: R.policyVersionIds, idempotencyKey: idem("recovery", 6), actorClass: "SYSTEM" }],
  ["pay.balance.negative_closed.v1", "PayProviderBalance", "The provider's receivable for a currency returned to zero (recovered or written off).", {
    closedMinor: POS_MINOR("Receivable closed by this event."), currency: CURRENCY, closeKind: { enum: ["RECOVERED", "WRITTEN_OFF"] }, claimId: ID, policyVersionIds: POLICY_IDS,
  }, ["closedMinor", "currency", "closeKind"], { closedMinor: 25000, currency: "EGP", closeKind: "RECOVERED", claimId: R.claimId, policyVersionIds: R.policyVersionIds, idempotencyKey: idem("recovery", 7), actorClass: "SYSTEM" }],
  ["pay.reserve.created.v1", "PayReserve", "Provider money was deliberately retained as a rolling or risk reserve (still owed to the provider). Percent, floor and release schedule come from the validated policy.", {
    reserveRuleId: ID, reserveKind: { enum: ["ROLLING", "RISK"] }, reservedMinor: POS_MINOR("Amount moved into the reserve."), currency: CURRENCY, paymentId: ID, policyVersionIds: POLICY_IDS, ...LEDGER_TX,
  }, ["reserveRuleId", "reserveKind", "reservedMinor", "currency", "policyVersionIds"], { reserveRuleId: "rsv_01JF3ZR015", reserveKind: "ROLLING", reservedMinor: 5000, currency: "EGP", paymentId: R.paymentId, policyVersionIds: R.policyVersionIds, ...TX, idempotencyKey: "reserve:rsv_01JF3ZR015:pay_01JF3ZR007", actorClass: "SYSTEM" }],
  ["pay.reserve.released.v1", "PayReserve", "Reserved money was released back to the provider's payable or applied to a receivable.", {
    reserveRuleId: ID, releasedMinor: POS_MINOR("Amount released from the reserve."), currency: CURRENCY, releaseKind: { enum: ["SCHEDULE", "APPLIED_TO_RECEIVABLE", "MANUAL"] }, policyVersionIds: POLICY_IDS, ...LEDGER_TX,
  }, ["reserveRuleId", "releasedMinor", "currency", "releaseKind", "policyVersionIds"], { reserveRuleId: "rsv_01JF3ZR015", releasedMinor: 5000, currency: "EGP", releaseKind: "SCHEDULE", policyVersionIds: R.policyVersionIds, ...TX, idempotencyKey: "reserve:rsv_01JF3ZR015:release", actorClass: "SCHEDULER" }],
  // ---- holds ----
  ["pay.hold.requested.v1", "PayHold", `A payout hold was proposed (PROPOSED). A human set the review date; there is no default. Placing is protective and reversible and keeps the money owed to the provider. ${HOLD_NOTE}`, {
    ...HOLD, placer: { enum: V.PAY_HOLD_PLACERS }, automated: { type: "boolean" }, reasonCode: CODE, reviewDueAt: TS, requestedMinor: POS_MINOR("Amount for a partial or disputed-amount scope; absent for a full or transaction scope."), currency: CURRENCY, policyVersionIds: POLICY_IDS,
  }, ["holdId", "holdClass", "scopeKind", "placer", "automated", "reasonCode", "reviewDueAt"], { ...H, placer: "OPS", automated: false, reasonCode: "OPS_DECISION", reviewDueAt: REVIEW, idempotencyKey: "hold:hld_01JF3ZR009:requested:0", actorClass: "REVIEWER" }],
  ["pay.hold.activated.v1", "PayHold", `A hold became ACTIVE (checker approved, or an automated rule where policy allows). Amounts moved from the payable into the hold account. ${HOLD_NOTE}`, {
    ...HOLD, ...LEDGER_TX, activation: { enum: ["CHECKER", "AUTOMATED_RULE"] }, heldMinor: POS_MINOR("Amount now held."), currency: CURRENCY, reviewDueAt: TS, policyVersionIds: POLICY_IDS,
  }, ["holdId", "holdClass", "scopeKind", "activation", "heldMinor", "currency", "reviewDueAt"], { ...H, ...TX, activation: "CHECKER", heldMinor: 120000, currency: "EGP", reviewDueAt: REVIEW, idempotencyKey: "hold:hld_01JF3ZR009:activated:0" }],
  ["pay.hold.review_due.v1", "PayHold", `The review date passed. Expiry never auto-releases and never forfeits: it only forces a review and escalation. ${HOLD_NOTE}`, {
    ...HOLD, reviewDueAt: TS, escalated: { type: "boolean" }, remainingMinor: MINOR("Amount still held."), currency: CURRENCY,
  }, ["holdId", "holdClass", "scopeKind", "reviewDueAt", "escalated"], { ...H, reviewDueAt: REVIEW, escalated: true, remainingMinor: 120000, currency: "EGP", idempotencyKey: "hold:hld_01JF3ZR009:review_due:0", actorClass: "SCHEDULER" }],
  ["pay.hold.extended.v1", "PayHold", `A review kept the hold and set a new review date. ${HOLD_NOTE}`, {
    ...HOLD, reviewDueAt: TS, previousReviewDueAt: TS, extensionCount: { type: "integer", minimum: 1 },
  }, ["holdId", "holdClass", "scopeKind", "reviewDueAt", "previousReviewDueAt", "extensionCount"], { ...H, reviewDueAt: "2027-05-01T09:00:00.000Z", previousReviewDueAt: REVIEW, extensionCount: 1, idempotencyKey: "hold:hld_01JF3ZR009:extended:1", actorClass: "REVIEWER" }],
  ["pay.hold.partially_released.v1", "PayHold", `Part of a hold was released back to the provider's payable (undisputed funds, controlled release). ${HOLD_NOTE}`, {
    ...HOLD, ...LEDGER_TX, releasedMinor: POS_MINOR("Amount released in this step."), remainingMinor: POS_MINOR("Amount still held."), currency: CURRENCY, disputeWon: { type: "boolean" }, approvalId: ID,
  }, ["holdId", "holdClass", "scopeKind", "ledgerTxId", "releasedMinor", "remainingMinor", "currency"], { ...H, ...TX, releasedMinor: 70000, remainingMinor: 50000, currency: "EGP", approvalId: "apr_01JF3ZR016", idempotencyKey: "hold:hld_01JF3ZR009:partially_released:1" }],
  ["pay.hold.released.v1", "PayHold", `A hold was fully released to the provider's payable. ${HOLD_NOTE}`, {
    ...HOLD, ...LEDGER_TX, releasedMinor: POS_MINOR("Amount released."), currency: CURRENCY, approvalId: ID,
  }, ["holdId", "holdClass", "scopeKind", "ledgerTxId", "releasedMinor", "currency"], { ...H, ...TX, releasedMinor: 50000, currency: "EGP", approvalId: "apr_01JF3ZR017", idempotencyKey: "hold:hld_01JF3ZR009:released:2" }],
  ["pay.hold.legally_restricted.v1", "PayHold", `A regulatory or judicial order was registered against a hold (ORDER_PENDING). Carries a legal reference id only, never the order text or any legal value. The order is honoured only through the inactive-until-validated legal disposition path. ${HOLD_NOTE}`, {
    ...HOLD, legalReferenceId: { ...ID, description: "Opaque id of the legal reference recorded for this case." }, orderRegistrationId: ID, heldMinor: POS_MINOR("Amount held under the order."), currency: CURRENCY,
  }, ["holdId", "holdClass", "scopeKind", "legalReferenceId", "heldMinor", "currency"], { ...H, holdClass: "REGULATORY_OR_JUDICIAL_ORDER", legalReferenceId: "lgr_01JF3ZR018", orderRegistrationId: "ord_01JF3ZR019", heldMinor: 120000, currency: "EGP", idempotencyKey: "hold:hld_01JF3ZR009:legally_restricted:0", actorClass: "REVIEWER" }],
  ["pay.hold.resolved.v1", "PayHold", `A hold reached a terminal state with a zero remainder. No forfeiture path exists: the resolution is a release, a conversion to an approved recovery claim, a recorded legal disposition, or a close at zero. ${HOLD_NOTE}`, {
    ...HOLD, resolution: { enum: ["RELEASED", "CONVERTED_TO_RECOVERY", "LEGAL_DISPOSITION", "CLOSED_ZERO_REMAINDER"] }, destination: { enum: ["PAYABLE", "PROVIDER_RECEIVABLE", "LEGAL_DISPOSITION"] }, resolvedMinor: MINOR("Total amount moved at resolution."), currency: CURRENCY, claimId: ID,
  }, ["holdId", "holdClass", "scopeKind", "resolution"], { ...H, resolution: "RELEASED", destination: "PAYABLE", resolvedMinor: 50000, currency: "EGP", idempotencyKey: "hold:hld_01JF3ZR009:resolved:3" }],
  // ---- appeals ----
  ["pay.appeal.submitted.v1", "PayAppeal", "A provider appealed a hold. Ids and class only; the provider's text stays in the Pay appeal record, never in the event.", {
    appealId: ID, holdId: ID, submittedBy: { enum: ["PROVIDER"] }, withinAppealWindow: { type: "boolean", description: "Whether the validated appeal window (if any) covered the submission; absent when no window is validated." },
  }, ["appealId", "holdId"], { appealId: "apl_01JF3ZR020", holdId: H.holdId, submittedBy: "PROVIDER", withinAppealWindow: true, idempotencyKey: "appeal:apl_01JF3ZR020:submitted:0", actorClass: "PROVIDER" }],
  ["pay.appeal.decided.v1", "PayAppeal", "An appeal was decided with a written reason held in the Pay record. The hold stays unless a release was approved.", {
    appealId: ID, holdId: ID, decision: { enum: V.PAY_APPEAL_DECISIONS }, decisionReasonCode: CODE, releasedMinor: MINOR("Amount released by the decision."), currency: CURRENCY, approvalId: ID,
  }, ["appealId", "holdId", "decision", "decisionReasonCode"], { appealId: "apl_01JF3ZR020", holdId: H.holdId, decision: "HOLD_KEPT", decisionReasonCode: "REVIEW_CONFIRMED", releasedMinor: 0, currency: "EGP", approvalId: "apr_01JF3ZR021", idempotencyKey: "appeal:apl_01JF3ZR020:decided:0", actorClass: "CHECKER" }],
  // ---- policy, reconciliation, gate ----
  ["pay.policy.version_state_changed.v1", "PayPolicyVersion", "A policy version moved between lifecycle states. Only ACTIVE (within effective dates) is operational; an entered value is not operational by itself. States and ids only: a parameter value never travels.", {
    policyVersionId: ID, fromState: { enum: V.PAY_POLICY_STATES }, toState: { enum: V.PAY_POLICY_STATES }, providerClass: { ...ID, description: "Provider class the overlay targets, when narrower than the country." }, scopeProviderId: ID, effectiveFrom: TS, approvalId: ID, actorClass: { enum: V.PAY_ACTOR_CLASSES },
  }, ["policyVersionId", "toState"], { policyVersionId: R.policyVersionIds[0], fromState: "VALIDATED", toState: "APPROVED", effectiveFrom: "2027-02-01T00:00:00.000Z", approvalId: "apr_01JF3ZR022", idempotencyKey: "policy:plv_01JF3ZR008:approved:0" }, { noProvider: true }],
  ["pay.reconciliation.exception_raised.v1", "PayReconciliation", "A recovery or hold reconciliation check found a difference (design invariants I4 to I9). Counters and a signed difference in one currency; the rows stay in Pay.", {
    exceptionId: ID, exceptionKind: { enum: V.PAY_RECONCILIATION_EXCEPTION_KINDS }, severity: { enum: ["WARN", "BLOCKER"] }, differenceMinor: { type: "integer", description: "Signed difference in integer minor units of `currency`." }, currency: CURRENCY, claimId: ID, holdId: ID, checkedAt: TS,
  }, ["exceptionId", "exceptionKind", "severity", "differenceMinor", "currency", "checkedAt"], { exceptionId: "exc_01JF3ZR023", exceptionKind: "RECEIVABLE_VS_CLAIMS", severity: "BLOCKER", differenceMinor: -500, currency: "EGP", claimId: R.claimId, checkedAt: "2027-03-04T09:00:00.000Z", idempotencyKey: "recon:exc_01JF3ZR023:raised:0", actorClass: "SCHEDULER" }],
  ["pay.gate.inactive_blocked.v1", "PayGate", "A money-moving operation was blocked because its legal parameters are not VALIDATED for the provider's country (INACTIVE_UNVALIDATED). Lists the missing parameter KEYS, never a value. This is a recorded, intended state and not a defect.", {
    operation: { enum: V.PAY_OPERATIONS }, missingKeys: { type: "array", maxItems: 24, uniqueItems: true, items: { enum: V.PAY_PARAMETER_KEYS } }, surface: { enum: ["API", "ADMIN", "SCHEDULER", "PAYOUT_RUN"] }, claimId: ID, holdId: ID, policyVersionIds: POLICY_IDS,
  }, ["operation", "missingKeys", "surface"], { operation: "OFFSET_FUTURE_PAYOUT", missingKeys: ["recovery.offsetCapPerRun", "recovery.offsetCapPerPeriod"], surface: "PAYOUT_RUN", claimId: R.claimId, policyVersionIds: [], idempotencyKey: "gate:clm_01JF3ZR005:blocked:0", actorClass: "SCHEDULER" }],
];

export const PAY_RECOVERY_EVENTS = defs.map(([type, aggregateType, description, props, required, example, opts = {}]) => {
  const idKeyRequired = ["eventVersion", "tenantId", "country", "correlationId", "idempotencyKey", ...(opts.noProvider ? [] : ["providerId"])];
  const base = { ...X, ...(opts.noProvider ? { providerId: undefined } : {}) };
  const aggregateId = example.claimId ?? example.holdId ?? example.appealId ?? example.reserveRuleId ?? example.policyVersionId ?? example.exceptionId ?? X.providerId;
  const baseProps = { ...COMMON };
  if (opts.noProvider) delete baseProps.providerId;
  return {
    type, producer: "kiorly-platform", aggregateType, status: "v2-draft", group: "pay-recovery", scope: "CROSS_PRODUCT", privacy: "NO_PATIENT_REFERENCE",
    description: `${description} (2.27.0, additive; Kiorly Pay recovery and holds U10). Opaque ids, closed codes, policy version ids, times and integer minor units in one currency only: no patient reference, no card or bank data, no names, no free text, no parameter or legal value. Idempotent on eventId and idempotencyKey.`,
    data: {
      properties: { ...baseProps, ...props, ...AGG },
      required: [...new Set([...idKeyRequired, ...required])],
      additionalProperties: false,
    },
    example: { aggregateId, data: JSON.parse(JSON.stringify({ ...base, ...example, aggregateType, aggregateId })) },
  };
});
