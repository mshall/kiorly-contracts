import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CONTROL_CENTER_EMERGENCY_GATES,
  CONTROL_CENTER_EMERGENCY_UNGATED,
  REQUIRED_CC_DOMAINS,
  SEC02_RESIDUAL_GAPS,
  assertDomainCoverage,
  emergencyGateForRequest,
  emergencyGateForRouteKey,
  emergencyGatesFor,
} from "../src/admin-route-registry.js";
import * as registry from "../src/admin-route-registry.js";

const src = readFileSync(new URL("../src/admin-route-registry.ts", import.meta.url), "utf8");

describe("kc:admin-route-registry@1", () => {
  it("reports a required domain that has neither a route nor a residual gap", () => {
    const missing = assertDomainCoverage([{ domain: "providers" }]);
    expect(missing.some((m) => m.startsWith("domain finance:"))).toBe(true);
    expect(missing.some((m) => m.includes("subscriptions"))).toBe(false);
  });

  it("negative fixture: dropping a residual gap makes the coverage assertion fail that domain", () => {
    const gapped = new Set(SEC02_RESIDUAL_GAPS.map((g) => g.domain));
    expect(gapped.has("branches")).toBe(true);
    const covered = REQUIRED_CC_DOMAINS.filter((d) => !gapped.has(d)).map((domain) => ({ domain }));
    expect(assertDomainCoverage(covered)).toEqual([]);
    const weakened = covered.filter((o) => o.domain !== "finance");
    expect(assertDomainCoverage(weakened).join("\n")).toMatch(/domain finance: no routes and no residual gap/);
  });

  it("every residual gap carries a reason and a deny policy", () => {
    expect(SEC02_RESIDUAL_GAPS).toHaveLength(3);
    for (const g of SEC02_RESIDUAL_GAPS) {
      expect(g.reason.length).toBeGreaterThan(0);
      expect(g.denyPolicy.length).toBeGreaterThan(0);
    }
  });

  it("looks up a gated route key and ignores an api/v1 prefix on a concrete path", () => {
    expect(emergencyGateForRouteKey("POST admin/payments/refund")?.category).toBe("refund_execution");
    expect(emergencyGateForRouteKey(undefined)).toBeNull();
    expect(emergencyGateForRequest("POST", "api/v1/admin/payments/refunds/rf_1/retry")?.category).toBe("refund_execution");
  });

  it("negative fixture: the literal refund route is not captured by a parameterised sibling", () => {
    const gate = emergencyGateForRequest("post", "admin/payments/refund");
    expect(gate?.route).toBe("POST admin/payments/refund");
    expect(gate?.route).not.toMatch(/:paymentId/);
  });

  it("an ungated route that ends exposure has no emergency gate", () => {
    expect(CONTROL_CENTER_EMERGENCY_UNGATED.some((r) => r.route === "POST admin/internal/staff/:id/offboard")).toBe(true);
    expect(emergencyGateForRouteKey("POST admin/internal/staff/:id/offboard")).toBeNull();
  });

  it("catalogue entries are unique and financial mutations are listed", () => {
    const routes = CONTROL_CENTER_EMERGENCY_GATES.map((g) => g.route);
    expect(new Set(routes).size).toBe(routes.length);
    expect(emergencyGatesFor("financialMutations").length).toBeGreaterThan(0);
    expect(emergencyGatesFor("elevation").every((g) => g.capability === "elevation")).toBe(true);
  });

  it("does not export or implement the env-reading denial, and the source reads no env, clock or filesystem", () => {
    expect("emergencyGateDenial" in registry).toBe(false);
    expect(src).not.toMatch(/process\.env/);
    expect(src).not.toMatch(/Date\.now|new Date\(/);
    expect(src).not.toMatch(/from ["']node:fs["']/);
    expect(src).not.toMatch(/export function emergencyGateDenial/);
  });
});
