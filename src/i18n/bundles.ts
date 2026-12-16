import { normalizeLocaleTag } from "./bcp47.js";
import { DOMAIN_POLICY, REVIEW_RANK, type ContentDomain, type ReviewStatus } from "./fallback.js";

/** Version of the manifest format itself. Clients ignore manifests with a higher major. */
export const BUNDLE_MANIFEST_SCHEMA = "kiorly.i18n.bundle/1" as const;

/** What travels with every locale file (as a sidecar `<file>.manifest.json`, or inside a served bundle response). */
export interface BundleManifest {
  schema: typeof BUNDLE_MANIFEST_SCHEMA;
  /** Surface the bundle belongs to, e.g. "marketplace-web", "clinic-web", "account-site". */
  surface: string;
  /** Namespace inside the surface, e.g. "common", "booking", "billing". */
  namespace: string;
  /** Canonical content tag. */
  locale: string;
  /** Semver of the bundle content. A changed string is a new version. */
  version: string;
  /** Locale the strings were translated from (the approved source). */
  sourceLocale: string;
  /** Fingerprint of the source bundle this was translated from; a stale value means the source moved on. */
  sourceFingerprint: string;
  /** Fingerprint of this bundle's own key/value content. */
  fingerprint: string;
  keyCount: number;
  review: ReviewStatus;
  /** ISO 8601 date the review status was last set. */
  reviewedAt?: string;
  /** Domains the bundle's text is cleared for. A bundle never cleared for a critical domain is never served for it. */
  clearedDomains: ContentDomain[];
  /** Oldest client contract that can read it: 1 = ar/en-only clients are NOT able to read non-ar/en bundles. */
  minClientContract: number;
}

const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const DOMAINS = Object.keys(DOMAIN_POLICY);

export type ManifestCheck = { ok: true; manifest: BundleManifest } | { ok: false; problems: string[] };

export function validateBundleManifest(x: unknown): ManifestCheck {
  const p: string[] = [];
  if (!x || typeof x !== "object" || Array.isArray(x)) return { ok: false, problems: ["manifest must be an object"] };
  const m = x as Record<string, unknown>;
  if (m.schema !== BUNDLE_MANIFEST_SCHEMA) p.push(`schema must be ${BUNDLE_MANIFEST_SCHEMA}`);
  for (const k of ["surface", "namespace"] as const) if (typeof m[k] !== "string" || !NAME.test(m[k] as string)) p.push(`${k} invalid`);
  if (typeof m.locale !== "string" || normalizeLocaleTag(m.locale) !== m.locale) p.push("locale must be a canonical BCP 47 tag");
  if (typeof m.sourceLocale !== "string" || normalizeLocaleTag(m.sourceLocale) !== m.sourceLocale) p.push("sourceLocale must be a canonical BCP 47 tag");
  if (typeof m.version !== "string" || !SEMVER.test(m.version)) p.push("version must be semver");
  for (const k of ["sourceFingerprint", "fingerprint"] as const) if (typeof m[k] !== "string" || !/^[0-9a-f]{16}$/.test(m[k] as string)) p.push(`${k} must be 16 hex characters`);
  if (!Number.isInteger(m.keyCount) || (m.keyCount as number) < 0) p.push("keyCount must be a non-negative integer");
  if (typeof m.review !== "string" || !Object.prototype.hasOwnProperty.call(REVIEW_RANK, m.review)) p.push("review invalid");
  if (m.reviewedAt !== undefined && (typeof m.reviewedAt !== "string" || !/^\d{4}-\d{2}-\d{2}(T[\d:.]+Z)?$/.test(m.reviewedAt))) p.push("reviewedAt must be an ISO date");
  if (!Array.isArray(m.clearedDomains) || m.clearedDomains.some((d) => typeof d !== "string" || !DOMAINS.includes(d))) p.push("clearedDomains invalid");
  if (!Number.isInteger(m.minClientContract) || (m.minClientContract as number) < 1) p.push("minClientContract must be an integer >= 1");
  if (p.length === 0) {
    const review = m.review as ReviewStatus;
    for (const d of m.clearedDomains as ContentDomain[]) if (REVIEW_RANK[review] < REVIEW_RANK[DOMAIN_POLICY[d].minReview]) p.push(`review ${review} cannot be cleared for ${d}`);
  }
  return p.length ? { ok: false, problems: p } : { ok: true, manifest: m as unknown as BundleManifest };
}

/** Clients take the highest compatible version of a bundle; ties and unparseable versions lose. */
export function compareSemver(a: string, b: string): number {
  const pa = a.split(/[.-]/).slice(0, 3).map(Number);
  const pb = b.split(/[.-]/).slice(0, 3).map(Number);
  for (let i = 0; i < 3; i++) { const d = (pa[i] ?? 0) - (pb[i] ?? 0); if (d) return d; }
  return 0;
}

/** True when the bundle may be served to a user for this domain: valid, cleared for the domain, and the client contract is new enough. */
export function isServable(m: BundleManifest, domain: ContentDomain, clientContract: number): boolean {
  return clientContract >= m.minClientContract && m.clearedDomains.includes(domain) && REVIEW_RANK[m.review] >= REVIEW_RANK[DOMAIN_POLICY[domain].minReview];
}

/** The newest servable manifest for one surface + namespace + locale tag, or null. */
export function selectBundle(manifests: readonly BundleManifest[], q: { surface: string; namespace: string; locale: string; domain: ContentDomain; clientContract: number }): BundleManifest | null {
  let best: BundleManifest | null = null;
  for (const m of manifests) {
    if (m.surface !== q.surface || m.namespace !== q.namespace || m.locale !== q.locale || !isServable(m, q.domain, q.clientContract)) continue;
    if (!best || compareSemver(m.version, best.version) > 0) best = m;
  }
  return best;
}

/** True when the translation was made from an older source than the current one: it must be re-reviewed before it is served for critical copy. */
export const isStale = (m: BundleManifest, currentSourceFingerprint: string): boolean => m.sourceFingerprint !== currentSourceFingerprint;

/**
 * Deterministic, order-independent 64-bit fingerprint (two FNV-1a 32-bit lanes) of a flat key->text map. NOT cryptographic: it detects a changed
 * source, it does not authenticate. CI may add a SHA-256 beside it.
 */
export function contentFingerprint(flat: Readonly<Record<string, string>>): string {
  let h1 = 0x811c9dc5, h2 = 0xcbf29ce4;
  const feed = (s: string): void => { for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0; h2 = Math.imul(h2 ^ (c + 0x9e), 0x01000193) >>> 0; } h1 = Math.imul(h1 ^ 0xff, 0x01000193) >>> 0; h2 = Math.imul(h2 ^ 0xfe, 0x01000193) >>> 0; };
  for (const k of Object.keys(flat).sort()) { feed(k); feed(flat[k]!); }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}
