import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  damPublicDeliveryEligible,
  damPublicDeliveryPath,
  damPublicImageSrcAllowed,
  damResolvePublicDeliveryUrl,
} from "../src/cms-delivery-rules.js";

const src = readFileSync(new URL("../src/cms-delivery-rules.ts", import.meta.url), "utf8");
const clean = { scanStatus: "CLEAN", status: "ACTIVE", clinicalAttachment: false, assetId: "cmsa_synth01", version: 2 };

describe("kc:cms-delivery-rules@1", () => {
  it("a CLEAN ACTIVE non-clinical asset is eligible", () => {
    expect(damPublicDeliveryEligible(clean)).toBe(true);
  });

  it("negative fixture: clinical, non-CLEAN and non-ACTIVE assets are ineligible", () => {
    expect(damPublicDeliveryEligible({ ...clean, clinicalAttachment: true })).toBe(false);
    expect(damPublicDeliveryEligible({ ...clean, clinicalAttachment: "true" })).toBe(false);
    expect(damPublicDeliveryEligible({ ...clean, scanStatus: "QUARANTINE" })).toBe(false);
    expect(damPublicDeliveryEligible({ ...clean, scanStatus: "PENDING" })).toBe(false);
    expect(damPublicDeliveryEligible({ ...clean, status: "ARCHIVED" })).toBe(false);
    expect(damPublicDeliveryEligible({ ...clean, status: "DRAFT" })).toBe(false);
  });

  it("Admin silence and age are not inputs: an eligible asset stays eligible with no heartbeat field", () => {
    const aged = { ...clean, adminSilent: true, ageSeconds: 86_400, maxAge: 60 };
    expect(damPublicDeliveryEligible(aged)).toBe(true);
    expect(damResolvePublicDeliveryUrl(aged)).toBe("/api/v1/public/cms-dam/cmsa_synth01/v/2");
  });

  it("mints a relative path when publicBaseUrl is empty, and prefixes the caller-supplied base", () => {
    expect(damResolvePublicDeliveryUrl({ ...clean, publicBaseUrl: "" })).toBe("/api/v1/public/cms-dam/cmsa_synth01/v/2");
    expect(damResolvePublicDeliveryUrl({ ...clean, publicBaseUrl: "https://cdn.example.test/" })).toBe("https://cdn.example.test/api/v1/public/cms-dam/cmsa_synth01/v/2");
    expect(damPublicDeliveryPath("cmsa_synth01", 2)).toBe("/api/v1/public/cms-dam/cmsa_synth01/v/2");
  });

  it("negative fixture: an ineligible asset mints no URL, and a non-DAM id is refused", () => {
    expect(damResolvePublicDeliveryUrl({ ...clean, scanStatus: "INFECTED" })).toBeNull();
    expect(damResolvePublicDeliveryUrl({ ...clean, assetId: "not-a-dam-id" })).toBeNull();
    expect(damResolvePublicDeliveryUrl({ ...clean, clinicalAttachment: 1 })).toBeNull();
  });

  it("allows only a DAM public path or an http(s) URL whose path is that prefix", () => {
    expect(damPublicImageSrcAllowed("/api/v1/public/cms-dam/cmsa_synth01/v/2")).toBe(true);
    expect(damPublicImageSrcAllowed("https://cdn.example.test/api/v1/public/cms-dam/cmsa_synth01/v/2")).toBe(true);
    expect(damPublicImageSrcAllowed("javascript:alert(1)")).toBe(false);
    expect(damPublicImageSrcAllowed("https://evil.example.test/other")).toBe(false);
    expect(damPublicImageSrcAllowed(1)).toBe(false);
    expect(damPublicImageSrcAllowed("/api/v1/public/cms-dam/cmsa_synth01/file")).toBe(false);
  });

  it("the source reads no env and no clock, and does not claim a revoke took effect", () => {
    expect(src).not.toMatch(/process\.env/);
    expect(src).not.toMatch(/Date\.now|new Date\(/);
    expect(src).not.toMatch(/CMS_DAM_CDN_BASE_URL|PUBLIC_BASE_URL/);
    expect(src.toLowerCase()).not.toMatch(/revoke-effective|revoke effective|cdn purge/);
  });
});
