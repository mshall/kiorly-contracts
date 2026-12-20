import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent, FLAG_KEYS } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const EVENTS = ["ResultReviewed", "RecallInstructionIssued", "PrescriptionClarificationRequested", "PrescriptionClarificationAnswered"];

describe("Depth Master section 06 events 1.87.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(87|88|89|9\d)\.\d+$/); });
  it("each example validates and loses validity when a required field is removed", () => {
    for (const t of EVENTS) {
      const ex = json(`events/examples/${t}.example.json`);
      expect(validateEvent(t, ex).valid, t).toBe(true);
      for (const k of json(`events/${t}.schema.json`).properties.data.required) {
        const { [k]: _o, ...rest } = ex.data;
        expect(validateEvent(t, { ...ex, data: rest }).valid, `${t} without ${k}`).toBe(false);
      }
    }
  });
  it("codes are closed lists and no event carries free text, names or values", () => {
    const rr = json("events/examples/ResultReviewed.example.json");
    expect(validateEvent("ResultReviewed", { ...rr, data: { ...rr.data, outcomeCode: "looks fine to me" } }).valid).toBe(false);
    const ri = json("events/examples/RecallInstructionIssued.example.json");
    expect(validateEvent("RecallInstructionIssued", { ...ri, data: { ...ri.data, kind: "MISSED_VISIT" } }).valid).toBe(false);
    expect(validateEvent("RecallInstructionIssued", { ...ri, data: { ...ri.data, approvalRef: "x" } }).valid).toBe(false);
    for (const t of EVENTS) {
      const keys = Object.keys(json(`events/${t}.schema.json`).properties.data.properties);
      for (const bad of ["note", "comment", "text", "message", "name", "values", "result", "drug", "medicine"]) expect(keys, `${t} ${bad}`).not.toContain(bad);
    }
  });
  it("flags are launch-locked and exist", () => {
    for (const k of ["clinic.continuity_events", "lab.continuity_events", "pharmacy.rx_clarification", "clinic.rx_clarification"]) {
      expect(FLAG_KEYS).toContain(k);
      expect(json("flags/catalogue.json").flags.find((f: any) => f.key === k).launchLocked).toBe(true);
    }
  });
});
