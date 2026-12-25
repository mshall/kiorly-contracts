import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ACCOUNTING_GUARD_REFUSAL_CODES, ACCOUNTING_PERIOD_EVENT_TYPES, ACCOUNTING_PERIOD_FLAG_KEYS, ACCOUNTING_PERIOD_KINDS,
  ACCOUNTING_PERIOD_STATES, ACCOUNTING_LOCKED_STATES, FLAG_CATALOGUE, SAFETY_NEVER_FLAGS, resolveAccountingGuardMode,
} from "../src/index.js";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const note = (k: string): string => read("flags/catalogue.json").flags.find((e: any) => e.key === k).note;
const index = read("events/index.json");
const classification = read("events/classification.json");

describe("accounting period vocabulary (D-FIN-PERIOD-CLOSE-1, U6)", () => {
  it("has the seven design states, two of them locked", () => {
    expect([...ACCOUNTING_PERIOD_STATES]).toEqual(["OPEN", "SOFT_CLOSED", "UNDER_REVIEW", "HARD_CLOSED", "REOPEN_REQUESTED", "REOPENED", "RECLOSED"]);
    expect([...ACCOUNTING_LOCKED_STATES]).toEqual(["HARD_CLOSED", "RECLOSED"]);
  });
  it("has the five period kinds and the four refusal codes", () => {
    expect([...ACCOUNTING_PERIOD_KINDS]).toEqual(["DAILY_OPERATIONAL", "MONTH", "QUARTER", "FISCAL_YEAR", "CUSTOM"]);
    expect([...ACCOUNTING_GUARD_REFUSAL_CODES]).toEqual(["POSTING_PERIOD_CLOSED", "PERIOD_UNDER_REVIEW", "PERIOD_NOT_DEFINED", "OUTSIDE_REOPEN_SCOPE"]);
  });
});

describe("guard mode resolution: shadow first, never refuses by default", () => {
  it("engine OFF means the previous behaviour, whatever the other inputs", () => {
    expect(resolveAccountingGuardMode({ engine: false, shadow: true, enforceFlag: true, tenantGuardMode: "ENFORCE" })).toBe("OFF");
  });
  it("a tenant without an explicit ENFORCE setting is only ever in shadow, even with the enforce flag ON", () => {
    expect(resolveAccountingGuardMode({ engine: true, shadow: true, enforceFlag: true })).toBe("SHADOW");
    expect(resolveAccountingGuardMode({ engine: true, shadow: true, enforceFlag: true, tenantGuardMode: "SHADOW" })).toBe("SHADOW");
  });
  it("enforces only when the engine, the enforce flag and the tenant setting all say so", () => {
    expect(resolveAccountingGuardMode({ engine: true, shadow: true, enforceFlag: true, tenantGuardMode: "ENFORCE" })).toBe("ENFORCE");
    expect(resolveAccountingGuardMode({ engine: true, shadow: true, enforceFlag: false, tenantGuardMode: "ENFORCE" })).toBe("SHADOW");
  });
  it("is OFF when engine is ON but shadow and enforce are both off", () => {
    expect(resolveAccountingGuardMode({ engine: true, shadow: false, enforceFlag: false, tenantGuardMode: "ENFORCE" })).toBe("OFF");
  });
});

