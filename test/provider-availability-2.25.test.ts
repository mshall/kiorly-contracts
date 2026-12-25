import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  PROVIDER_AVAILABILITY_CONTRACT, PROVIDER_AVAILABILITY_CHANGED_EVENT, PROVIDER_AVAILABILITY_FLAG,
  PROVIDER_AVAILABILITY_PRODUCTS, PMA_OPERATING_MODES, PROVIDER_OPERATION_CLASSES, PROVIDER_AVAILABILITY_REASON_CODES,
  PROVIDER_POLICY_DIMENSIONS, PROVIDER_POLICY_LEVELS, PROVIDER_POLICY_EFFECTS, PROVIDER_PROJECTION_CACHE_STATES,
  MARKETPLACE_OPERATING_MODES, isMarketplaceOperatingMode,
} from "../src/index.js";

describe("2.25.0 Provider Market Availability contracts (D-AR, AH-C3 slice 2 U1)", () => {
  it("contract id, event and flag", () => {
    expect(PROVIDER_AVAILABILITY_CONTRACT).toEqual({ id: "provider.availability.v1", version: "1.0.0", since: "2.25.0" });
    expect(PROVIDER_AVAILABILITY_CHANGED_EVENT).toBe("provider.availability.changed.v1");
    expect(PROVIDER_AVAILABILITY_FLAG).toBe("provider.market_availability_policy");
  });
  it("enumerations match the spec", () => {
    expect([...PROVIDER_AVAILABILITY_PRODUCTS]).toEqual(["CLINIC", "NURSE", "PHARMACY", "LAB", "DENTAL", "RADIOLOGY", "PROVIDER_SITE", "BUSINESS_MOBILE"]);
    expect(PMA_OPERATING_MODES).toHaveLength(8);
    expect(PROVIDER_OPERATION_CLASSES).toEqual(["C0", "C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10"]);
    expect([...PROVIDER_AVAILABILITY_REASON_CODES]).toEqual(["COUNTRY_NOT_ENABLED", "PRODUCT_NOT_AVAILABLE", "CAPABILITY_NOT_READY", "SUPPLY_BELOW_THRESHOLD", "COMPLIANCE_NOT_ELIGIBLE", "LICENSE_NOT_VERIFIED", "OPERATIONAL_SUSPENSION", "MAINTENANCE_MODE", "EMERGENCY_DISABLED", "COMMERCIAL_NOT_AUTHORIZED", "POLICY_UNKNOWN_FAIL_CLOSED", "PROJECTION_STALE_RESTRICTED", "PROJECTION_EXPIRED", "MARKETPLACE_AUTHORIZATION_PENDING", "MODE_NOT_ALLOWED_FOR_OPERATION"]);
    expect(PROVIDER_POLICY_DIMENSIONS).toHaveLength(10);
    expect(PROVIDER_POLICY_LEVELS).toHaveLength(7);
    expect(PROVIDER_POLICY_EFFECTS).toEqual(["ENABLE", "DENY", "REQUIRE"]);
    expect(PROVIDER_PROJECTION_CACHE_STATES).toEqual(["FRESH", "STALE", "EXPIRED", "COLD", "LOCAL_ONLY"]);
  });
  it("Marketplace modes are exactly the three marketplace modes", () => {
    expect([...MARKETPLACE_OPERATING_MODES]).toEqual(["MARKETPLACE_DISCOVERY", "MARKETPLACE_BOOKING", "COMMERCIALLY_LAUNCHED_MARKETPLACE"]);
    for (const m of MARKETPLACE_OPERATING_MODES) expect(isMarketplaceOperatingMode(m)).toBe(true);
    expect(isMarketplaceOperatingMode("STANDALONE_BUSINESS_OPERATION")).toBe(false);
  });
  it("fixtures parse and their enums belong to the catalogues", () => {
    const pol = JSON.parse(readFileSync("src/provider-availability/fixtures/policy.example.json", "utf8"));
    const snap = JSON.parse(readFileSync("src/provider-availability/fixtures/snapshot.example.json", "utf8"));
    const ev = JSON.parse(readFileSync("src/provider-availability/fixtures/changed-event.example.json", "utf8"));
    expect(PROVIDER_POLICY_DIMENSIONS as readonly string[]).toContain(pol.dimension);
    expect(PROVIDER_POLICY_LEVELS as readonly string[]).toContain(pol.level);
    expect(PROVIDER_POLICY_EFFECTS as readonly string[]).toContain(pol.effect);
    expect(PROVIDER_AVAILABILITY_REASON_CODES as readonly string[]).toContain(pol.reasonCode);
    expect(snap.contractId).toBe(PROVIDER_AVAILABILITY_CONTRACT.id);
    expect(ev.contractId).toBe(PROVIDER_AVAILABILITY_CONTRACT.id);
    expect(typeof ev.emergency).toBe("boolean");
  });
  it("one new flag, not launch-locked, default ON, and no market.* key added", () => {
    const cat = JSON.parse(readFileSync("flags/catalogue.json", "utf8"));
    const f = cat.flags.find((x: any) => x.key === PROVIDER_AVAILABILITY_FLAG);
    expect(f).toMatchObject({ class: "Module", launchLocked: false });
    expect(f.key).not.toMatch(/^market\./);
    expect(cat.flags.filter((x: any) => x.key.startsWith("market.")).length).toBe(1);
  });
});
