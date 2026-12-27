/**
 * kc:cms-delivery-rules@1 (SM-06). Pure public-delivery eligibility for a CMS DAM asset.
 *
 * Eligibility is decided only by the asset's own state: a clinical attachment, a scan that is not CLEAN,
 * or a status that is not ACTIVE is ineligible. Admin silence and any age or heartbeat do not hide an asset.
 * `publicBaseUrl` is an argument. This module does not read env, a clock, or a CDN.
 * It does not revoke an asset and it does not claim that a revoke has taken effect.
 */

export const CMS_DAM_PUBLIC_PATH_PREFIX = '/api/v1/public/cms-dam';

export type DamPublicEligibilityInput = {
  scanStatus?: string | null;
  status?: string | null;
  clinicalAttachment?: unknown;
};

/** Only CLEAN + ACTIVE marketing assets may be delivered publicly. */
export function damPublicDeliveryEligible(input: DamPublicEligibilityInput): boolean {
  if (input.clinicalAttachment === true || input.clinicalAttachment === 'true' || input.clinicalAttachment === 1) return false;
  if (input.scanStatus !== 'CLEAN') return false;
  return input.status === 'ACTIVE';
}

export function damPublicVersionSegment(version: unknown): number {
  const n = typeof version === 'number' ? version : Number(version);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.floor(n);
}

export function damPublicDeliveryPath(assetId: string, version: unknown): string {
  const id = encodeURIComponent(String(assetId ?? '').trim());
  const v = damPublicVersionSegment(version);
  return `${CMS_DAM_PUBLIC_PATH_PREFIX}/${id}/v/${v}`;
}

/**
 * Mint a version-aware public URL only when the asset state is eligible.
 * `publicBaseUrl` empty or omitted yields the relative path. Returns null when ineligible or the id is not a DAM id.
 */
export function damResolvePublicDeliveryUrl(input: DamPublicEligibilityInput & {
  assetId: string;
  version?: unknown;
  publicBaseUrl?: string | null;
}): string | null {
  if (!damPublicDeliveryEligible(input)) return null;
  const id = String(input.assetId ?? '').trim();
  if (!id || !/^cmsa_[A-Za-z0-9_-]+$/.test(id)) return null;
  const path = damPublicDeliveryPath(id, input.version ?? 1);
  const base = String(input.publicBaseUrl ?? '').replace(/\/+$/, '');
  if (!base) return path;
  return `${base}${path}`;
}

/** Safe public image src: origin DAM path, or an http(s) URL whose path is the DAM public prefix. */
export function damPublicImageSrcAllowed(src: unknown): src is string {
  if (typeof src !== 'string') return false;
  const s = src.trim();
  if (!s || s.length > 500) return false;
  if (s.startsWith(`${CMS_DAM_PUBLIC_PATH_PREFIX}/`)) return /^\/api\/v1\/public\/cms-dam\/cmsa_[A-Za-z0-9_-]+\/v\/\d+$/.test(s);
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    return /^\/api\/v1\/public\/cms-dam\/cmsa_[A-Za-z0-9_-]+\/v\/\d+$/.test(u.pathname);
  } catch {
    return false;
  }
}
