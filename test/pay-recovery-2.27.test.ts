import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import {
  CONTRACTS_VERSION, FLAG_CATALOGUE, SAFETY_NEVER_FLAGS, validateEvent,
  PAY_RECOVERY_STATES, PAY_HOLD_STATES, PAY_HOLD_CLASSES, PAY_HOLD_SCOPE_KINDS, PAY_POLICY_STATES, PAY_PARAMETER_KEYS, PAY_POLICY_COUNTRIES,
  PAY_OPERATIONS, PAY_ACTOR_CLASSES, PAY_RECOVERY_CLAIM_KINDS, PAY_LIABILITY_ATTRIBUTIONS, PAY_REFUND_OUTCOMES, PAY_REFUND_REASON_CODES,
  PAY_HOLD_PROPOSAL_ERRORS, PAY_HOLD_ACTIONS, PAY_HOLD_ACTION_REASONS, PAY_HOLD_EFFECT_DESTINATIONS, PAY_GATE_STATUSES, PAY_GATE_REASONS,
  PAY_PROVIDER_HOLD_STATUSES, PAY_PROVIDER_REASON_CODES, PAY_DEDUCTION_KINDS, PAY_STATEMENT_LINE_KINDS, PAY_APPEAL_DECISIONS,
  PAY_RECONCILIATION_EXCEPTION_KINDS, PAY_RECOVERY_FLAG_KEYS, PAY_HOLDS_FLAG_KEYS, PAY_RECOVERY_HOLDS_FLAG_KEYS, PAY_RECOVERY_EVENT_TYPES, PAY_KILL_SWITCH_TARGETS,
  PAY_HOLD_PLACERS, PAY_RECOVERY_FAILURE_CODES, PAY_RECOVERY_ALLOCATION_KINDS,
  payKillSwitchFor,
} from "../src/index.js";
// @ts-expect-error plain ESM generator shared with the test
import { buildPayRecoveryOpenApi } from "../scripts/kiorly-pay-recovery-openapi.mjs";
// @ts-expect-error plain ESM event definitions shared with the generators
import { PAY_RECOVERY_EVENTS } from "../scripts/pay-recovery-defs.mjs";
// @ts-expect-error plain ESM builders shared with the generators
import { buildSchema, buildExample } from "../scripts/event-defs.mjs";
// @ts-expect-error plain ESM vocabulary shared with the generators
import { PAY_RECOVERY_VOCAB } from "../scripts/pay-recovery-vocab.mjs";
import * as contracts from "../src/index.js";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const spec = read("openapi/kiorly-pay-recovery.v1.openapi.json");
const index = read("events/index.json");
const classification = read("events/classification.json");
const note = (k: string): string => read("flags/catalogue.json").flags.find((e: any) => e.key === k).note;

describe("version", () => {
  it("is superseded by 2.28.0 package and runtime version (spec keeps its 2.27.0 version below)", () => { expect(CONTRACTS_VERSION).toBe("2.28.0"); expect(read("package.json").version).toBe("2.28.0"); });
});

describe("the generator vocabulary equals the exported constants (no drift between scripts and src)", () => {
  it("every list", () => {
    const names = Object.keys(PAY_RECOVERY_VOCAB);
    expect(names).toHaveLength(28);
    for (const n of names) expect([...(contracts as any)[n]], n).toEqual(PAY_RECOVERY_VOCAB[n]);
  });
});

