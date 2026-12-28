import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CATALOGUE_CODE_DEFAULTS, CONTRACTS_VERSION, FLAG_CATALOGUE, FLAG_KEYS, FLAGS, evaluateFlag } from "../src/index.js";
import { readJson } from "./helpers.js";

/**
 * 2.30.0 (Q-440 G3): `clinic.direct_site_api_v1` (direct provider-site booking API, W104) is a launch-locked Clinic key whose only gate is W104-DSITE.
 * With no snapshot the code defaults keep it OFF, so contracts-based evaluation equals the Clinic resolver. It turns ON only through a snapshot that
 * carries the recorded gate; the catalogue never carries gate evidence.
 */
const KEY = "clinic.direct_site_api_v1";
const GATE = "W104-DSITE";
/** Word for word the Clinic registry (`apps/api/src/feature-flags/feature-flag-keys.ts`) and the control-plane catalogue (backend-components). */
const WHEN_OFF = "Every /direct/v1 route answers 403 FEATURE_DISABLED; /marketplace/v1 is unchanged";
const GATE_TEXT = "Security approval (W104, founder decision 5): the first DIRECT_SITE client, its per-client secret and its clinic allowlist are reviewed and recorded in the control plane before any organisation is enabled";

/** flags/catalogue.json at 2.29.0 (main 7b1292e), before this key. */
const BASELINE = { flags: 343, launchLocked: 118, digest: "ab0711453614f012a63f83b1ea664f4c8244163646fd8e36e23402bae5c00568" };
const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v);
const digest = (rows: readonly object[]): string => createHash("sha256").update(JSON.stringify(canon(rows))).digest("hex");

const cat = readJson("flags/catalogue.json") as { flags: Array<Record<string, unknown>> };
type SnapshotArg = Parameters<typeof evaluateFlag>[0];
const snap = (row?: Record<string, unknown>): SnapshotArg => ({ product: "kiorly-clinic", version: 1, generatedAt: "2026-12-28T00:00:00.000Z", flags: row ? [{ key: KEY, class: "Launch-locked", scopes: ["global", "market", "org"], dependsOn: [], launchLocked: true, gateSatisfied: false, values: {}, ...row }] : [] }) as unknown as SnapshotArg;
const CTX = [{}, { market: "EG" }, { orgId: "org_a" }, { market: "EG", orgId: "org_a" }, { market: "sa", orgId: "org_b" }] as const;

describe("contracts 2.30.0: clinic.direct_site_api_v1 launch-locked (Q-440 G3, additive)", () => {
  it("version is 2.30.0 in code and package.json", () => {
    expect(CONTRACTS_VERSION).toBe("2.30.0");
    expect((readJson("package.json") as { version: string }).version).toBe("2.30.0");
  });

  it("is one Clinic entry: Launch-locked, scopes global market org, no dependency, gate W104-DSITE only, Clinic whenOff and gate text", () => {
    const rows = cat.flags.filter((f) => f.key === KEY);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({ key: KEY, product: "kiorly-clinic", scopes: ["global", "market", "org"], class: "Launch-locked", whenOff: WHEN_OFF, dependsOn: [], launchLocked: true, gate: GATE_TEXT, gateIds: [GATE], keyPattern: false });
    expect(FLAG_CATALOGUE.find((f) => f.key === KEY)).toMatchObject({ launchLocked: true, gateIds: [GATE] });
    expect(FLAG_KEYS).toContain(KEY);
    expect((FLAGS as Record<string, string>).CLINIC_DIRECT_SITE_API_V1).toBe(KEY);
  });

  it("no other flag names gate W104-DSITE", () => {
    expect(cat.flags.filter((f) => ((f.gateIds as string[] | undefined) ?? []).includes(GATE)).map((f) => f.key)).toEqual([KEY]);
  });

  it("code defaults mark it launch-locked, so evaluation with no snapshot fails closed", () => {
    expect(CATALOGUE_CODE_DEFAULTS[KEY]).toEqual({ launchLocked: true, dependsOn: [] });
  });

  it("is OFF everywhere until a snapshot carries the recorded gate", () => {
    for (const ctx of CTX) {
      expect(evaluateFlag(null, KEY, ctx), JSON.stringify(ctx)).toEqual({ key: KEY, enabled: false, reason: "no_snapshot_launch_locked", scope: "global" });
      expect(evaluateFlag(snap(), KEY, ctx), JSON.stringify(ctx)).toEqual({ key: KEY, enabled: false, reason: "no_snapshot_launch_locked", scope: "global" });
      expect(evaluateFlag(snap({}), KEY, ctx), JSON.stringify(ctx)).toEqual({ key: KEY, enabled: false, reason: "awaiting_gate", scope: "global" });
    }
  });

  it("with the gate recorded in the snapshot, any OFF still wins", () => {
    expect(evaluateFlag(snap({ gateSatisfied: true }), KEY, { market: "EG", orgId: "org_a" })).toEqual({ key: KEY, enabled: true, reason: "default" });
    expect(evaluateFlag(snap({ gateSatisfied: true, values: { orgs: { org_b: "OFF" } } }), KEY, { market: "SA", orgId: "org_b" })).toMatchObject({ enabled: false, reason: "org_off", scope: "org" });
    expect(evaluateFlag(snap({ gateSatisfied: true, values: { markets: { EG: "OFF" } } }), KEY, { market: "eg", orgId: "org_a" })).toMatchObject({ enabled: false, reason: "market_off", scope: "market" });
    expect(evaluateFlag(snap({ gateSatisfied: true, values: { global: "OFF" } }), KEY, {})).toMatchObject({ enabled: false, reason: "global_off", scope: "global" });
  });

  it("additive only: the 2.29.0 entries are unchanged and the catalogue gains exactly this key", () => {
    expect(cat.flags).toHaveLength(BASELINE.flags + 1);
    expect(cat.flags.filter((f) => f.launchLocked)).toHaveLength(BASELINE.launchLocked + 1);
    expect(digest(cat.flags.filter((f) => f.key !== KEY))).toBe(BASELINE.digest);
  });

  it("the catalogue carries no gate evidence for any flag", () => {
    for (const f of cat.flags) for (const k of ["gateSatisfied", "evidence", "approvedOn", "approver", "documentUrl", "approvalTicketId"]) expect(f, `${f.key} ${k}`).not.toHaveProperty(k);
  });
});
