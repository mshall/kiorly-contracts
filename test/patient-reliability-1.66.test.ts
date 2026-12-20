import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE } from "../src/index.js";

// 1.66.0 patient reliability record (founder 4 Dec 2026: providers never rate patients publicly; a private, fact-based record instead).
const api = JSON.parse(readFileSync(new URL("../openapi/kiorly-vertical-reliability.v1.openapi.json", import.meta.url), "utf8"));
const ev = JSON.parse(readFileSync(new URL("../events/VerticalVisitOutcome.schema.json", import.meta.url), "utf8"));
const index = JSON.parse(readFileSync(new URL("../events/index.json", import.meta.url), "utf8"));

describe("1.66.0 patient reliability", () => {
  it("version; three launch-locked kiorly flags gated on counsel review (law 151/2020, medical ethics)", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/);
    for (const key of ["kiorly.patient_reliability", "kiorly.valued_patient_badge", "kiorly.reliability_deposit_rule"]) {
      const f = FLAG_CATALOGUE.find((x) => x.key === key);
      expect(f).toMatchObject({ product: "kiorly", class: "Launch-locked", launchLocked: true });
      expect(String(f!.gate)).toMatch(/GREL1/);
    }
    expect(String(FLAG_CATALOGUE.find((x) => x.key === "kiorly.patient_reliability")!.gate)).toMatch(/151\/2020.*medical ethics/);
    expect(FLAG_CATALOGUE.find((x) => x.key === "kiorly.reliability_deposit_rule")).toMatchObject({ gateIds: ["GREL1", "GREL2"], dependsOn: ["kiorly.patient_reliability", "kiorly.pay_deposits"] });
  });
  it("signed, Kiorly-hosted product routes; the indicator answers facts only", () => {
    expect(api.servers).toEqual([{ url: "/api/v1/vertical" }]);
    for (const p of ["/reliability/indicator", "/reliability/excuse", "/reliability/badge", "/reliability/conduct-reports"]) {
      const o = api.paths[p].post;
      for (const h of ["X-Kiorly-Client-Key", "X-Kiorly-Timestamp", "X-Kiorly-Nonce", "X-Kiorly-Signature"]) expect(o.parameters.find((x: { name: string }) => x.name === h).required).toBe(true);
      expect(o.responses["401"] && o.responses["403"] && o.responses["404"]).toBeTruthy();
    }
    const ind = api.components.schemas.ReliabilityIndicator;
    expect(Object.keys(ind.properties).sort()).toEqual(["bookingRef", "checkedAt", "depositAdvised", "facts", "indicator", "label", "valuedPatient", "window"]);
    expect(ind.additionalProperties).toBe(false);
    expect(ind.properties.indicator.enum).toEqual(["RELIABLE", "NEW", "NOTE"]);
    expect(JSON.stringify(ind)).not.toMatch(/rating|score|diagnos|service|providerName|patientName|phone/i);
    expect(api.info.description).toMatch(/never blocks a booking and never applies to urgent or emergency visits/);
  });
  it("VerticalVisitOutcome: facts only, no patient reference or free text; registered", () => {
    const d = ev.properties.data;
    expect(Object.keys(d.properties).sort()).toEqual(["aggregateId", "aggregateType", "bookingRef", "holdId", "occurredAt", "orgRef", "outcome", "payment", "product", "urgent"]);
    expect(d.additionalProperties).toBe(false);
    expect(d.properties.outcome.enum).toEqual(["ATTENDED", "NO_SHOW", "LATE_CANCELLED"]);
    expect(index.events.find((e: { type: string }) => e.type === "VerticalVisitOutcome")).toMatchObject({ aggregateType: "VerticalBooking", status: "v2-draft" });
  });
});