describe("vocabulary mirrors kiorly-pay-contract 2.3.0 exactly (a drift here fails closed)", () => {
  it("claim and hold machines", () => {
    expect([...PAY_RECOVERY_STATES]).toEqual(["EVALUATING", "INELIGIBLE", "NEEDS_REVIEW", "ELIGIBLE", "LIABILITY_SET", "REFUND_FUNDED", "RECOVERY_OPEN", "RECOVERING", "PAUSED_DISPUTED", "COLLECTIONS", "RECOVERED", "WRITTEN_OFF", "CANCELLED"]);
    expect([...PAY_HOLD_STATES]).toEqual(["PROPOSED", "ACTIVE", "REVIEW_DUE", "APPEALED", "PARTIALLY_RELEASED", "RELEASED", "CONVERTED", "ORDER_PENDING", "CLOSED"]);
    expect([...PAY_HOLD_CLASSES]).toEqual(["LICENCE_EXPIRY", "ADMIN_SUSPENSION", "SUSPECTED_FRAUD", "CONFIRMED_FRAUD", "FINANCIAL_DISPUTE", "COMPLIANCE_INVESTIGATION", "REGULATORY_OR_JUDICIAL_ORDER", "PERMANENT_TERMINATION"]);
    expect([...PAY_HOLD_SCOPE_KINDS]).toEqual(["PROVIDER_FULL", "PROVIDER_PARTIAL", "TRANSACTION", "DISPUTED_AMOUNT"]);
    expect([...PAY_POLICY_STATES]).toEqual(["DRAFT", "PENDING_VALIDATION", "VALIDATED", "APPROVED", "SCHEDULED", "ACTIVE", "SUSPENDED", "EXPIRED", "SUPERSEDED"]);
    expect([...PAY_RECOVERY_CLAIM_KINDS]).toEqual(["REFUND", "DISPUTE", "CHARGEBACK"]);
    expect([...PAY_LIABILITY_ATTRIBUTIONS]).toEqual(["PLATFORM", "PROVIDER"]);
    expect([...PAY_ACTOR_CLASSES]).toEqual(["SYSTEM", "PSP", "SCHEDULER", "REVIEWER", "CHECKER", "PROVIDER"]);
  });
  it("policy parameters: 24 keys, three countries, no value anywhere", () => {
    expect(PAY_PARAMETER_KEYS).toHaveLength(24);
    expect(new Set(PAY_PARAMETER_KEYS).size).toBe(24);
    expect([...PAY_POLICY_COUNTRIES]).toEqual(["EG", "SA", "AE"]);
    for (const k of ["recovery.eligibilityWindow", "recovery.liabilityRule", "hold.notificationByClass", "hold.orderRequiredFields", "offsetAuthorisation.contractClause", "approval.thresholds"]) expect(PAY_PARAMETER_KEYS).toContain(k);
  });
  it("operations: twelve, automatic bank debit is listed only so it can be refused", () => {
    expect(PAY_OPERATIONS).toHaveLength(12);
    expect(PAY_OPERATIONS).toContain("AUTOMATIC_BANK_DEBIT");
  });
  it("gate, refund, hold reason codes", () => {
    expect([...PAY_GATE_STATUSES]).toEqual(["ACTIVE", "INACTIVE_UNVALIDATED", "NOT_OFFERED"]);
    expect([...PAY_GATE_REASONS]).toEqual(["MISSING", "UNVALIDATED", "NO_OVERLAY", "NO_CLOCK", "NOT_ACTIVE", "NOT_YET_EFFECTIVE", "EXPIRED", "SUSPENDED", "SUPERSEDED", "CONFLICT"]);
    expect([...PAY_REFUND_OUTCOMES]).toEqual(["ELIGIBLE", "INELIGIBLE", "NEEDS_REVIEW", "INACTIVE_UNVALIDATED", "NOT_AFTER_PAYOUT", "DUPLICATE_RISK"]);
    expect([...PAY_REFUND_REASON_CODES]).toEqual(["CURRENCY_MISMATCH", "AMOUNT_NOT_POSITIVE", "EXCEEDS_REFUNDABLE", "NOT_PAID_OUT", "PAYOUT_IN_FLIGHT", "GATE_INACTIVE", "OUTSIDE_WINDOW", "PAYOUT_DATE_INVALID", "OPEN_DISPUTE", "LIABILITY_UNDECIDED", "RECOVERY_CAP_EXCEEDED"]);
    expect([...PAY_HOLD_PROPOSAL_ERRORS]).toHaveLength(12);
    expect([...PAY_HOLD_ACTIONS]).toEqual(["RELEASE_PARTIAL", "RELEASE_FULL", "CONVERT_TO_RECOVERY", "LEGAL_DISPOSITION"]);
    expect([...PAY_HOLD_ACTION_REASONS]).toHaveLength(19);
  });
  it("a hold effect can only end in the provider's payable, the provider receivable or a recorded legal disposition: never a Kiorly or forfeit account", () => {
    expect([...PAY_HOLD_EFFECT_DESTINATIONS]).toEqual(["PAYABLE", "PROVIDER_RECEIVABLE", "LEGAL_DISPOSITION"]);
  });
});

describe("recovery vocabulary added by U10 (closed codes, no text)", () => {
  it("hold placers mirror pay-contract; allocation kinds and failure codes are closed lists", () => {
    expect([...PAY_HOLD_PLACERS]).toEqual(["OPS", "RISK", "COMPLIANCE", "LEGAL", "CHECKER", "SYSTEM"]);
    expect([...PAY_RECOVERY_ALLOCATION_KINDS]).toEqual(["FROM_AVAILABLE_BALANCE", "OFFSET_FUTURE_PAYOUT", "FROM_RESERVE", "MANUAL_COLLECTION", "FROM_HOLD"]);
    expect([...PAY_RECOVERY_FAILURE_CODES]).toEqual(["GATE_INACTIVE", "KILL_SWITCH_OFF", "PAYABLE_INSUFFICIENT", "CAP_REACHED", "PAYOUT_IN_FLIGHT", "CONCURRENT_MODIFICATION", "LEDGER_REJECTED", "PSP_REFUND_FAILED"]);
  });
});

