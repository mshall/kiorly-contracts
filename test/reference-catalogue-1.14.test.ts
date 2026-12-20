import { describe, expect, it } from "vitest";
import {
  CONTRACTS_VERSION, LOINC_REQUIRED_NOTICE, REFERENCE_CATALOGUE_KINDS, REFERENCE_FEED_PATH, isValidGtin, isValidLoincNum, normaliseSearchText, signReferenceFeedPage,
  validateReferenceFeedPage, verifyReferenceFeedPage, type ReferenceFeedPage,
} from "../src/index.js";
import { readJson } from "./helpers.js";

const spec = readJson("openapi/kiorly-reference-catalogue.v1.openapi.json");
const page = (over: Partial<ReferenceFeedPage> = {}): Omit<ReferenceFeedPage, "signature"> => ({
  contract: "kiorly.reference-feed.v1", kind: "LAB_LOINC", since: 0, snapshotSeq: 1, nextAfter: null, generatedAt: "2026-11-28T10:00:00.000Z",
  catalogue: { kind: "LAB_LOINC", name: "TEST catalogue", nameAr: null, licenceCode: "TEST_FIXTURE", attributionText: "TEST", exportAllowed: false, snapshotSeq: 1, asOf: "2026-11-28", sourceName: "TEST", sourceVersion: null, itemCount: 1 },
  items: [{ itemKey: "TEST-1", version: 1, status: "ACTIVE", code: "TEST-1", nameEn: "TEST item", nameAr: null, snapshotSeq: 1, effectiveFrom: "2026-11-28T10:00:00.000Z", source: { name: "TEST", asOf: "2026-11-28", licenceCode: "TEST_FIXTURE", sourceVersion: null }, payload: { loincNum: "TEST-1", longCommonName: "TEST item" } }],
  ...over,
});

describe("reference catalogue contract 1.14.0 (additive)", () => {
  it("version, kinds and path", () => {
    expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/);
    expect(REFERENCE_CATALOGUE_KINDS.slice(0, 2)).toEqual(["DRUG_EG", "LAB_LOINC"]); // 1.70.0 appends RAD_LOINC_PLAYBOOK and DENTAL_PROCEDURE_CURATED
    expect(REFERENCE_FEED_PATH).toBe("/api/v1/reference/v1");
    expect(spec.paths["/reference/v1/{kind}/snapshot"].get.operationId).toBe("getReferenceSnapshotPage");
  });
  it("the LOINC notice is the licence wording and names the licence URL", () => {
    expect(LOINC_REQUIRED_NOTICE.startsWith("This material contains content from LOINC (http://loinc.org).")).toBe(true);
    expect(LOINC_REQUIRED_NOTICE).toContain("http://loinc.org/license");
    expect(LOINC_REQUIRED_NOTICE).toContain("registered United States trademark of Regenstrief Institute, Inc.");
  });
  it("a signed page verifies, any change breaks it, a wrong secret fails", () => {
    const signed = signReferenceFeedPage("secret-secret-secret-secret-1", page());
    expect(validateReferenceFeedPage(signed)).toEqual([]);
    expect(verifyReferenceFeedPage("secret-secret-secret-secret-1", signed)).toBe(true);
    expect(verifyReferenceFeedPage("another-secret-another-secret-2", signed)).toBe(false);
    const tampered = structuredClone(signed); tampered.items[0]!.nameEn = "TEST changed";
    expect(verifyReferenceFeedPage("secret-secret-secret-secret-1", tampered)).toBe(false);
    const unsigned = { ...signed } as Partial<ReferenceFeedPage>; delete unsigned.signature;
    expect(verifyReferenceFeedPage("secret-secret-secret-secret-1", unsigned as ReferenceFeedPage)).toBe(false);
  });
  it("the schema rejects an unknown kind, a missing source and an extra field", () => {
    expect(validateReferenceFeedPage({ ...page(), kind: "OTHER" }).length).toBeGreaterThan(0);
    const noSource = page(); delete (noSource.items[0] as Partial<(typeof noSource.items)[0]>).source;
    expect(validateReferenceFeedPage(noSource).length).toBeGreaterThan(0);
    expect(validateReferenceFeedPage({ ...page(), extra: 1 }).length).toBeGreaterThan(0);
  });
  it("Arabic search normalisation", () => {
    expect(normaliseSearchText("أَحْمَد")).toBe("احمد");
    expect(normaliseSearchText("مُسَكِّن  ١٢٣")).toBe("مسكن 123");
    expect(normaliseSearchText("ـمدرسة")).toBe(normaliseSearchText("مدرسه"));
    expect(normaliseSearchText("Test-Name (500 mg)")).toBe("test name 500 mg");
    expect(normaliseSearchText(null)).toBe("");
  });
  it("GTIN and LOINC check digits", () => {
    expect(isValidGtin("4006381333931")).toBe(true);
    expect(isValidGtin("4006381333932")).toBe(false);
    expect(isValidGtin("123")).toBe(false);
    expect(isValidLoincNum("2345-7")).toBe(true);
    expect(isValidLoincNum("2345-8")).toBe(false);
    expect(isValidLoincNum("11376-1")).toBe(true);
    expect(isValidLoincNum("abc")).toBe(false);
  });
});
