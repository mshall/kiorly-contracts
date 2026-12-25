import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import {
  CONTRACTS_VERSION, CONSENT_REVOKED_SCOPE_CONTRACT, CONSENT_SCOPE_HANDLE, CONSENT_SCOPES, CONSENT_SCOPE_LIMITS, isSharingBlockedByConsent, readConsentRevokedFailClosed,
  RECORDS_METADATA_CONTRACT, RECORDS_METADATA_HANDLE, RECORDS_METADATA_LIMITS, RECORDS_VAULT_KINDS, RECORDS_RELEASED_KINDS, RECORDS_VERIFY_STATUSES,
} from "../src/index.js";
import { readJson } from "./helpers.js";

const mk = (file: string, id: string) => {
  const api = readJson(file);
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  ajv.addSchema({ $id: `https://contracts.kiorly.com/openapi/${id}`, ...api });
  return { api, comp: (n: string) => ajv.compile({ $ref: `https://contracts.kiorly.com/openapi/${id}#/components/schemas/${n}` }) };
};
const C = mk("openapi/kiorly-consent-scope.v1.openapi.json", "consent-scope.v1");
const R = mk("openapi/kiorly-records-metadata.v1.openapi.json", "records-metadata.v1");
const opsOf = (api: any) => Object.values<any>(api.paths).flatMap((p) => Object.entries<any>(p));
const FORBIDDEN = ["payloadEnc", "payload", "storageKey", "sub", "kiorlyPatientId", "dependantId", "clinicId", "revokedReason", "verifyRef", "sourceEventId", "rxState"];

describe("2.19.0 consent.revoked-scope.v1 (provider handle-reads wave 5)", () => {
  it("version, contract id and handle", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$/);
    expect(CONSENT_REVOKED_SCOPE_CONTRACT).toEqual({ id: "consent.revoked-scope.v1", version: "1.0.0", since: "2.19.0" });
    expect(CONSENT_SCOPE_HANDLE).toEqual({ port: "service-handle-marketplace", key: "consentScope", read: ["isRevoked"] });
    expect([...CONSENT_SCOPES]).toEqual(["VISIT_SUMMARY", "PRESCRIPTIONS", "LAB_RESULTS", "SHARE_WITH_OTHER_CLINICS"]);
  });
  it("OpenAPI: one GET read on the signed owner handle, 503 declared, request limits match", () => {
    const ops = opsOf(C.api);
    expect(ops.map(([m, o]) => [m, o.operationId])).toEqual([["get", "consentRevokedScope"]]);
    expect(ops[0][1]["x-kiorly-port"]).toMatchObject({ port: "service-handle-marketplace", key: "consentScope", method: "isRevoked", kind: "read" });
    expect(ops[0][1]["x-kiorly-contract"]).toBe("consent.revoked-scope.v1");
    expect(ops[0][1].responses["503"]).toBeTruthy();
    expect(C.api.security).toEqual([{ signedServiceRequest: [] }]);
    const p = ops[0][1].parameters;
    expect(p.find((x: any) => x.name === "subs").schema.maxItems).toBe(CONSENT_SCOPE_LIMITS.subsMax);
    expect(p.find((x: any) => x.name === "scope").schema.enum).toEqual([...CONSENT_SCOPES]);
  });
  it("answer is a boolean, never rows; fixtures validate; extra fields are rejected", () => {
    const a = C.comp("ConsentRevokedScope");
    expect(a(readJson("fixtures/consent-revoked-scope-v1/revoked.json")), JSON.stringify(a.errors)).toBe(true);
    expect(a(readJson("fixtures/consent-revoked-scope-v1/not-revoked.json"))).toBe(true);
    expect(C.comp("OwnerError")(readJson("fixtures/consent-revoked-scope-v1/owner-unavailable.json"))).toBe(true);
    const ok = readJson("fixtures/consent-revoked-scope-v1/revoked.json");
    expect(a({ ...ok, revoked: "yes" })).toBe(false);
    expect(a({ ...ok, count: 2 }), "no count oracle").toBe(false);
    expect(a({ ...ok, rows: [] })).toBe(false);
    expect(a({ asOf: ok.asOf })).toBe(false);
  });
  describe("fail closed helper", () => {
    it("only a well-formed revoked:false answer allows sharing", () => {
      expect(isSharingBlockedByConsent({ revoked: false, asOf: "2027-01-01T00:00:00.000Z" })).toBe(false);
    });
    it("revoked, missing, malformed or error answers all block", () => {
      expect(isSharingBlockedByConsent({ revoked: true, asOf: "2027-01-01T00:00:00.000Z" })).toBe(true);
      for (const bad of [null, undefined, {}, { revoked: "false" }, { revoked: 0 }, { statusCode: 503, code: "PORT_NETWORK" }, "ok", 0]) expect(isSharingBlockedByConsent(bad as any), JSON.stringify(bad)).toBe(true);
    });
    it("readConsentRevokedFailClosed: owner down (throws or rejects) => blocked; no subs => not called, not blocked by the owner", async () => {
      let calls = 0;
      const ok = async () => { calls++; return { revoked: false, asOf: "x" }; };
      const down = async () => { throw new Error("503"); };
      expect(await readConsentRevokedFailClosed(down, { subs: ["a"], scope: "LAB_RESULTS" })).toBe(true);
      expect(await readConsentRevokedFailClosed(ok, { subs: ["a"], scope: "LAB_RESULTS" })).toBe(false);
      expect(calls).toBe(1);
      expect(await readConsentRevokedFailClosed(ok, { subs: [], scope: "LAB_RESULTS" })).toBe(false);
      expect(calls).toBe(1);
      expect(await readConsentRevokedFailClosed(ok, { subs: Array.from({ length: CONSENT_SCOPE_LIMITS.subsMax + 1 }, (_, i) => `s${i}`), scope: "LAB_RESULTS" }), "too many subs is blocked, not truncated").toBe(true);
      expect(calls).toBe(1);
    });
  });
});