describe("provider-safe vocabulary", () => {
  it("the provider sees a neutral status unless a validated template discloses; reason codes carry no hold class", () => {
    expect([...PAY_PROVIDER_HOLD_STATUSES]).toEqual(["UNDER_REVIEW", "ON_HOLD", "APPEAL_IN_REVIEW", "PARTIALLY_RELEASED", "RELEASED"]);
    expect([...PAY_PROVIDER_REASON_CODES]).toEqual(["NEUTRAL_UNDER_REVIEW", "DISCLOSED_BY_TEMPLATE"]);
    for (const c of PAY_PROVIDER_REASON_CODES) for (const h of PAY_HOLD_CLASSES) expect(c.includes(h), `${c} leaks ${h}`).toBe(false);
  });
  it("deductions, statement lines and appeal decisions", () => {
    expect([...PAY_DEDUCTION_KINDS]).toEqual(["COMMISSION", "RECOVERY_OFFSET", "RESERVE_FUNDING", "HOLD"]);
    expect([...PAY_STATEMENT_LINE_KINDS]).toEqual(["RELEASED", "PAID_OUT", "COMMISSION_NETTED", "RECOVERY_OFFSET", "RESERVE_FUNDED", "RESERVE_RELEASED", "HOLD_PLACED", "HOLD_RELEASED", "RECEIVABLE_OPENED", "RECEIVABLE_REDUCED", "PSP_FEE"]);
    expect([...PAY_APPEAL_DECISIONS]).toEqual(["HOLD_KEPT", "HOLD_RELEASED", "HOLD_PARTIALLY_RELEASED"]);
    expect([...PAY_RECONCILIATION_EXCEPTION_KINDS]).toEqual(["RECEIVABLE_VS_CLAIMS", "HOLD_ACCOUNT_VS_HOLDS", "RECOVERED_PLUS_OUTSTANDING_EXCEEDS_PAID", "PAYOUT_COMPONENTS_MISMATCH", "STATEMENT_VS_LEDGER", "CURRENCY_OR_PROVIDER_CROSSING"]);
  });
});

describe("flags: class Module, default ON, no launch lock, no gate, no MFA; the legal gate is the money lock, not a flag", () => {
  const keys = [...PAY_RECOVERY_HOLDS_FLAG_KEYS];
  it("registers exactly these keys, each once, under pay.recovery_*, pay.holds_* and the provider views switch", () => {
    expect(keys).toEqual(["pay.recovery_v1", "pay.recovery_funding", "pay.recovery_offsets", "pay.holds_v1", "pay.holds_autoplace", "pay.holds_release", "pay.provider_balance_views_v1"]);
    expect([...PAY_RECOVERY_FLAG_KEYS]).toEqual(["pay.recovery_v1", "pay.recovery_funding", "pay.recovery_offsets"]);
    expect([...PAY_HOLDS_FLAG_KEYS]).toEqual(["pay.holds_v1", "pay.holds_autoplace", "pay.holds_release"]);
    for (const k of keys) expect(FLAG_CATALOGUE.filter((e) => e.key === k), k).toHaveLength(1);
  });
  for (const key of keys) {
    const f = FLAG_CATALOGUE.find((e) => e.key === key)!;
    it(`${key}: Module, product all, global/market/org, default ON, not launch-locked, no gate, no MFA`, () => {
      expect(f.class).toBe("Module");
      expect(f.product).toBe("all");
      expect(f.scopes).toEqual(["global", "market", "org"]);
      expect(f.launchLocked).toBe(false);
      expect(f.gate).toBeNull();
      expect(f.keyPattern).toBe(false);
      expect(f.whenOff.length).toBeGreaterThan(60);
      expect(note(key)).not.toMatch(/MFA gate/i);
      expect(note(key)).toMatch(/legal parameter gate|legal gate/i);
    });
    it(`${key}: hits no safety-never token (ADR-025)`, () => {
      for (const s of SAFETY_NEVER_FLAGS) for (const t of s.forbiddenKeyTokens) expect(key.includes(t), `${s.id}:${t}`).toBe(false);
    });
  }
  it("the per-operation switches depend on their module switch", () => {
    const dep = (k: string) => FLAG_CATALOGUE.find((e) => e.key === k)!.dependsOn;
    expect(dep("pay.recovery_v1")).toEqual([]);
    expect(dep("pay.holds_v1")).toEqual([]);
    expect(dep("pay.recovery_funding")).toEqual(["pay.recovery_v1"]);
    expect(dep("pay.recovery_offsets")).toEqual(["pay.recovery_v1"]);
    expect(dep("pay.holds_autoplace")).toEqual(["pay.holds_v1"]);
    expect(dep("pay.holds_release")).toEqual(["pay.holds_v1"]);
    expect(dep("pay.provider_balance_views_v1")).toEqual([]);
  });
  it("turning a switch OFF can only restrict: its note says it never enables an operation the legal gate holds inactive", () => {
    for (const k of keys) expect(note(k), k).toMatch(/never (enables|activates|unlocks)/i);
  });
  it("turning holds_release OFF does not strand a lawful release: the note names protective placement as always available", () => {
    expect(note("pay.holds_v1")).toMatch(/protective/i);
  });
  it("no flag is named like a legal switch (launch lock, validated, unlock)", () => {
    for (const k of keys) expect(k).not.toMatch(/launch|validated|unlock|legal/);
  });
});

