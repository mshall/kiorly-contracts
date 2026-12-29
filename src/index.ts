export * from "./hmac.js";
export * from "./intake.js";
export * from "./growth.js";
export * from "./commission-rate.js";
export * from "./events.js";
export * from "./flags.js";
export {
  FLAG_CATALOGUE, FLAG_KEYS, FLAGS, FLAG_KEY_PATTERNS, SAFETY_NEVER_FLAGS,
  type FlagKey, type FlagCatalogueEntry, type FlagProduct, type FlagScopeName, type FlagClassName, type SafetyControl,
} from "./generated/flags.js";
export {
  EVENT_SCHEMAS, EVENT_EXAMPLES, EVENT_META, EVENT_TYPE_ALIASES, ENVELOPE_SCHEMA,
  type EventType, type EventEnvelope, type EventMap,
} from "./generated/events.js";
export type * from "./generated/events.js";
export type * as KiorlyMarketplaceApi from "./generated/kiorly-marketplace.js";
export type * as ControlPlaneApi from "./generated/control-plane.js";
export type * as WebhooksApi from "./generated/webhooks.js";
export type * as PartnerIntakeApi from "./generated/partner-intake.js";
export type * as GrowthApi from "./generated/growth.js";
export { GROWTH_CONFIG_SCHEMAS, ACQUISITION_BLOCK_SCHEMA } from "./generated/growth-schemas.js";
export const CONTRACTS_VERSION = "2.30.0";
// 2.30.0 (additive): Clinic flag clinic.direct_site_api_v1 (direct provider-site booking API, W104), launch-locked, gate W104-DSITE only.
// 2.29.0 (additive): Admin Control Center pure contracts L1 kc:admin-projection@1, SM-02 kc:admin-route-registry@1, SM-06 kc:cms-delivery-rules@1.
// 2.28.0 (additive): KUXF kill switch flags kuxf.widgets, kuxf.medical_devices, kuxf.health_data, kuxf.wearables (product all).
// 2.27.0 (additive): Kiorly Pay refund recovery and payout holds U10 stubs: 24 pay.* events, kill-switch flags pay.recovery_* / pay.holds_* / pay.provider_balance_views_v1, vocabulary, payKillSwitchFor, OpenAPI route and DTO stubs (PayRecoveryApi).
// 2.26.0 (additive): KUXF kill switch flag kuxf.queue (product all).
// 2.24.0 (additive): Accounting Period Engine events (accounting.*), kill-switch flags accounting.period_* and accounting.reopen_workflow_v1, vocabulary and resolveAccountingGuardMode.
// 2.23.0 (additive): wallet pass issuance vocabulary, per-provider kill switches kuxf.wallet_apple/google/huawei, events WalletPassStateChanged and WalletPassRevoked.
// 2.22.0 (additive): KUXF kill switch flag kuxf.notification_actions (product all).
// 2.21.0 (additive): KUXF kill switch flag kuxf.device_capabilities (product all).
// 2.20.0 (additive): consent.revoked-scope.v1 and records.metadata.v1 reads (see below).
// 2.19.0 (additive): KUXF kill switch flag kuxf.smart_forms (product all).
// 2.18.0 (additive): KUXF kill switch flag kuxf.media_optimization (product all).
// 2.17.0 (additive): KUXF kill switch flags kuxf.wallet and kuxf.nfc (product all).
// 2.16.0 (additive): KUXF kill switch flags kuxf.accessibility and kuxf.adaptive_layout (product all).
// 2.15.0 (additive): KUXF kill switch flag kuxf.secure_sharing (product all).
// 2.14.0 (additive): KUXF kill switch flag kuxf.sync (product all).
// 2.13.0 (additive): KUXF kill switch flag kuxf.offline (product all).
// 2.12.0 (additive): KUXF kill switch flag kuxf.printing (product all).
// 2.11.0 (additive): KUXF kill switch flag kuxf.biometrics (product all).
// 2.10.0 (additive): KUXF kill switch flag kuxf.search (product all).
// 2.9.0 (additive): KUXF kill switch flag kuxf.barcode (product all).
// 2.8.0 (additive): KUXF kill switch flag kuxf.signature (product all).
// 2.7.0 (additive): KUXF kill switch flag kuxf.deep_links (product all).
export * from "./reference-catalogue.js";
export * from "./provider-onboarding.js";
export type * as ProviderOnboardingApi from "./generated/provider-onboarding-api.js";
export * from "./communications.js";
export * from "./supplier-link.js";
// 2.1.0 (additive): growth owner reads for the Provider (growth.slug-projection.v1, growth.widget-policy.v1).
export * from "./growth-owner.js";
export type * as GrowthOwnerApi from "./generated/growth-owner-api.js";
// 2.2.0 (additive): reviews public reads for the Provider (reviews.public-summary.v1).
export * from "./reviews-public-summary.js";
export type * as ReviewsPublicApi from "./generated/reviews-public-api.js";
// 2.4.0 (additive): flag keys of one new module product (kiorly-aesthetics).
// 2.6.0 (additive): KUXF kill switch flag kuxf.network_adaptation (product all).
// 2.3.0 (additive): analytics aggregate read and recorded event for the Provider (analytics.event.v1).
export * from "./analytics-event.js";
export type * as AnalyticsEventApi from "./generated/analytics-event-api.js";
// 2.20.0 (additive): consent revoked-scope and records metadata reads for the Provider (consent.revoked-scope.v1, records.metadata.v1; provider handle-reads wave 5).
export * from "./consent-revoked-scope.js";
export type * as ConsentScopeApi from "./generated/consent-scope-api.js";
export * from "./records-metadata.js";
export * from "./wallet-issuance.js";
export * from "./accounting-period.js";
export * from "./admin-projection.js";
export * from "./admin-route-registry.js";
export * from "./cms-delivery-rules.js";
export * from "./pay-recovery.js";
export type * as PayRecoveryApi from "./generated/kiorly-pay-recovery-api.js";
export type * as RecordsMetadataApi from "./generated/records-metadata-api.js";
export * from "./survey-token.js";
export type * as CommunicationsApi from "./generated/communications-api.js";
export type * as ReferenceCatalogueApi from "./generated/reference-catalogue.js";
export type * as KiorlyPayApi from "./generated/kiorly-pay-api.js";
export * from "./identity-mapping.js";
// 1.90.0: the shared four-language contract (also importable as @kiorly/contracts/i18n).
export * as i18n from "./i18n/index.js";
export * from "./provider-availability/index.js";
