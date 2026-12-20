import { describe, expect, it } from "vitest";
import {
  CONTRACTS_VERSION, DENTAL_PROCEDURE_CATEGORIES, DENTAL_TOOTH_SCOPES, RADLEX_LICENCE_URL, REFERENCE_CATALOGUE_KINDS, REFERENCE_LICENCE_CODES, isValidDentalProcedureCode,
  signReferenceFeedPage, validateReferenceFeedPage, verifyReferenceFeedPage, type ReferenceDentalProcedurePayload, type ReferenceFeedPage, type ReferenceRadiologyProcedurePayload,
} from "../src/index.js";
import { readJson } from "./helpers.js";

const spec = readJson("openapi/kiorly-reference-catalogue.v1.openapi.json");
const page = (kind: ReferenceFeedPage["kind"], payload: ReferenceFeedPage["items"][number]["payload"], code: string): Omit<ReferenceFeedPage, "signature"> => ({
  contract: "kiorly.reference-feed.v1", kind, since: 0, snapshotSeq: 1, nextAfter: null, generatedAt: "2026-12-04T10:00:00.000Z",
  catalogue: { kind, name: "TEST catalogue", nameAr: null, licenceCode: "TEST_FIXTURE", attributionText: "TEST", exportAllowed: false, snapshotSeq: 1, asOf: "2026-12-04", sourceName: "TEST", sourceVersion: null, itemCount: 1 },
  items: [{ itemKey: code, version: 1, status: "ACTIVE", code, nameEn: "TEST item", nameAr: null, snapshotSeq: 1, effectiveFrom: "2026-12-04T10:00:00.000Z", source: { name: "TEST", asOf: "2026-12-04", licenceCode: "TEST_FIXTURE", sourceVersion: null }, payload }],
});

describe("reference catalogue kinds 1.70.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("the two new kinds are appended; the existing kinds keep their place", () => {
    expect(REFERENCE_CATALOGUE_KINDS).toEqual(["DRUG_EG", "LAB_LOINC", "RAD_LOINC_PLAYBOOK", "DENTAL_PROCEDURE_CURATED"]);
    expect(spec.components.schemas.ReferenceCatalogueKind.enum).toEqual([...REFERENCE_CATALOGUE_KINDS]);
    expect(spec.components.schemas.ReferenceLicenceCode.enum).toEqual([...REFERENCE_LICENCE_CODES]);
    expect(REFERENCE_LICENCE_CODES).toEqual(expect.arrayContaining(["LOINC_RADLEX_LICENCE", "KIORLY_CURATED", "LOINC_LICENCE", "TEST_FIXTURE"]));
    expect(RADLEX_LICENCE_URL).toMatch(/^https:\/\/www\.rsna\.org\//);
  });
  it("a Radiology Playbook page validates and is signed like every feed page", () => {
    const payload: ReferenceRadiologyProcedurePayload = { loincNum: "TEST-RAD-1", longCommonName: "TEST imaging procedure", rpid: "TEST-RPID", modality: "CT", anatomicRegion: "TEST" };
    const signed = signReferenceFeedPage("secret-secret-secret-secret-1", page("RAD_LOINC_PLAYBOOK", payload, "TEST-RAD-1"));
    expect(validateReferenceFeedPage(signed)).toEqual([]);
    expect(verifyReferenceFeedPage("secret-secret-secret-secret-1", signed)).toBe(true);
  });
  it("a curated dental page validates; the code shape, categories and tooth scopes are fixed", () => {
    const payload: ReferenceDentalProcedurePayload = { procedureCode: "KXD-0101", nameEn: "TEST procedure", nameAr: "إجراء تجريبي", category: "RESTORATIVE", toothScope: "SURFACE", surfacesRequired: true };
    expect(validateReferenceFeedPage(signReferenceFeedPage("secret-secret-secret-secret-1", page("DENTAL_PROCEDURE_CURATED", payload, "KXD-0101")))).toEqual([]);
    expect(isValidDentalProcedureCode("KXD-0101")).toBe(true);
    for (const bad of ["D2140", "KXD-101", "kxd-0101", "KXD-01010", ""]) expect(isValidDentalProcedureCode(bad), bad).toBe(false);
    expect(DENTAL_PROCEDURE_CATEGORIES).toContain("ORAL_SURGERY");
    expect(DENTAL_TOOTH_SCOPES).toEqual(["MOUTH", "ARCH", "QUADRANT", "SEXTANT", "TOOTH", "SURFACE", "ROOT", "NONE"]);
  });
  it("an unknown kind is still refused", () => {
    expect(validateReferenceFeedPage({ ...page("LAB_LOINC", { loincNum: "TEST-1", longCommonName: "TEST" }, "TEST-1"), kind: "DENTAL_CDT" }).length).toBeGreaterThan(0);
  });
});