describe("2.19.0 records.metadata.v1 (provider handle-reads wave 5)", () => {
  it("version, contract id, handle and closed sets", () => {
    expect(RECORDS_METADATA_CONTRACT).toEqual({ id: "records.metadata.v1", version: "1.0.0", since: "2.19.0" });
    expect(RECORDS_METADATA_HANDLE).toEqual({ port: "service-handle-marketplace", key: "recordsMetadata", read: ["describe", "labReports", "releasedDocuments", "resolveLabResult"] });
    expect([...RECORDS_VAULT_KINDS]).toEqual(["VISIT_SUMMARY", "PRESCRIPTION", "LAB_RESULT", "UPLOAD"]);
    expect([...RECORDS_RELEASED_KINDS]).toEqual(["VISIT_SUMMARY", "PRESCRIPTION", "LAB_RESULT"]);
    expect([...RECORDS_VERIFY_STATUSES]).toEqual(["VERIFIED", "UNVERIFIED", "WITHDRAWN"]);
  });
  it("OpenAPI: exactly four GET reads mapped to the handle, each declares 503", () => {
    const ops = opsOf(R.api);
    expect(ops.every(([m]) => m === "get")).toBe(true);
    expect(ops.map(([, o]) => o["x-kiorly-port"].method).sort()).toEqual([...RECORDS_METADATA_HANDLE.read].sort());
    for (const [, o] of ops) {
      expect(o["x-kiorly-port"]).toMatchObject({ port: "service-handle-marketplace", key: "recordsMetadata", kind: "read" });
      expect(o["x-kiorly-contract"]).toBe("records.metadata.v1");
      expect(o.responses["503"]).toBeTruthy();
      expect(o.parameters.find((x: any) => x.name === "sub")?.required, "every read is scoped by the patient account").toBe(true);
    }
    expect(R.api.security).toEqual([{ signedServiceRequest: [] }]);
  });
  it("fixtures validate", () => {
    for (const [schema, file] of [["RecordDescription", "describe"], ["LabReports", "lab-reports"], ["LabReports", "lab-reports-empty"], ["ReleasedDocuments", "released-documents"], ["LabResultRef", "lab-result"], ["LabResultRef", "lab-result-none"], ["OwnerError", "owner-unavailable"], ["OwnerError", "record-not-found"]] as const) {
      const v = R.comp(schema); expect(v(readJson(`fixtures/records-metadata-v1/${file}.json`)), `${file} ${JSON.stringify(v.errors)}`).toBe(true);
    }
  });
  it("NEVER exposes the encrypted payload, storage key or any account / patient / clinic reference in any response schema", () => {
    const all = JSON.stringify(Object.entries(R.api.components.schemas).filter(([k]) => k !== "OwnerError"));
    for (const f of FORBIDDEN) expect(all.includes(`"${f}"`), `response schema mentions ${f}`).toBe(false);
    for (const n of ["RecordDescription", "LabReports", "ReleasedDocuments", "LabResultRef"]) expect(R.api.components.schemas[n].additionalProperties === false || n === "LabReports" || n === "ReleasedDocuments", n).toBe(true);
    const lr = R.comp("LabReports"); const ok = readJson("fixtures/records-metadata-v1/lab-reports.json");
    expect(lr({ ...ok, items: [{ ...ok.items[0], payloadEnc: "x" }] })).toBe(false);
    expect(lr({ ...ok, items: [{ ...ok.items[0], sub: "acct" }] })).toBe(false);
    const d = R.comp("RecordDescription"); const dok = readJson("fixtures/records-metadata-v1/describe.json");
    expect(d({ ...dok, storageKey: "k" })).toBe(false);
    expect(d({ ...dok, sub: "acct" }), "no cross-patient oracle: sub is input only").toBe(false);
    expect(R.comp("ReleasedDocuments")({ items: [{ ...readJson("fixtures/records-metadata-v1/released-documents.json").items[0], clinicId: "c" }], asOf: dok.asOf ?? "2027-01-01T00:00:00.000Z" })).toBe(false);
  });
  it("mismatch, other patient, revoked and missing records all answer the same 404 (no oracle)", () => {
    const op = Object.values<any>(R.api.paths["/records/describe"])[0];
    expect(op.responses["404"]).toBeTruthy();
    expect(Object.keys(op.responses)).not.toContain("403");
    expect(readJson("fixtures/records-metadata-v1/record-not-found.json")).toMatchObject({ statusCode: 404, code: "RECORD_NOT_FOUND" });
  });
  it("request limits match the constants", () => {
    const p = (path: string, name: string) => R.api.paths[path].get.parameters.find((x: any) => x.name === name);
    expect(p("/records/lab-reports", "orderRefs").schema.maxItems).toBe(RECORDS_METADATA_LIMITS.orderRefsMax);
    expect(R.api.components.schemas.LabReports.properties.items.maxItems).toBe(RECORDS_METADATA_LIMITS.labReportsMax);
    expect(p("/records/released-documents", "limit").schema.maximum).toBe(RECORDS_METADATA_LIMITS.releasedMax);
    expect(R.api.components.schemas.ReleasedDocuments.properties.items.maxItems).toBe(RECORDS_METADATA_LIMITS.releasedMax);
    expect(p("/records/released-documents", "kinds").schema.items.enum).toEqual([...RECORDS_RELEASED_KINDS]);
    expect(R.api.components.schemas.LabReportItem.properties.verifyStatus.enum).toEqual([...RECORDS_VERIFY_STATUSES, null]);
  });
  it("is additive: no event, earlier OpenAPI files untouched", () => {
    const idx = readJson("events/index.json") as { events: { type: string }[] };
    expect(idx.events.some((e) => /^(records|consent)\.(metadata|revoked)/.test(e.type))).toBe(false);
    expect(Object.keys(readJson("openapi/kiorly-reviews-public.v1.openapi.json").paths).sort()).toEqual(["/reviews/org-feedback", "/reviews/public-summary"]);
  });
});