describe("kill-switch routing for operations", () => {
  it("every operation maps to exactly one switch, or none when it is not offered", () => {
    for (const op of PAY_OPERATIONS) {
      const f = payKillSwitchFor(op);
      if (op === "AUTOMATIC_BANK_DEBIT") expect(f).toBeNull();
      else expect(f, op).not.toBeNull();
    }
  });
  it("routes funding, offsets, auto-placement and release to their own switch", () => {
    expect(payKillSwitchFor("FUND_REFUND_AFTER_PAYOUT")).toBe("pay.recovery_funding");
    expect(payKillSwitchFor("APPLY_RESERVE")).toBe("pay.recovery_funding");
    expect(payKillSwitchFor("WRITE_OFF")).toBe("pay.recovery_funding");
    expect(payKillSwitchFor("TERMINATION_TREATMENT")).toBe("pay.recovery_funding");
    expect(payKillSwitchFor("OFFSET_FUTURE_PAYOUT")).toBe("pay.recovery_offsets");
    expect(payKillSwitchFor("AUTO_PLACE_HOLD")).toBe("pay.holds_autoplace");
    expect(payKillSwitchFor("AUTO_EXPIRE_HOLD")).toBe("pay.holds_autoplace");
    expect(payKillSwitchFor("PARTIAL_RELEASE_HOLD")).toBe("pay.holds_release");
    expect(payKillSwitchFor("CONVERT_HOLD_TO_RECOVERY")).toBe("pay.holds_release");
    expect(payKillSwitchFor("HONOUR_ORDER")).toBe("pay.holds_release");
    expect(payKillSwitchFor("NOTIFY_HOLD_REASON")).toBe("pay.holds_v1");
  });
  it("targets named in the design map back to flags", () => {
    expect(PAY_KILL_SWITCH_TARGETS).toEqual({ "recovery.funding": "pay.recovery_funding", "recovery.offsets": "pay.recovery_offsets", "holds.autoplace": "pay.holds_autoplace", "holds.release": "pay.holds_release" });
  });
});

