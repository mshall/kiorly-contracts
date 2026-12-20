/**
 * Survey link (1.63.0, additive). A product (Kiorly Pharmacy, Dental, Radiology, Clinic for Nurse and Physio) invites a patient to rate a visit through the
 * Kiorly hub (purpose REVIEW_INVITATION, template variable `link` or deepLink SURVEY). The link opens the shared Kiorly survey page, which verifies the token,
 * shows a 0-10 score and an optional comment, and sends the answer back to the product with a signed call (POST /vertical/v1/surveys/{surveyRef}/responses).
 *
 * Token: "sv1" + base64url(JSON claims) + signature (43 base64url chars, HMAC-SHA256 over "sv1\n" + the encoded claims) with the secret the product already
 * uses to sign its webhooks to Kiorly (Kiorly finds it from the client key in the claims). Self-contained: Kiorly needs no lookup at the product to show the
 * page. The claims carry the organisation's public name and opaque references only: never a patient name, phone, visit reason or anything clinical.
 * Fits the `linkToken` variable type (widened to 256 characters in 1.63.0).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const SURVEY_TOKEN_PREFIX = "sv1";
export const SURVEY_TOKEN_PATTERN = "^sv1[A-Za-z0-9_-]{60,509}$"; // 1.68.0: up to 512 characters (Arabic names are ~2.7 token characters per letter)
export const SURVEY_PRODUCTS = ["DENTAL", "RADIOLOGY", "PHARMACY", "NURSE", "PHYSIO", "CLINIC"] as const;
export type SurveyProduct = (typeof SURVEY_PRODUCTS)[number];
/** Expiry in days: default 14, at most 60. */
export const SURVEY_TOKEN_TTL_DAYS = { default: 14, max: 60 } as const;
export interface SurveyClaims {
  /** Product of the organisation. */ product: SurveyProduct;
  /** The product's client key toward Kiorly (X-Kiorly-Client-Key): selects the secret that verifies the token. */ clientKey: string;
  /** Organisation reference inside the product. */ orgRef: string;
  /** Public name shown on the page (organisation or branch, never a person). Optional since 1.68.0: without it Kiorly shows the listing or registration name. */ orgName?: string;
  /** Opaque survey reference at the product (one per visit or order). */ surveyRef: string;
  expiresAt: Date | string;
  /** Page language preference. */ locale?: "ar" | "en" | "fr" | "es";
  /**
   * 1.67.0 (optional): the provider's public Kiorly listing reference (pharmacy id, lab id, imaging facility id, Clinic listing id or dental organisation), so the
   * patient's review lands on that public profile. Without it Kiorly files the review under the product organisation. Opaque; never a person.
   */
  providerRef?: string;
}
const SIG_LEN = 43;
const REF = /^[A-Za-z0-9_.:~-]{1,64}$/;
type Wire = { p: string; k: string; o: string; n?: string; s: string; e: number; l?: string; r?: string };
const mac = (secret: string, body: string) => createHmac("sha256", secret).update(`${SURVEY_TOKEN_PREFIX}\n${body}`).digest("base64url");

export function signSurveyToken(secret: string, c: SurveyClaims): string {
  if (!secret || secret.length < 16) throw new Error("survey token: secret too short");
  if (!(SURVEY_PRODUCTS as readonly string[]).includes(c.product)) throw new Error("survey token: unknown product");
  for (const [k, v] of [["clientKey", c.clientKey], ["orgRef", c.orgRef], ["surveyRef", c.surveyRef]] as const) if (!REF.test(v)) throw new Error(`survey token: invalid ${k}`);
  if (c.providerRef !== undefined && !REF.test(c.providerRef)) throw new Error("survey token: invalid providerRef");
  const orgName = (c.orgName ?? "").trim().slice(0, 60);
  const w: Wire = { p: c.product, k: c.clientKey, o: c.orgRef, ...(orgName ? { n: orgName } : {}), s: c.surveyRef, e: Math.floor(new Date(c.expiresAt).getTime() / 1000), ...(c.locale ? { l: c.locale } : {}), ...(c.providerRef ? { r: c.providerRef } : {}) };
  const body = Buffer.from(JSON.stringify(w)).toString("base64url");
  const token = `${SURVEY_TOKEN_PREFIX}${body}${mac(secret, body)}`;
  if (!new RegExp(SURVEY_TOKEN_PATTERN).test(token)) throw new Error("survey token: too long (leave the organisation name out: Kiorly shows the listing name)");
  return token;
}

/** Claims without checking the signature (to find the secret from the client key). Null when malformed. */
export function readSurveyToken(token: unknown): (SurveyClaims & { expiresAt: Date }) | null {
  if (typeof token !== "string" || !new RegExp(SURVEY_TOKEN_PATTERN).test(token)) return null;
  const body = token.slice(SURVEY_TOKEN_PREFIX.length, token.length - SIG_LEN);
  let w: Wire;
  try { w = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Wire; } catch { return null; }
  if (!w || typeof w !== "object" || !(SURVEY_PRODUCTS as readonly string[]).includes(w.p) || !REF.test(w.k ?? "") || !REF.test(w.o ?? "") || !REF.test(w.s ?? "") || (w.n !== undefined && (typeof w.n !== "string" || !w.n || w.n.length > 60)) || !Number.isInteger(w.e) || (w.r !== undefined && !REF.test(w.r))) return null;
  return { product: w.p as SurveyProduct, clientKey: w.k, orgRef: w.o, ...(w.n ? { orgName: w.n } : {}), surveyRef: w.s, expiresAt: new Date(w.e * 1000), ...(w.l === "ar" || w.l === "en" || w.l === "fr" || w.l === "es" ? { locale: w.l } : {}), ...(w.r ? { providerRef: w.r } : {}) };
}

/** Verify with the current secret and, during rotation, the previous one. `EXPIRED` only after a valid signature; anything else is `INVALID` (indistinguishable on purpose). */
export function verifySurveyToken(token: unknown, secrets: readonly string[], now: Date | number = Date.now()):
  { ok: true; claims: SurveyClaims & { expiresAt: Date } } | { ok: false; reason: "INVALID" | "EXPIRED" } {
  const claims = readSurveyToken(token);
  if (!claims) return { ok: false, reason: "INVALID" };
  const t = token as string;
  const body = t.slice(SURVEY_TOKEN_PREFIX.length, t.length - SIG_LEN), sig = Buffer.from(t.slice(t.length - SIG_LEN));
  const good = secrets.filter((s) => typeof s === "string" && s.length >= 16).some((s) => { const m = Buffer.from(mac(s, body)); return m.length === sig.length && timingSafeEqual(m, sig); });
  if (!good) return { ok: false, reason: "INVALID" };
  if (claims.expiresAt.getTime() <= new Date(now).getTime()) return { ok: false, reason: "EXPIRED" };
  return { ok: true, claims };
}
