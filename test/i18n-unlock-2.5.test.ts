import { describe, expect, it } from "vitest";
import { FLAG_CATALOGUE } from "../src/index.js";
import { DEFAULT_SUPPORT, I18N_LANGUAGE_FLAGS, isEligible, localeSupportFromFlags, pickText, selectableLocales } from "../src/i18n/index.js";

// Contracts 2.5.0: the language switches are default ON, but the review rules for critical copy do not move.
describe("2.5.0 four languages on by default, critical copy rules unchanged", () => {
  it("both switches are Module and not launch-locked", () => {
    for (const key of Object.values(I18N_LANGUAGE_FLAGS)) {
      const f = FLAG_CATALOGUE.find((x) => x.key === key)!;
      expect(f.class).toBe("Module");
      expect(f.launchLocked).toBe(false);
    }
  });
  it("all four languages selectable when both flags are on; messaging and indexing stay off", () => {
    const s = localeSupportFromFlags(() => true);
    expect(selectableLocales(undefined, s)).toEqual(["ar", "en", "fr", "es"]);
    expect(s.fr).toMatchObject({ selectable: true, messaging: false, indexable: false });
    expect(s.es).toMatchObject({ selectable: true, messaging: false, indexable: false });
  });
  it("a failing evaluator still fails closed to ar and en", () => {
    expect(localeSupportFromFlags(() => { throw new Error("down"); })).toEqual(DEFAULT_SUPPORT);
  });
  it("machine drafts are never eligible for clinical, consent, financial or legal copy", () => {
    for (const d of ["clinical", "consent", "financial", "legal"] as const) {
      expect(isEligible("MACHINE_DRAFT", d)).toBe(false);
      expect(isEligible("HUMAN_REVIEWED", d)).toBe(false);
      expect(isEligible("NATIVE_CRITICAL_APPROVED", d)).toBe(true);
    }
    expect(isEligible("MACHINE_DRAFT", "ui")).toBe(true);
  });
  it("critical copy in fr or es degrades to the approved source text while it is a draft", () => {
    for (const lang of ["fr", "es"] as const) {
      for (const d of ["clinical", "consent", "financial", "legal"] as const) {
        const r = pickText({ [lang]: { text: "draft", review: "MACHINE_DRAFT" }, en: { text: "approved", review: "SOURCE_APPROVED" } }, lang, d);
        expect(r.found).toBe(true);
        if (r.found) {
          expect(r.text).toBe("approved");
          expect(r.degraded).toBe(true);
        }
      }
    }
  });
});