describe("events", () => {
  const types = [...PAY_RECOVERY_EVENT_TYPES];
  it("has the 24 event types, all NO_PATIENT_REFERENCE and CROSS_PRODUCT, listed once in the index", () => {
    expect(types).toEqual([
      "pay.recovery.refund_after_payout_requested.v1", "pay.recovery.refund_after_payout_approved.v1", "pay.recovery.refund_after_payout_executed.v1",
      "pay.recovery.planned.v1", "pay.recovery.executed.v1", "pay.recovery.failed.v1", "pay.recovery.closed.v1",
      "pay.balance.negative_opened.v1", "pay.balance.negative_closed.v1", "pay.reserve.created.v1", "pay.reserve.released.v1",
      "pay.hold.requested.v1", "pay.hold.activated.v1", "pay.hold.review_due.v1", "pay.hold.extended.v1", "pay.hold.partially_released.v1", "pay.hold.released.v1", "pay.hold.legally_restricted.v1", "pay.hold.resolved.v1",
      "pay.appeal.submitted.v1", "pay.appeal.decided.v1", "pay.policy.version_state_changed.v1", "pay.reconciliation.exception_raised.v1", "pay.gate.inactive_blocked.v1",
    ]);
    expect(new Set(types).size).toBe(24);
    for (const t of types) {
      expect(classification.events[t], t).toEqual({ privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT" });
      expect(index.events.filter((e: any) => e.type === t), t).toHaveLength(1);
    }
  });
  it("the committed schemas and examples equal the generator output (no drift)", () => {
    expect(PAY_RECOVERY_EVENTS.map((e: any) => e.type)).toEqual(types);
    for (const e of PAY_RECOVERY_EVENTS) {
      expect(read(`events/${e.type}.schema.json`), e.type).toEqual(JSON.parse(JSON.stringify(buildSchema(e))));
      expect(read(`events/examples/${e.type}.example.json`), e.type).toEqual(JSON.parse(JSON.stringify(buildExample(e))));
    }
  });
  const BANNED = ["patientId", "patientRef", "name", "email", "phone", "cardNumber", "pan", "iban", "accountNumber", "narrative", "reasonText", "comment", "notes", "actorName", "balanceMinor", "amount"];
  for (const t of types) {
    const schema = read(`events/${t}.schema.json`);
    const example = read(`events/examples/${t}.example.json`);
    const d = schema.properties.data;
    it(`${t}: tenant, provider, idempotency, closed properties, integer minor units, no personal or free-text field`, () => {
      expect(d.additionalProperties).toBe(false);
      for (const r of ["eventVersion", "tenantId", "country", "idempotencyKey", "correlationId", ...(t === "pay.policy.version_state_changed.v1" ? [] : ["providerId"])]) expect(d.required, r).toContain(r);
      expect(d.properties.idempotencyKey.pattern).toBeDefined();
      expect(d.properties.country.pattern).toBe("^[A-Z]{2}$");
      for (const b of BANNED) expect(d.properties[b], b).toBeUndefined();
      for (const [k, p] of Object.entries<any>(d.properties)) {
        if (/Minor$/.test(k)) expect(p.type, k).toBe("integer");
        if (p.type === "string" && !p.enum && !p.const && !["aggregateType", "aggregateId"].includes(k)) expect(p.maxLength ?? p.pattern ?? p.format, `${k} unbounded string`).toBeDefined();
      }
      if (d.properties.policyVersionIds) expect(d.properties.policyVersionIds.maxItems).toBeLessThanOrEqual(16);
      expect(example.type).toBe(t);
      expect(validateEvent(t, example).valid, JSON.stringify(validateEvent(t, example))).toBe(true);
      for (const k of d.required) { const { [k]: _o, ...rest } = example.data; expect(validateEvent(t, { ...example, data: rest }).valid, `${t} without ${k}`).toBe(false); }
      expect(validateEvent(t, { ...example, data: { ...example.data, patientId: "p1" } }).valid, "extra property").toBe(false);
      expect(validateEvent(t, { ...example, data: { ...example.data, idempotencyKey: "short" } }).valid, "idempotency pattern").toBe(false);
    });
  }
  it("money-bearing events carry a currency; no event mixes currencies", () => {
    for (const t of types) {
      const p = read(`events/${t}.schema.json`).properties.data.properties;
      if (Object.keys(p).some((k) => /Minor$/.test(k))) expect(p.currency?.pattern, t).toBe("^[A-Z]{3}$");
    }
  });
  it("recovery events carry claim, root, source kind and the policy version ids that made the decision", () => {
    for (const t of ["pay.recovery.refund_after_payout_requested.v1", "pay.recovery.refund_after_payout_approved.v1", "pay.recovery.refund_after_payout_executed.v1", "pay.recovery.planned.v1", "pay.recovery.executed.v1", "pay.recovery.failed.v1", "pay.recovery.closed.v1"]) {
      const d = read(`events/${t}.schema.json`).properties.data;
      for (const r of ["claimId", "recoveryRootId", "sourceKind", "policyVersionIds"]) expect(d.required, `${t} ${r}`).toContain(r);
      expect(d.properties.sourceKind.enum).toEqual([...PAY_RECOVERY_CLAIM_KINDS]);
    }
  });
  it("hold events carry hold id, class, scope kind and a mandatory review date where a hold is live", () => {
    for (const t of ["pay.hold.requested.v1", "pay.hold.activated.v1", "pay.hold.review_due.v1", "pay.hold.extended.v1", "pay.hold.partially_released.v1", "pay.hold.released.v1", "pay.hold.legally_restricted.v1", "pay.hold.resolved.v1"]) {
      const d = read(`events/${t}.schema.json`).properties.data;
      for (const r of ["holdId", "holdClass", "scopeKind"]) expect(d.required, `${t} ${r}`).toContain(r);
      expect(d.properties.holdClass.enum).toEqual([...PAY_HOLD_CLASSES]);
      expect(d.properties.scopeKind.enum).toEqual([...PAY_HOLD_SCOPE_KINDS]);
    }
    for (const t of ["pay.hold.requested.v1", "pay.hold.activated.v1", "pay.hold.extended.v1"]) expect(read(`events/${t}.schema.json`).properties.data.required, t).toContain("reviewDueAt");
  });
  it("hold events say they must not be shown to a provider: the provider view is the only provider surface", () => {
    for (const t of types.filter((x) => x.startsWith("pay.hold."))) expect(index.events.find((e: any) => e.type === t) && read(`events/${t}.schema.json`).description, t).toMatch(/Not for a provider/);
  });
  it("a legal restriction carries a legal reference id, never the order text", () => {
    const d = read("events/pay.hold.legally_restricted.v1.schema.json").properties.data;
    expect(d.required).toContain("legalReferenceId");
    expect(d.properties.orderText).toBeUndefined();
  });
  it("the gate event lists the missing parameter keys from the closed key list, never a value", () => {
    const d = read("events/pay.gate.inactive_blocked.v1.schema.json").properties.data;
    expect(d.properties.operation.enum).toEqual([...PAY_OPERATIONS]);
    expect(d.properties.missingKeys.items.enum).toEqual([...PAY_PARAMETER_KEYS]);
    expect(d.properties.value).toBeUndefined();
    expect(d.properties.parameterValue).toBeUndefined();
  });
  it("the policy event never carries a parameter value", () => {
    const d = read("events/pay.policy.version_state_changed.v1.schema.json").properties.data;
    expect(d.properties.fromState.enum).toEqual([...PAY_POLICY_STATES]);
    expect(d.properties.toState.enum).toEqual([...PAY_POLICY_STATES]);
    expect(d.properties.parameters).toBeUndefined();
    expect(d.properties.values).toBeUndefined();
  });
  it("the reconciliation event carries a closed kind and counters only", () => {
    const d = read("events/pay.reconciliation.exception_raised.v1.schema.json").properties.data;
    expect(d.properties.exceptionKind.enum).toEqual([...PAY_RECONCILIATION_EXCEPTION_KINDS]);
    expect(d.properties.differenceMinor.type).toBe("integer");
  });
  it("negative-balance events carry the receivable and never negate a payable", () => {
    const d = read("events/pay.balance.negative_opened.v1.schema.json").properties.data;
    expect(d.properties.receivableMinor.minimum).toBe(1);
    expect(d.properties.payableMinor).toBeUndefined();
  });
});

describe("OpenAPI route and DTO stubs (kiorly-pay-recovery.v1)", () => {
  it("the committed OpenAPI equals the generator output (no drift)", () => {
    expect(spec).toEqual(JSON.parse(JSON.stringify(buildPayRecoveryOpenApi(spec.info["x-contracts-version"]))));
    expect(spec.info["x-contracts-version"]).toBe("2.27.0");
  });
  const ops: Array<{ path: string; method: string; op: any }> = [];
  for (const [path, item] of Object.entries<any>(spec.paths)) for (const [method, op] of Object.entries<any>(item)) ops.push({ path, method, op });
  it("unique operation ids; Idempotency-Key required on every mutating call; every operation names its audience", () => {
    expect(new Set(ops.map((o) => o.op.operationId)).size).toBe(ops.length);
    for (const { path, method, op } of ops) {
      if (method !== "get") expect(op.parameters.find((p: any) => p.name === "Idempotency-Key")?.required, `${method} ${path}`).toBe(true);
      expect(["PRODUCT", "PROVIDER", "ADMIN"], path).toContain(op["x-kiorly-audience"]);
    }
  });
  it("lists the design's API surface", () => {
    const ids = ops.map((o) => o.op.operationId);
    expect(ids).toEqual(expect.arrayContaining([
      "evaluateRefundAfterPayout", "requestRefundAfterPayout", "getPaymentRecovery",
      "getProviderBalance", "listProviderUpcomingPayouts", "listProviderDeductions", "listProviderRecoveries", "listProviderHolds", "listProviderStatements", "createProviderFinancialDispute", "createProviderAppeal",
      "listPolicyVersions", "proposePolicyVersion", "approvePolicyVersion", "validatePolicyParameter",
      "listRecoveryClaims", "reviewRecoveryClaim", "attributeRecoveryClaim", "pauseRecoveryClaim", "openCollections", "proposeWriteOff", "approveWriteOff",
      "listHolds", "proposeHold", "approveHold", "reviewHold", "releaseHold", "convertHold", "decideAppeal", "registerHoldOrder",
      "getExposureReport", "getAgingReport", "listApprovalInbox", "listKillSwitches",
    ]));
  });
  it("the provider audience is own-organisation only: no admin path, no orgId parameter a provider could change, no maker/checker/evidence field", () => {
    const provider = ops.filter((o) => o.op["x-kiorly-audience"] === "PROVIDER");
    expect(provider.length).toBeGreaterThanOrEqual(8);
    for (const { path, op } of provider) {
      expect(path.startsWith("/providers/me/"), path).toBe(true);
      expect(JSON.stringify(op.parameters ?? [])).not.toMatch(/"name":"(orgId|providerId|tenantId)"/);
    }
    const schemaNames = new Set<string>();
    const walk = (n: any) => { if (!n || typeof n !== "object") return; if (typeof n.$ref === "string") { const name = n.$ref.split("/").pop()!; if (!schemaNames.has(name)) { schemaNames.add(name); walk(spec.components.schemas[name]); } } for (const v of Object.values(n)) walk(v); };
    for (const { op } of provider) walk(op);
    expect(schemaNames.size).toBeGreaterThan(5);
    const flat = JSON.stringify([...schemaNames].map((n) => spec.components.schemas[n]));
    for (const banned of ["makerId", "checkerId", "evidenceRef", "validatedBy", "approvalId", "legalReferenceId", "holdReasonText", "riskScore", "fraudScore", "internalNote"]) expect(flat.includes(`"${banned}"`), banned).toBe(false);
  });
  it("admin and product audiences use their own path prefixes", () => {
    for (const { path, op } of ops) {
      if (op["x-kiorly-audience"] === "ADMIN") expect(path.startsWith("/admin/"), path).toBe(true);
      if (op["x-kiorly-audience"] === "PRODUCT") expect(path.startsWith("/admin/") || path.startsWith("/providers/"), path).toBe(false);
    }
  });
  it("admin writes record actor, approval and policy version in their response envelope", () => {
    const rec = spec.components.schemas.AdminActionReceipt;
    for (const r of ["requestId", "actorRef", "actorRole", "approvalId", "policyVersionIds"]) expect(rec.required, r).toContain(r);
  });
  const ajv = new Ajv({ strict: false, allErrors: true }); addFormats(ajv);
  ajv.addSchema({ $id: "pr", components: spec.components });
  const v = (n: string) => ajv.getSchema(`pr#/components/schemas/${n}`)!;
  it("the provider balance has all six buckets plus in-transit, integer minor units, one currency per row", () => {
    const b = { providerId: "p1", currency: "EGP", availableMinor: 100, pendingMinor: 0, reservedMinor: 0, heldMinor: 0, negativeMinor: 0, inTransitMinor: 0, asOf: "2027-01-02T00:00:00.000Z" };
    expect(v("ProviderBalance")(b)).toBe(true);
    expect(v("ProviderBalance")({ ...b, availableMinor: 1.5 })).toBe(false);
    expect(v("ProviderBalance")({ ...b, negativeMinor: -5 })).toBe(false); // the debt is a positive magnitude, never a negative payable
    expect(v("ProviderBalance")({ ...b, heldMinor: undefined })).toBe(false);
    expect(v("ProviderBalance")({ ...b, currency: "egp" })).toBe(false);
  });
  it("the provider hold view is neutral by default and only carries class and template when disclosed", () => {
    expect(v("ProviderHoldView")({ holdRef: "h1", status: "UNDER_REVIEW", reasonCode: "NEUTRAL_UNDER_REVIEW", disclosed: false, currency: "EGP", heldMinor: 5000 })).toBe(true);
    expect(v("ProviderHoldView")({ holdRef: "h1", status: "ON_HOLD", reasonCode: "DISCLOSED_BY_TEMPLATE", disclosed: true, holdClass: "LICENCE_EXPIRY", templateRef: "tpl_1", currency: "EGP", heldMinor: 5000 })).toBe(true);
    expect(v("ProviderHoldView")({ holdRef: "h1", status: "UNDER_REVIEW", reasonCode: "NEUTRAL_UNDER_REVIEW", disclosed: false, holdClass: "SUSPECTED_FRAUD", currency: "EGP", heldMinor: 5000 }), "class without disclosure").toBe(false);
    expect(v("ProviderHoldView")({ holdRef: "h1", status: "ON_HOLD", reasonCode: "DISCLOSED_BY_TEMPLATE", disclosed: true, currency: "EGP", heldMinor: 5000 }), "disclosed without template").toBe(false);
  });
  it("the recovery schedule is a view of amounts and dates: no instalment value is supplied by the contract", () => {
    const s = { claimId: "c1", state: "RECOVERING", sourceKind: "REFUND", currency: "EGP", originalAmountMinor: 1000, recoveredMinor: 400, outstandingMinor: 600, instalments: [{ dueAt: "2027-02-01T00:00:00.000Z", amountMinor: 300, status: "SCHEDULED" }], policyVersionIds: ["pv1"] };
    expect(v("ProviderRecoveryView")(s)).toBe(true);
    expect(v("ProviderRecoveryView")({ ...s, state: "NOT_A_STATE" })).toBe(false);
    expect(v("ProviderRecoveryView")({ ...s, instalments: [{ dueAt: "x", amountMinor: 1.5, status: "SCHEDULED" }] })).toBe(false);
  });
  it("a hold proposal needs a human reason code, a class, a scope and a review date chosen by a person (no default)", () => {
    const req = { holdClass: "ADMIN_SUSPENSION", scope: { kind: "PROVIDER_FULL" }, reasonCode: "OPS_DECISION", reviewDueAt: "2027-02-01T00:00:00.000Z" };
    expect(v("ProposeHoldRequest")(req)).toBe(true);
    expect(v("ProposeHoldRequest")({ ...req, reviewDueAt: undefined })).toBe(false);
    expect(v("ProposeHoldRequest")({ ...req, scope: { kind: "PROVIDER_PARTIAL" } }), "partial needs an amount").toBe(false);
    expect(v("ProposeHoldRequest")({ ...req, scope: { kind: "PROVIDER_PARTIAL", amount: { amountMinor: 100, currency: "EGP" } } })).toBe(true);
    expect(v("ProposeHoldRequest")({ ...req, scope: { kind: "TRANSACTION", paymentIds: [] } })).toBe(false);
    expect(v("ProposeHoldRequest")({ ...req, holdClass: "FORFEIT" })).toBe(false);
  });
  it("a validate-parameter request needs an evidence reference and carries no value of its own in the contract (the value is typed per key by the server)", () => {
    expect(v("ValidatePolicyParameterRequest")({ key: "recovery.eligibilityWindow", country: "EG", policyVersionId: "pv1", evidenceRef: "ev_1" })).toBe(true);
    expect(v("ValidatePolicyParameterRequest")({ key: "recovery.eligibilityWindow", country: "EG", policyVersionId: "pv1" })).toBe(false);
    expect(v("ValidatePolicyParameterRequest")({ key: "recovery.eligibilityWindow", country: "FR", policyVersionId: "pv1", evidenceRef: "e" })).toBe(false);
  });
  it("the gate result is typed ACTIVE, INACTIVE_UNVALIDATED with missing keys and reasons, or NOT_OFFERED", () => {
    expect(v("GateResult")({ status: "ACTIVE", operation: "OFFSET_FUTURE_PAYOUT", country: "EG", policyVersionIds: ["pv1"] })).toBe(true);
    expect(v("GateResult")({ status: "INACTIVE_UNVALIDATED", operation: "OFFSET_FUTURE_PAYOUT", country: "EG", missingKeys: ["recovery.offsetCapPerRun"], reasons: { "recovery.offsetCapPerRun": "UNVALIDATED" }, policyVersionIds: [] })).toBe(true);
    expect(v("GateResult")({ status: "INACTIVE_UNVALIDATED", operation: "OFFSET_FUTURE_PAYOUT", country: "EG", missingKeys: ["not.a.key"], reasons: {}, policyVersionIds: [] })).toBe(false);
    expect(v("GateResult")({ status: "NOT_OFFERED", operation: "AUTOMATIC_BANK_DEBIT", country: "EG" })).toBe(true);
  });
  it("the refund evaluation response always reports the gate and the decision outcome", () => {
    const r = { outcome: "INACTIVE_UNVALIDATED", reasonCodes: ["GATE_INACTIVE"], gate: { status: "INACTIVE_UNVALIDATED", operation: "FUND_REFUND_AFTER_PAYOUT", country: "EG", missingKeys: ["recovery.liabilityRule"], reasons: { "recovery.liabilityRule": "MISSING" }, policyVersionIds: [] }, policyVersionIds: [] };
    expect(v("EvaluateRefundResponse")(r)).toBe(true);
    expect(v("EvaluateRefundResponse")({ ...r, outcome: "AUTO_REJECTED" })).toBe(false);
  });
  it("the money bearing request amounts are integers", () => {
    expect(v("RequestRefundAfterPayoutRequest")({ refundId: "r1", amount: { amountMinor: 1000, currency: "EGP" } })).toBe(true);
    expect(v("RequestRefundAfterPayoutRequest")({ refundId: "r1", amount: { amountMinor: 10.5, currency: "EGP" } })).toBe(false);
  });
  it("no schema offers an automatic bank debit, a forfeiture or a release to Kiorly", () => {
    const flat = JSON.stringify(spec);
    for (const banned of ['"FORFEIT"', '"RELEASE_TO_KIORLY"', '"MARKETPLACE_FEES"', '"debitProvider"', "/debit", "/forfeit"]) expect(flat.includes(banned), banned).toBe(false);
    expect(Object.keys(spec.paths).some((p) => /debit|forfeit|confiscat/i.test(p))).toBe(false);
  });
});
