import { describe, expect, it } from "vitest";
import { CONTRACTS_VERSION, FLAG_CATALOGUE, FLAGS, SAFETY_NEVER_FLAGS } from "../src/index.js";

const PRODUCT = "kiorly-aesthetics";
const ON_KEYS = [
  "aesthetics.enabled", "aesthetics.capture_guidance", "aesthetics.simulation_illustrative",
  "aesthetics.procedure.rhinoplasty", "aesthetics.procedure.chin_augmentation", "aesthetics.premium_models",
  "aesthetics.consent_media", "aesthetics.preview.live_face_canvas", "aesthetics.preview.render_assets",
  "aesthetics.preview.report", "aesthetics.preview.browser_compute",
];
const SENTENCE = "Default ON is not clinical validation or public activation; the disclosure gate still blocks PRODUCTION surfaces; outcome prediction stays disabled.";
const entries = FLAG_CATALOGUE.filter((f) => f.product === PRODUCT);

describe("contracts 2.4.0: new product flag keys", () => {
  it("is version 2.4.0 and registers exactly the 12 keys", () => {
    const [major, minor] = CONTRACTS_VERSION.split(".").map(Number);
    expect(major > 2 || (major === 2 && minor >= 4)).toBe(true); // 2.4.0 added these keys; later minors keep them
    expect(entries.map((f) => f.key).sort()).toEqual([...ON_KEYS, "aesthetics.outcome_prediction"].sort());
  });

  it("every feature key is default ON: not launch-locked, no gate", () => {
    for (const k of ON_KEYS) {
      const f = entries.find((e) => e.key === k)!;
      expect(f.launchLocked, k).toBe(false);
      expect(f.gate, k).toBeNull();
      expect(["Module", "Commercial"], k).toContain(f.class);
      expect(f.scopes).toEqual(["global", "market", "org"]);
    }
    expect(entries.find((e) => e.key === "aesthetics.premium_models")!.class).toBe("Commercial");
  });

  it("outcome prediction stays launch-locked with a gate (OFF until recorded)", () => {
    const f = entries.find((e) => e.key === "aesthetics.outcome_prediction")!;
    expect(f.class).toBe("Launch-locked");
    expect(f.launchLocked).toBe(true);
    expect(f.gate).toBeTruthy();
    expect(f.gateIds).toEqual(["aesthetics-outcome-prediction-validation"]);
  });

  it("every entry keeps the not-validation, not-activation sentence", () => {
    for (const f of entries) expect(f.note, f.key).toContain(SENTENCE);
  });

  it("typed constants exist and no key hits a safety-never token (ADR-025)", () => {
    expect(FLAGS.AESTHETICS_ENABLED).toBe("aesthetics.enabled");
    expect(FLAGS.AESTHETICS_OUTCOME_PREDICTION).toBe("aesthetics.outcome_prediction");
    for (const f of entries) for (const s of SAFETY_NEVER_FLAGS) for (const t of s.forbiddenKeyTokens) expect(f.key.includes(t), `${f.key} ~ ${s.id}:${t}`).toBe(false);
  });

  it("only catalogues capability flags: no safety, kill-switch or readiness rows", () => {
    for (const f of entries) {
      expect(f.key).not.toMatch(/kill_switch|validated_claims|public_before_after|\.market\./);
    }
  });
});
