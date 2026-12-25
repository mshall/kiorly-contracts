import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  FLAG_CATALOGUE, SAFETY_NEVER_FLAGS, WALLET_ERROR_CODES, WALLET_NEVER_ELIGIBLE, WALLET_PASS_STATES, WALLET_PASS_TRANSITIONS,
  WALLET_PROVIDER_IDS, WALLET_TEMPLATE_IDS, canWalletTransition, isWalletTerminalState,
} from "../src/index.js";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

describe("wallet pass lifecycle vocabulary (KUXF-WALLET-SIGN-1)", () => {
  it("has the 11 design states and the 9 closed template ids", () => {
    expect([...WALLET_PASS_STATES]).toEqual(["DRAFTED", "AUTHORIZED", "SIGNED", "DISTRIBUTED", "INSTALL_REPORTED", "ACTIVE", "UPDATED", "EXPIRED", "REVOKED", "REPLACED", "FAILED"]);
    expect(WALLET_TEMPLATE_IDS).toHaveLength(9);
    expect(WALLET_TEMPLATE_IDS).toContain("queue_ticket");
    expect([...WALLET_PROVIDER_IDS]).toEqual(["apple", "google", "huawei", "fake"]);
    expect([...WALLET_ERROR_CODES]).toEqual(["UNSUPPORTED", "NOT_CONFIGURED", "RATE_LIMITED", "PROVIDER_REJECTED", "TRANSIENT", "INVALID"]);
  });
  it("never offers receipts, payments, documents, insurance, money or clinical context", () => {
    for (const k of ["receipt", "payment_reference", "document", "insurance", "money", "clinical"]) expect(WALLET_NEVER_ELIGIBLE).toContain(k);
    for (const t of WALLET_TEMPLATE_IDS) expect(WALLET_NEVER_ELIGIBLE).not.toContain(t);
  });
  it("allows the forward path and nothing else out of DRAFTED", () => {
    const path = ["DRAFTED", "AUTHORIZED", "SIGNED", "DISTRIBUTED", "INSTALL_REPORTED", "ACTIVE"] as const;
    for (let i = 0; i < path.length - 1; i++) expect(canWalletTransition(path[i], path[i + 1])).toBe(true);
    expect(canWalletTransition("DRAFTED", "SIGNED")).toBe(false);
    expect(canWalletTransition("DRAFTED", "ACTIVE")).toBe(false);
    expect(canWalletTransition("DRAFTED", "REVOKED")).toBe(false);
  });
  it("never shows ACTIVE straight from a distribution: a client report is a claim, not proof", () => {
    expect(canWalletTransition("DISTRIBUTED", "ACTIVE")).toBe(false);
    expect(canWalletTransition("SIGNED", "INSTALL_REPORTED")).toBe(false);
  });
  it("lets any live state be revoked or expired, and ACTIVE be updated and replaced", () => {
    for (const s of ["AUTHORIZED", "SIGNED", "DISTRIBUTED", "INSTALL_REPORTED", "ACTIVE", "UPDATED"] as const) {
      expect(canWalletTransition(s, "REVOKED"), `${s}->REVOKED`).toBe(true);
      expect(canWalletTransition(s, "EXPIRED"), `${s}->EXPIRED`).toBe(true);
    }
    expect(canWalletTransition("ACTIVE", "UPDATED")).toBe(true);
    expect(canWalletTransition("UPDATED", "ACTIVE")).toBe(true);
    expect(canWalletTransition("ACTIVE", "REPLACED")).toBe(true);
  });
  it("has terminal states that never reopen, including REVOKED", () => {
    for (const s of ["EXPIRED", "REVOKED", "REPLACED", "FAILED"] as const) {
      expect(isWalletTerminalState(s)).toBe(true);
      expect(WALLET_PASS_TRANSITIONS[s]).toEqual([]);
      for (const t of WALLET_PASS_STATES) expect(canWalletTransition(s, t), `${s}->${t}`).toBe(false);
    }
    expect(isWalletTerminalState("ACTIVE")).toBe(false);
  });
  it("covers every state in the table and only targets known states", () => {
    expect(Object.keys(WALLET_PASS_TRANSITIONS).sort()).toEqual([...WALLET_PASS_STATES].sort());
    for (const [from, to] of Object.entries(WALLET_PASS_TRANSITIONS)) for (const t of to) { expect(WALLET_PASS_STATES).toContain(t); expect(t).not.toBe(from); }
  });
});

