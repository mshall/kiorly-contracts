import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION } from "../src/index.js";

// 1.57.0 (wave 2, wc-patient): the patient-side reads of the verticals API fragment. Additive to 1.56.0; organisation-local patient keys only.
const api = JSON.parse(readFileSync(new URL("../openapi/kiorly-verticals.v1.openapi.json", import.meta.url), "utf8"));
const NEW: Record<string, [string, string, string]> = {
  "/providers": ["get", "verticalListProviders", "<vertical>.online_booking"],
  "/services": ["get", "verticalListServices", "<vertical>.online_booking"],
  "/slots": ["get", "verticalListSlots", "<vertical>.online_booking"],
  "/patients/{patientRef}/forms-due": ["get", "verticalFormsDue", "<vertical>.digital_forms"],
  "/patients/{patientRef}/plans": ["get", "verticalPatientPlans", "kiorly.patient_plan_acceptance"],
  "/patients/{patientRef}/programmes": ["get", "verticalPatientProgrammes", "clinic.physio_hep_app"],
  "/programmes/{programmeRef}/adherence": ["post", "verticalLogAdherence", "clinic.physio_hep_app"],
  "/patients/{patientRef}/family-view": ["get", "verticalFamilyView", "nurse.family_portal"],
};
const walk = (o: unknown, f: (k: string, v: unknown) => void): void => { if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { f(k, v); walk(v, f); } };

describe("1.57.0 verticals patient-side reads", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); expect(api.info.version).toMatch(/^0\.[234]\.0$/); }); // 0.4.0: the 1.67.0 ratings callback // 0.3.0 adds the 1.63.0 survey callback
  it("every new route exists with its operation id, draft status, flag, organisation header and 403", () => {
    for (const [path, [m, id, flag]] of Object.entries(NEW)) {
      const o = api.paths[path]?.[m];
      expect(o, path).toBeTruthy();
      expect(o).toMatchObject({ operationId: id, "x-status": "draft", "x-contracts": "1.57.0", "x-flag": flag });
      expect(o.responses["403"]).toBeTruthy();
      expect(o.parameters.find((p: { name: string }) => p.name === "X-Kiorly-Org-Ref")?.required ?? false, path).toBe(path !== "/providers"); // /providers lists organisations, so it names none
      if (path.includes("{patientRef}")) expect(o.parameters.find((p: { name: string; in: string }) => p.name === "patientRef" && p.in === "path")).toBeTruthy();
    }
  });
  it("1.56.0 routes keep their shape; the organisation header is only an optional addition there", () => {
    for (const p of ["/holds", "/holds/{holdId}/confirm", "/holds/{holdId}", "/forms/templates/{templateRef}", "/forms/templates/{templateRef}/submissions", "/plans/{planRef}/acceptance", "/insurance/eligibility", "/insurance/claims/{claimId}"]) {
      for (const [, o] of Object.entries<any>(api.paths[p])) {
        expect(o["x-phase"]).toBe("wave-1");
        expect(o.parameters.find((x: { name: string }) => x.name === "X-Kiorly-Org-Ref").required).toBe(false);
      }
    }
    expect(api.paths["/holds"].post.requestBody.content["application/json"].schema.required).toEqual(["holdRef", "product", "orgRef", "serviceRef", "startsAt", "endsAt", "channel"]);
  });
  it("no patient identity or clinical field anywhere in the new schemas; the family view is limited to what a grant covers", () => {
    const S = api.components.schemas;
    const bad: string[] = [];
    for (const n of ["Provider", "Service", "Slot", "ScorePoint", "FormDue", "EstimateLine", "PlanView", "Exercise", "Programme", "FamilyView"]) walk(S[n], (k, v) => {
      if (k === "properties" && v && typeof v === "object") for (const f of Object.keys(v)) if (/phone|email|address|national|diagnos|medication|allerg|result|dob|birth|patientName|gender/i.test(f)) bad.push(`${n}.${f}`);
    });
    expect(bad).toEqual([]);
    expect(Object.keys(S.FamilyView.properties).sort()).toEqual(["carePlan", "invoices", "schedule", "visitSummaries"]);
    expect(api.paths["/patients/{patientRef}/family-view"].get.parameters.find((p: { name: string }) => p.name === "grantRef").required).toBe(true);
    expect(S.PlanView.properties.estimateSha256.pattern).toBe("^[a-f0-9]{64}$");
    expect(S.Service.properties.priceMinor.type).toEqual(["integer", "null"]); // never invented: null when the provider shows no price
    expect(S.Service.properties.depositMinor.description).toMatch(/never charged/);
  });
  it("adherence ticks are idempotent and bounded", () => {
    const o = api.paths["/programmes/{programmeRef}/adherence"].post;
    expect(o.parameters.find((p: { name: string }) => p.name === "Idempotency-Key").required).toBe(true);
    const b = o.requestBody.content["application/json"].schema;
    expect(b.required).toEqual(["patientRef", "date", "exerciseRef", "done", "tickRef"]);
    expect(b.properties.done).toMatchObject({ minimum: 1, maximum: 10 });
  });
});
