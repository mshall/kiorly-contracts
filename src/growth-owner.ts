// Growth owner reads (contracts 2.1.0, additive; V21 P2 wave 1). The Marketplace OWNS the SEO slugs and the versioned growth config; the Provider must not read those
// tables. Two contracts replace the Provider's direct table reads:
//   growth.slug-projection.v1  events `growth.slug.upserted.v1` / `growth.slug.removed.v1` + cursor snapshot (read method `slugSnapshot`)
//   growth.widget-policy.v1    versioned read of the ACTIVE WIDGET_POLICY (read method `widgetPolicy`)
// Both are reads served by the Marketplace over the signed `service-handle-marketplace` port (handle key `growthOwner`), fail closed (typed 503 when the owner is
// unreachable) and carry no patient data. Wire shapes: openapi/kiorly-growth-owner.v1.openapi.json. Narrative and consumer steps: docs/GROWTH_OWNER_READS.md.

export const GROWTH_SLUG_PROJECTION_CONTRACT = { id: "growth.slug-projection.v1", version: "1.0.0", since: "2.1.0" } as const;
export const GROWTH_WIDGET_POLICY_CONTRACT = { id: "growth.widget-policy.v1", version: "1.0.0", since: "2.1.0" } as const;

/** The owner-side handle both read methods are exposed on (signed Marketplace service-handle port). */
export const GROWTH_OWNER_HANDLE = { port: "service-handle-marketplace", key: "growthOwner", read: ["slugSnapshot", "widgetPolicy"] } as const;

export const GROWTH_SLUG_EVENT_TYPES = { upserted: "growth.slug.upserted.v1", removed: "growth.slug.removed.v1" } as const;
export const GROWTH_SLUG_ENTITY_TYPES = ["DOCTOR", "CLINIC", "PHARMACY", "LAB", "SPECIALTY", "CITY", "DISTRICT"] as const;
export type GrowthSlugEntityType = (typeof GROWTH_SLUG_ENTITY_TYPES)[number];
/** Same rule the Marketplace enforces when it mints a slug (ARCH 4.1: lowercase ASCII, 3 to 60 characters). */
export const GROWTH_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/;
export const GROWTH_SLUG_SNAPSHOT_LIMIT = { default: 200, max: 500 } as const;
/** `Cache-Control: max-age` the owner sets on `widgetPolicy` answers; consumers may cache that long and no longer. */
export const GROWTH_WIDGET_POLICY_CACHE_SECONDS = 60;

export interface GrowthSlugRow { market: string; entityType: GrowthSlugEntityType; slug: string; entityId: string; version: number }
export interface GrowthSlugSnapshotInput { after?: string; limit?: number; market?: string; entityType?: GrowthSlugEntityType; slug?: string }
export interface GrowthSlugSnapshot { items: GrowthSlugRow[]; /** opaque; null when the snapshot is complete */ nextCursor: string | null; asOf: string }
export interface GrowthSlugEventData extends GrowthSlugRow { occurredAt: string }

export interface GrowthWidgetPolicyInput { market?: string; /** reserved: v1 ignores both (the policy is market or global scoped) */ entityType?: string; entityId?: string }
export interface GrowthWidgetPolicyDocument {
  maxOriginsPerOrg: number; allowLocalhostOrigins: boolean; sessionTokenTtlSeconds: number; maxActiveHoldsPerPhone: number; maxActiveHoldsPerIpHash: number; embedHost: string; sdkCacheSeconds: number;
}
export interface GrowthWidgetPolicyAnswer {
  version: number; publishedAt: string; scope: "MARKET" | "GLOBAL"; /** market code for MARKET scope, empty for GLOBAL */ scopeId: string; versionId: string; policy: GrowthWidgetPolicyDocument;
}

/** Projection state a consumer keeps: key `${market}:${entityType}:${entityId}` -> row. One row per entity; the slug is not part of the key, so a rename replaces in place. */
export type GrowthSlugProjection = Map<string, GrowthSlugRow>;
export const growthSlugKey = (r: { market: string; entityType: string; entityId: string }) => `${r.market}:${r.entityType}:${r.entityId}`;

/**
 * Applies one `growth.slug.upserted.v1` / `growth.slug.removed.v1` event (or one snapshot row, as an upsert) to a projection, in place. Idempotent and order-tolerant:
 * a version lower than or equal to the stored one is ignored for an upsert; a removal deletes when its version is at least the stored one. Returns whether the projection changed.
 * A slug that moved to another entity is released first, so (market, entityType, slug) stays unique in the projection.
 */
export function applyGrowthSlugChange(state: GrowthSlugProjection, kind: "upserted" | "removed", row: GrowthSlugRow): boolean {
  const key = growthSlugKey(row);
  const have = state.get(key);
  if (kind === "removed") {
    if (!have || row.version < have.version) return false;
    state.delete(key);
    return true;
  }
  if (have && row.version <= have.version) return false;
  for (const [k, r] of state) if (k !== key && r.market === row.market && r.entityType === row.entityType && r.slug === row.slug && r.version <= row.version) state.delete(k);
  state.set(key, { market: row.market, entityType: row.entityType, slug: row.slug, entityId: row.entityId, version: row.version });
  return true;
}

/** Resolves `(entityType, slug) -> entityId` in a projection (the replacement of `growthSlug.findFirst({ entityType, slug })`). Optional market narrows; without it the first match wins, like the table read it replaces. */
export function resolveGrowthSlug(state: GrowthSlugProjection, entityType: GrowthSlugEntityType, slug: string, market?: string): string | undefined {
  for (const r of state.values()) if (r.entityType === entityType && r.slug === slug && (!market || r.market === market)) return r.entityId;
  return undefined;
}
