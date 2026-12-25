/**
 * Provider Market Availability (PMA) — D-AR, AH-C3 slice 2 (contracts, U1).
 * Standalone availability is a PROVIDER-owned policy. No Marketplace launch signal is read or stored here.
 * The wire shapes are also in schemas/*.json and fixtures/*.json (shared by U2, U3, U6).
 */

export const PROVIDER_AVAILABILITY_CONTRACT = { id: "provider.availability.v1", version: "1.0.0", since: "2.25.0" } as const;
export const PROVIDER_AVAILABILITY_CHANGED_EVENT = "provider.availability.changed.v1" as const;
export const PROVIDER_AVAILABILITY_SNAPSHOT_PATH = "/api/v1/provider-availability/snapshot" as const;

export const PROVIDER_AVAILABILITY_PRODUCTS = ["CLINIC", "NURSE", "PHARMACY", "LAB", "DENTAL", "RADIOLOGY", "PROVIDER_SITE", "BUSINESS_MOBILE"] as const;
export type ProviderAvailabilityProduct = (typeof PROVIDER_AVAILABILITY_PRODUCTS)[number];

export const PMA_OPERATING_MODES = [
  "INTERNAL_TESTING", "PROVIDER_ONBOARDING", "STANDALONE_BUSINESS_OPERATION", "RESTRICTED_PILOT",
  "PUBLIC_PROVIDER_WEBSITE", "MARKETPLACE_DISCOVERY", "MARKETPLACE_BOOKING", "COMMERCIALLY_LAUNCHED_MARKETPLACE",
] as const;
export type ProviderOperatingMode = (typeof PMA_OPERATING_MODES)[number];
/** Marketplace modes NEVER get a standalone AVAILABLE answer: only ELIGIBLE_PENDING_MARKETPLACE_AUTHORIZATION. */
export const MARKETPLACE_OPERATING_MODES = ["MARKETPLACE_DISCOVERY", "MARKETPLACE_BOOKING", "COMMERCIALLY_LAUNCHED_MARKETPLACE"] as const;
export const isMarketplaceOperatingMode = (m: string): boolean => (MARKETPLACE_OPERATING_MODES as readonly string[]).includes(m);

export const PROVIDER_OPERATION_CLASSES = ["C0", "C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10"] as const;
export type ProviderOperationClass = (typeof PROVIDER_OPERATION_CLASSES)[number];
export const PROVIDER_OPERATION_CLASS_NAMES: Record<ProviderOperationClass, string> = {
  C0: "STAFF_AUTH_AND_OWN_DATA_READ", C1: "PUBLIC_SITE_READ", C2: "ONBOARDING_DRAFT", C3: "ONBOARDING_SUBMIT",
  C4: "INTERNAL_BOOKING_CREATE", C5: "BOOKING_VIEW_CANCEL", C6: "CLINICAL_RESTRICTED", C7: "MONEY",
  C8: "SITE_PUBLISH", C9: "MARKETPLACE_EXPOSURE", C10: "SAFETY_AND_RECORDS_ACCESS",
};

export const PROVIDER_AVAILABILITY_RESULTS = ["AVAILABLE", "AVAILABLE_RESTRICTED", "UNAVAILABLE", "UNKNOWN_FAIL_CLOSED", "ELIGIBLE_PENDING_MARKETPLACE_AUTHORIZATION"] as const;
export type ProviderAvailabilityResult = (typeof PROVIDER_AVAILABILITY_RESULTS)[number];

export const PROVIDER_AVAILABILITY_REASON_CODES = [
  "COUNTRY_NOT_ENABLED", "PRODUCT_NOT_AVAILABLE", "CAPABILITY_NOT_READY", "SUPPLY_BELOW_THRESHOLD",
  "COMPLIANCE_NOT_ELIGIBLE", "LICENSE_NOT_VERIFIED", "OPERATIONAL_SUSPENSION", "MAINTENANCE_MODE",
  "EMERGENCY_DISABLED", "COMMERCIAL_NOT_AUTHORIZED", "POLICY_UNKNOWN_FAIL_CLOSED", "PROJECTION_STALE_RESTRICTED",
  "PROJECTION_EXPIRED", "MARKETPLACE_AUTHORIZATION_PENDING", "MODE_NOT_ALLOWED_FOR_OPERATION",
] as const;
export type ProviderAvailabilityReasonCode = (typeof PROVIDER_AVAILABILITY_REASON_CODES)[number];