describe("wallet per-provider kill switches (KUXF-WALLET-SIGN-1)", () => {
  for (const key of ["kuxf.wallet_apple", "kuxf.wallet_google", "kuxf.wallet_huawei"] as const) {
    const f = FLAG_CATALOGUE.find((e) => e.key === key);
    it(`${key}: one default-ON module flag under kuxf.wallet, no launch lock, no gate`, () => {
      expect(FLAG_CATALOGUE.filter((e) => e.key === key)).toHaveLength(1);
      expect(f).toBeDefined();
      expect(f!.class).toBe("Module");
      expect(f!.product).toBe("all");
      expect(f!.launchLocked).toBe(false);
      expect(f!.gate).toBeNull();
      expect(f!.scopes).toEqual(["global", "market", "org"]);
      expect(f!.dependsOn).toEqual(["kuxf.wallet"]);
    });
    it(`${key}: OFF answers UNSUPPORTED and never stops revocation`, () => {
      expect(f!.whenOff).toMatch(/UNSUPPORTED/);
      expect(f!.whenOff).toMatch(/revocation/);
      expect(f!.whenOff).toMatch(/not touched or deleted/);
    });
    it(`${key}: hits no safety-never token (ADR-025)`, () => {
      for (const s of SAFETY_NEVER_FLAGS) for (const t of s.forbiddenKeyTokens) expect(f!.key.includes(t), `${s.id}:${t}`).toBe(false);
    });
  }
});

describe("wallet lifecycle events (KUXF-WALLET-SIGN-1)", () => {
  const index = read("events/index.json");
  const cls = read("events/classification.json");
  for (const type of ["WalletPassStateChanged", "WalletPassRevoked"]) {
    it(`${type}: registered, cross-product, no patient reference, closed data`, () => {
      expect(index.events.filter((e: any) => e.type === type)).toHaveLength(1);
      expect(cls.events[type]).toEqual({ privacy: "NO_PATIENT_REFERENCE", scope: "CROSS_PRODUCT" });
      const schema = read(`events/${type}.schema.json`);
      expect(schema.properties.data.additionalProperties).toBe(false);
      expect(schema.properties.data.required).toEqual(expect.arrayContaining(["passRef", "templateId", "provider", "tenantId", "correlationId"]));
      const names = Object.keys(schema.properties.data.properties);
      for (const bad of ["name", "phone", "email", "patientId", "patientRef", "diagnosis", "barcode", "token", "key", "certificate", "message", "amount", "address", "clinic", "doctor"]) expect(names, bad).not.toContain(bad);
    });
  }
  it("WalletPassStateChanged only accepts the closed state set", () => {
    const d = read("events/WalletPassStateChanged.schema.json").properties.data.properties;
    expect(d.toState.enum).toEqual([...WALLET_PASS_STATES]);
    expect(d.fromState.enum).toEqual([...WALLET_PASS_STATES]);
    expect(d.templateId.enum).toEqual([...WALLET_TEMPLATE_IDS]);
  });
  it("WalletPassRevoked has an explicit UNSUPPORTED provider void outcome", () => {
    const d = read("events/WalletPassRevoked.schema.json").properties.data.properties;
    expect(d.providerVoid.enum).toEqual(["PENDING", "DONE", "UNSUPPORTED", "FAILED"]);
  });
});