describe("accounting period flags", () => {
  it("registers exactly the four kill switches, each once", () => {
    expect([...ACCOUNTING_PERIOD_FLAG_KEYS]).toEqual(["accounting.period_engine_v1", "accounting.period_guard_shadow", "accounting.period_guard_enforce", "accounting.reopen_workflow_v1"]);
    for (const k of ACCOUNTING_PERIOD_FLAG_KEYS) expect(FLAG_CATALOGUE.filter((e) => e.key === k)).toHaveLength(1);
  });
  for (const key of ACCOUNTING_PERIOD_FLAG_KEYS) {
    const f = FLAG_CATALOGUE.find((e) => e.key === key)!;
    it(`${key}: Module, default ON by founder rule, product all, no launch lock, no gate, no MFA`, () => {
      expect(f.class).toBe("Module");
      expect(f.product).toBe("all");
      expect(f.launchLocked).toBe(false);
      expect(f.gate).toBeNull();
      expect(f.scopes).toEqual(["global", "market", "org"]);
      expect(f.whenOff.length).toBeGreaterThan(40);
      expect(note(key)).not.toMatch(/MFA gate/i);
    });
    it(`${key}: hits no safety-never token (ADR-025)`, () => {
      for (const s of SAFETY_NEVER_FLAGS) for (const t of s.forbiddenKeyTokens) expect(key.includes(t), `${s.id}:${t}`).toBe(false);
    });
  }
  it("says the guard ships in shadow mode and that nothing is locked until an operator closes a period", () => {
    const enforce = FLAG_CATALOGUE.find((e) => e.key === "accounting.period_guard_enforce")!;
    const shadow = FLAG_CATALOGUE.find((e) => e.key === "accounting.period_guard_shadow")!;
    expect(note("accounting.period_guard_shadow")).toMatch(/shadow/i);
    expect(note("accounting.period_guard_shadow")).toMatch(/never refuses/i);
    expect(note("accounting.period_guard_enforce")).toMatch(/shadow mode first/i);
    expect(note("accounting.period_guard_enforce")).toMatch(/tenant/i);
    expect(enforce.dependsOn).toEqual(["accounting.period_engine_v1"]);
  });
  it("the reopen workflow and guard depend on the engine switch", () => {
    for (const k of ["accounting.period_guard_shadow", "accounting.reopen_workflow_v1"]) {
      expect(FLAG_CATALOGUE.find((e) => e.key === k)!.dependsOn).toEqual(["accounting.period_engine_v1"]);
    }
  });
});

describe("accounting period events", () => {
  const types = [...ACCOUNTING_PERIOD_EVENT_TYPES];
  it("has the eight event types, all NO_PATIENT_REFERENCE and cross-product", () => {
    expect(types).toEqual([
      "accounting.period.state_changed.v1", "accounting.period.close_requested.v1", "accounting.period.close_approved.v1",
      "accounting.period.reopen_requested.v1", "accounting.period.reopen_approved.v1", "accounting.adjustment.posted.v1",
      "accounting.period.readiness_evaluated.v1", "accounting.guard.decision_audited.v1",
    ]);
    for (const t of types) {
      expect(classification.events[t], t).toEqual({ privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT" });
      expect(index.events.filter((e: any) => e.type === t), t).toHaveLength(1);
    }
  });
  for (const t of types) {
    const schema = read(`events/${t}.schema.json`);
    const example = read(`events/examples/${t}.example.json`);
    const props = schema.properties.data.properties;
    it(`${t}: scoped by tenant and ledger, no entry detail, no names, closed additional properties`, () => {
      expect(schema.properties.data.additionalProperties).toBe(false);
      for (const r of ["tenantId", "ledgerId", "periodKind", "eventVersion", "correlationId"]) expect(schema.properties.data.required, r).toContain(r);
      expect(props.branchId, "branch scope is optional").toBeDefined();
      expect(schema.properties.data.required).not.toContain("branchId");
      for (const banned of ["patientId", "entryId", "amount", "narrative", "reasonText", "actorName", "email", "phone"]) expect(props[banned], banned).toBeUndefined();
      expect(example.type).toBe(t);
    });
  }
  it("money travels only as per-currency integer minor-unit totals", () => {
    const schema = read("events/accounting.period.close_approved.v1.schema.json");
    const totals = schema.properties.data.properties.totalsByCurrency;
    expect(totals.type).toBe("array");
    expect(totals.items.properties.currency.pattern).toBe("^[A-Z]{3}$");
    expect(totals.items.properties.netMinor.type).toBe("integer");
  });
  it("the guard audit carries aggregate counters and a closed refusal code, never a row id", () => {
    const p = read("events/accounting.guard.decision_audited.v1.schema.json").properties.data.properties;
    expect(p.refusalCode.enum).toEqual([...ACCOUNTING_GUARD_REFUSAL_CODES]);
    expect(p.mode.enum).toEqual(["SHADOW", "ENFORCE"]);
    expect(p.count.type).toBe("integer");
    expect(p.writeSite.pattern).toBeDefined();
  });
});