export const PROVIDER_POLICY_DIMENSIONS = [
  "COUNTRY_ENABLEMENT", "PRODUCT_AVAILABILITY", "SUPPLY_THRESHOLD", "CAPABILITY_REQUIREMENT", "COMPLIANCE_REQUIREMENT",
  "LICENSING_REQUIREMENT", "SUSPENSION", "MAINTENANCE", "EMERGENCY", "COMMERCIAL_REQUIREMENT",
] as const;
export type ProviderPolicyDimension = (typeof PROVIDER_POLICY_DIMENSIONS)[number];
export const PROVIDER_POLICY_LEVELS = ["GLOBAL", "COUNTRY", "REGION", "PRODUCT", "PROVIDER_ORG", "BRANCH", "CAPABILITY"] as const;
export type ProviderPolicyLevel = (typeof PROVIDER_POLICY_LEVELS)[number];
export const PROVIDER_POLICY_EFFECTS = ["ENABLE", "DENY", "REQUIRE"] as const;
export type ProviderPolicyEffect = (typeof PROVIDER_POLICY_EFFECTS)[number];
export const PROVIDER_POLICY_STATUSES = ["ACTIVE", "RESCINDED", "DRAFT"] as const;
export type ProviderPolicyStatus = (typeof PROVIDER_POLICY_STATUSES)[number];
export const PROVIDER_PROJECTION_CACHE_STATES = ["FRESH", "STALE", "EXPIRED", "COLD", "LOCAL_ONLY"] as const;
export type ProviderProjectionCacheState = (typeof PROVIDER_PROJECTION_CACHE_STATES)[number];
/** The flag is NOT launch-locked: =false restores AH-C3 slice 1 behaviour. */
export const PROVIDER_AVAILABILITY_FLAG = "provider.market_availability_policy" as const;

export interface ProviderAvailabilityScope {
  country?: string;
  region?: string;
  product?: ProviderAvailabilityProduct;
  providerOrgId?: string;
  branchId?: string;
  capability?: string;
}

export interface ProviderAvailabilityPolicy {
  policyId: string;
  version: number;
  setVersion: number;
  scope: ProviderAvailabilityScope;
  level: ProviderPolicyLevel;
  dimension: ProviderPolicyDimension;
  modes: ProviderOperatingMode[];
  operationClasses?: ProviderOperationClass[];
  effect: ProviderPolicyEffect;
  params?: Record<string, unknown>;
  effectiveFrom: string;
  effectiveTo?: string;
  status: ProviderPolicyStatus;
  reasonCode: ProviderAvailabilityReasonCode;
  authorRef: string;
  approverRef?: string;
  approvalRef?: string;
  createdAt: string;
}

export interface ProviderAvailabilitySnapshot {
  contractId: typeof PROVIDER_AVAILABILITY_CONTRACT.id;
  setVersion: number;
  emergencyEpoch: number;
  generatedAt: string;
  policies: ProviderAvailabilityPolicy[];
}

/** Outbox event: ids and versions only (no policy payload). Consumers refresh through the signed pull. */
export interface ProviderAvailabilityChangedEvent {
  eventId: string;
  contractId: typeof PROVIDER_AVAILABILITY_CONTRACT.id;
  setVersion: number;
  emergencyEpoch: number;
  emergency: boolean;
  scope?: ProviderAvailabilityScope;
  occurredAt: string;
}

export interface ProviderEffectiveAvailability {
  effectiveAvailability: ProviderAvailabilityResult;
  scope: Required<Pick<ProviderAvailabilityScope, "country" | "product">> & ProviderAvailabilityScope & {
    mode: ProviderOperatingMode;
    operationClass: ProviderOperationClass;
  };
  reasonCodes: ProviderAvailabilityReasonCode[];
  sourcePolicyVersion: number;
  lastEvaluationTime: string;
  restrictions: { kind: string; params?: Record<string, unknown> }[];
  retryability: {
    retryable: boolean;
    kind: "NONE" | "AFTER_PROJECTION_REFRESH" | "AFTER_WINDOW" | "AFTER_CONDITION_FIXED";
    retryAfterSeconds?: number;
  };
  projection: { cacheState: ProviderProjectionCacheState; ageSeconds: number };
}
