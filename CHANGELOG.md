## 1.88.1

- Add platform \`migration.*\` flags and Clinic \`clinic.migration_hub_v1\` façade alias for independent Migration Hub (ADR-211).

# Changelog

Semver per contract (KX-09 §07). Additive = minor; removing/renaming a field, type string or path = major with 90-day dual support.

## 2.30.0 (minor, additive; Q-440 G3 direct provider-site booking API flag)

### Added
- Flag key `clinic.direct_site_api_v1` (product `kiorly-clinic`, class `Launch-locked`, scopes global, market, org, no `dependsOn`, `gateIds: ["W104-DSITE"]`, no `orgScope`). The Clinic already enforces it on every `/direct/v1` route (W104, founder decision 5: a new `DIRECT_SITE` authentication scope). `whenOff` and `gate` text are word for word the Clinic registry and the control-plane catalogue. Until now the key was missing here, so `CATALOGUE_CODE_DEFAULTS` could not mark it launch-locked and evaluation with no snapshot answered ON while the Clinic answered OFF. It now answers OFF everywhere (`no_snapshot_launch_locked`, then `awaiting_gate`) until a snapshot carries the gate recorded on one environment's control plane. The catalogue carries no gate evidence.
- Contract test `test/clinic-direct-site-api-2.30.test.ts` (entry shape, code default, OFF with no snapshot or an unrecorded gate, any OFF still wins after the gate, additive-only digest against 2.29.0).

## 2.29.0 (minor, additive; Admin Control Center pure contracts)

### Added
- `kc:admin-projection@1` (`src/admin-projection.ts`): `Projection<T>` with states `ok`, `zero`, `unknown`, `unavailable`, `partial`, `stale`, `unauthorized`. `zero` only when the owner answered none. A missing owner answer cannot build `ok` or `zero`.
- `kc:admin-route-registry@1` (`src/admin-route-registry.ts`): `AdminOperationRecord`, `assertDomainCoverage`, residual gaps, and the emergency-gate catalogue plus pure lookups. `emergencyGateDenial` stays with the control-plane owner because it reads env.
- `kc:cms-delivery-rules@1` (`src/cms-delivery-rules.ts`): public DAM eligibility from the asset's own state (clinical attachment, scan not CLEAN, status not ACTIVE). `publicBaseUrl` is an argument. No heartbeat, no Admin-silence age-out, no env read, and no claim that a revoke has taken effect.

## 2.28.0 (minor, additive; KUXF kill switches)

### Added
- Four Module kill-switch flags (product `all`, scopes global, market, org, default ON, no launch lock, no gate, no `dependsOn`): `kuxf.widgets` (CAP-20 pure widgets policy in `@kiorly/notification-actions`), `kuxf.medical_devices` (CAP-21 `@kiorly/medical-devices`), `kuxf.health_data` (CAP-22 `@kiorly/health-data`) and `kuxf.wearables` (CAP-23 wearable metadata entry). Flag keys match the packages' exported `*_FLAG_KEY` constants exactly. None is a safety, readiness, MFA or money flag; each `whenOff` keeps stored records untouched.
- Contract tests `test/flags-kuxf-cap20-23.test.ts` (registration shape, `evaluateFlag` default ON and explicit OFF, safety token checks).

## 2.27.0 (minor, additive; Kiorly Pay refund recovery and payout holds, unit U10 contract stubs)

### Added
- 24 events in group `pay-recovery` (`NO_PATIENT_REFERENCE`, `CROSS_PRODUCT`, producer `kiorly-platform`): refund after payout `pay.recovery.refund_after_payout_requested|approved|executed.v1`; recovery `pay.recovery.planned|executed|failed|closed.v1`; negative balance `pay.balance.negative_opened|negative_closed.v1`; reserves `pay.reserve.created|released.v1`; holds `pay.hold.requested|activated|review_due|extended|partially_released|released|legally_restricted|resolved.v1`; appeals `pay.appeal.submitted|decided.v1`; `pay.policy.version_state_changed.v1`; `pay.reconciliation.exception_raised.v1`; `pay.gate.inactive_blocked.v1`. Tenant, provider, country, `idempotencyKey`, policy version ids, integer minor units in one currency; no patient reference, card or bank data, name, free text, parameter value, legal value or order text (a legal order is a `legalReferenceId` only).
- Seven kill-switch flags (class `Module`, product `all`, scopes global, market, org, default ON, no launch lock, no gate, no MFA): `pay.recovery_v1`, `pay.recovery_funding`, `pay.recovery_offsets`, `pay.holds_v1`, `pay.holds_autoplace`, `pay.holds_release`, `pay.provider_balance_views_v1`. The legal parameter gate (D-FIN-LEGAL-VALIDATION-1) is the money lock, not a flag: an operation whose parameters are not VALIDATED stays INACTIVE whatever a switch says.
- `src/pay-recovery.ts`: vocabulary mirroring `@kiorly/pay-contract` 2.3.0 (states, hold classes, scopes, policy states, 24 parameter KEYS, 12 operations, gate reasons, refund and hold reason codes, provider-safe hold statuses and reason codes, statement line kinds, reconciliation exception kinds) and `payKillSwitchFor(operation)`. No value of any kind.
- `openapi/kiorly-pay-recovery.v1.openapi.json` (generator `scripts/kiorly-pay-recovery-openapi.mjs`, types `PayRecoveryApi`): route and DTO stubs for three audiences. PRODUCT (evaluate, request after payout, payment recovery), PROVIDER (`/providers/me/*`: balance with available, pending, reserved, held, negative and in-transit buckets, upcoming payouts, deductions, recovery schedule, neutral hold view, statements, financial dispute, appeal), ADMIN (`/admin/*`: policies and parameter validation, claims, holds, appeals, exposure and aging reports, approval inbox, kill switches). `GateResult` is a typed union; a hold view is neutral unless a validated template discloses the class.
- Contract test `test/pay-recovery-2.27.test.ts` (vocabulary pinned, flags, events, OpenAPI drift and DTO behaviour).

## 2.26.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.queue` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/queue` (CAP-25). Default ON. Off means the patient screen shows a static ask-the-front-desk state; nothing on the server queue or waiting-room display is changed or deleted.
- Contract test `test/flags-kuxf-queue.test.ts`.

## 2.24.0 (minor, additive; Accounting Period Engine, D-FIN-PERIOD-CLOSE-1 U6)

### Added
- Eight events in group `accounting-period` (`NO_PATIENT_REFERENCE`, `CROSS_PRODUCT`, producer `kiorly-platform`, aggregate `AccountingPeriod`): `accounting.period.state_changed.v1`, `.close_requested.v1`, `.close_approved.v1`, `.reopen_requested.v1`, `.reopen_approved.v1`, `.readiness_evaluated.v1`, `accounting.adjustment.posted.v1`, `accounting.guard.decision_audited.v1`. Scope fields `tenantId`, `ledgerId`, optional `branchId` and `orgId`; opaque ids, closed codes, fingerprints and per-currency integer minor-unit totals only: no patient reference, no entry detail, no free text, no names, no statutory or country value.
- Flag keys `accounting.period_engine_v1`, `accounting.period_guard_shadow`, `accounting.period_guard_enforce`, `accounting.reopen_workflow_v1` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate, no MFA gate): default ON kill switches. The closed-period guard ships in shadow mode first: `resolveAccountingGuardMode` returns ENFORCE only when the engine flag, the enforce flag and an explicit tenant `guardMode` of ENFORCE agree, so existing products behave exactly as before until a tenant is enforced.
- `src/accounting-period.ts`: state, kind, refusal-code, flag-key and event-type constants and the pure guard-mode resolver. No I/O, no money, no country value.
- Contract test `test/accounting-period-2.24.test.ts`. The `country_policy_gate` of the design is not a flag: it is always enforced and country parameters start EMPTY and UNVALIDATED.

## 2.23.0 (minor, additive; KUXF wallet issuance vocabulary)

### Added
- `src/wallet-issuance.ts`: closed pass lifecycle states (11), template ids (9), provider ids, adapter error codes, never-eligible kinds, evidence ladder and the lifecycle transition table with `canWalletTransition` and `isWalletTerminalState`. Pure constants, no signing, no keys, no issuer (KUXF-WALLET-SIGN-1, design `WALLET_AND_NATIVE_PLATFORM_DESIGN.md` sections 3 to 5).
- Flag keys `kuxf.wallet_apple`, `kuxf.wallet_google`, `kuxf.wallet_huawei` (class `Module`, product `all`, scopes global, market, org, depends on `kuxf.wallet`, no launch lock, no gate): per-provider kill switches, default ON. OFF makes that issuer adapter answer UNSUPPORTED (apps keep the in-app code); revocation and provider void calls keep running and nothing already in a wallet is touched.
- Events `WalletPassStateChanged` and `WalletPassRevoked` (producer `kiorly-platform`, `NO_PATIENT_REFERENCE`, `CROSS_PRODUCT`): opaque pass reference, closed codes, template ids and times only.
- Contract test `test/wallet-issuance-2.23.test.ts`.

## 2.25.0 (minor, additive; D-AR Provider Market Availability contracts)

### Added
- `src/provider-availability/**`: Provider Market Availability (PMA) contracts — `ProviderAvailabilityPolicy`, `ProviderAvailabilitySnapshot`, `EffectiveAvailability`, the `provider.availability.changed.v1` event, the product catalogue, operating modes, operation classes, policy dimensions/levels/effects and the 15 reason codes; JSON schemas and fixtures under `src/provider-availability/schemas|fixtures`.
- Flag `provider.market_availability_policy` (class Module, default ON, NOT launch-locked; =false restores AH-C3 slice 1).
- Contract test `test/provider-availability-2.23.test.ts`. No `market.*` key added; the Marketplace launch flag is not read or stored here.

## 2.22.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.notification_actions` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/notification-actions` (KUXF CAP-18). Default ON. Off means no payload build, tap routing or acknowledgement dispatch runs through the package; nothing already delivered to a device is deleted or recalled and no acknowledgement is sent.
- Contract test `test/flags-kuxf-notification-actions.test.ts`.

## 2.21.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.device_capabilities` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/device-capabilities` (KUXF CAP-16 and CAP-29 first slice). Default ON. Off means no clipboard copy, user-paste read or permission prompt runs through the package and probes report unknown; nothing already on the clipboard or already granted is read, written, revoked or deleted.
- Contract test `test/flags-kuxf-device-capabilities.test.ts`.

## 2.20.0 (minor, additive; provider handle-reads wave 5)

### Added
- Contract `consent.revoked-scope.v1` (1.0.0): OpenAPI `kiorly-consent-scope.v1` (types `ConsentScopeApi`), handle `consentScope` method `isRevoked` on `service-handle-marketplace`, fixtures `fixtures/consent-revoked-scope-v1`, helpers `isSharingBlockedByConsent` and `readConsentRevokedFailClosed` (fail closed: owner down, malformed or too many accounts block), constants `CONSENT_SCOPES`, `CONSENT_SCOPE_LIMITS`. Doc `docs/CONSENT_REVOKED_SCOPE.md`.
- Contract `records.metadata.v1` (1.0.0): OpenAPI `kiorly-records-metadata.v1` (types `RecordsMetadataApi`), handle `recordsMetadata` methods `describe`, `labReports`, `releasedDocuments`, `resolveLabResult`, fixtures `fixtures/records-metadata-v1`. Vault metadata only: no encrypted payload, storage key, account, patient or clinic reference; a record of another account answers 404 like a missing one. Doc `docs/RECORDS_METADATA.md`.
- Contract test `test/consent-records-2.20.test.ts`. No event, no flag, no launch gate.

## 2.19.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.smart_forms` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/smart-forms` (KUXF CAP-07). Default ON. Off means no new local form draft is autosaved through the package and apps use their existing form path; nothing already saved is touched or deleted and no draft is submitted automatically.
- Contract test `test/flags-kuxf-smart-forms.test.ts`.

## 2.18.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.media_optimization` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/media-optimization` (KUXF CAP-06). Default ON. Off means no photo is resized, recompressed or stripped of metadata by the package and apps keep their existing upload path; nothing already uploaded is touched.
- Contract test `test/flags-kuxf-media-optimization.test.ts`.

## 2.17.0 (minor, additive; KUXF kill switches)

### Added
- Flag key `kuxf.wallet` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/wallet` (KUXF CAP-17). Default ON. Off means no pass is issued or added and apps show the in-app code; nothing already in a wallet is touched.
- Flag key `kuxf.nfc` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/nfc` (KUXF CAP-19). Default ON. Off means no tag is read or written through the package and apps keep their existing scan and manual entry paths.
- Contract test `test/flags-kuxf-wallet-nfc.test.ts`.

## 2.16.0 (minor, additive; KUXF kill switches)

### Added
- Flag key `kuxf.accessibility` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/accessibility` (KUXF CAP-14). Default ON. Off means apps keep their existing accessibility behaviour; labels, roles and text alternatives already set are never removed and clinical images are never altered either way.
- Flag key `kuxf.adaptive_layout` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/adaptive-layout` (KUXF CAP-15). Default ON. Off means apps keep their existing single-column phone layout; nothing is hidden and navigation stays reachable.
- Contract test `test/flags-kuxf-accessibility-adaptive-layout.test.ts`.

## 2.15.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.secure_sharing` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/secure-sharing` and the platform `share-token` entry (KUXF-10). Default ON. Off means no new share or access code, links and codes open nothing, no new grant; revoke keeps working and nothing is deleted. It only closes access (never opens it); recipient verification for clinical content is never bypassed.
- Contract test `test/flags-kuxf-secure-sharing.test.ts`.

## 2.14.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.sync` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/sync` (KUXF-06). Default ON. Off means apps that adopted the package replay nothing through the sync engine and unregister the OS background task; operations stored on the device stay as they are and nothing is discarded. It is not a safety or readiness flag: the engine never sends an online-only operation and parks every conflict for a person regardless of this flag.
- Contract test `test/flags-kuxf-sync.test.ts`.

## 2.13.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.offline` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/offline` (KUXF-05). Default ON. Off means apps that adopted the package accept no new offline write, draft or read-cache entry; writes already stored on the device still replay and nothing is discarded. It is not a safety or readiness flag: the package refuses online-only operations (payments, dispensing, prescription sign or send, clinical orders, identity changes, result approval or release) regardless of this flag.
- Contract test `test/flags-kuxf-offline.test.ts`.

## 2.12.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.printing` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/printing` (KUXF-08). Default ON. Off means no new jobs through the shared print queue (apps use their existing product print paths); the business transaction is never blocked by it and its record stays available for reprint. It is not a safety or readiness flag.
- Contract test `test/flags-kuxf-printing.test.ts`.

## 2.11.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.biometrics` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for the screen-lock layer of `@kiorly/biometrics` (KUXF-03). Default ON. Off switches the local lock (unlock after the grace period) off and the server session timeout applies. It is not an authentication control and not a safety or readiness flag: it never relaxes or replaces a server step-up or MFA requirement (the client step-up module does not read it), a local biometric result never satisfies a step-up, and no biometric data is stored or sent.
- Contract test `test/flags-kuxf-biometrics.test.ts`.

This release takes the next free minor after the open flag PRs and rebases onto whatever merges first. The shared flag list and the generated flags file are unioned and regenerated, never hand-merged.

## 2.10.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.search` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/search` (KUXF-14). Default ON. Off means apps that adopted the shared helpers use their own existing search and results; no data changes. It is not a safety or readiness flag. Only an explicit `false` disables it (`isSearchEnabled`).
- Contract test `test/flags-kuxf-search.test.ts`.

## 2.9.0 (minor, additive; one shared-capability kill switch)

Registers `kuxf.barcode`, the kill switch of the shared `@kiorly/barcode` capability (KUXF CAP-01, product `all`, class `Module`). Default ON (founder order of 26 Dec 2026), not launch-locked, no gate. OFF only removes camera and hardware scanning (typing the code stays); QR images, GS1 parsing and routing keep working and no data is hidden.

### Added
- Flag key `kuxf.barcode` (scopes global, market, org).
- Contract test `test/flags-kuxf-barcode-2.6.test.ts`.

## 2.8.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.signature` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for the drawn-signature capture of `@kiorly/signature` (KUXF-12). Default ON. Off hides the drawn mark and apps offer the plain tap acknowledgement; receipts, withdrawal and existing records are unchanged, and withdrawal is never gated by this flag. It is not a safety or readiness flag and makes no legal-equivalence claim.
- Contract test `test/flags-kuxf-signature.test.ts`.

Versions 2.5.0 (#40) and 2.6.0 (#42) are reserved by other open PRs; 2.6.0 (#41) and 2.7.0 (#43) are merged. This release rebases onto whatever merges first and takes the next free minor. The shared flag list and the generated flags file are unioned and regenerated, never hand-merged.

## 2.7.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.deep_links` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/deep-links` (KUXF-09). Default ON. Off means apps that adopted the shared resolver open Home for every incoming link; the sign-in redirect keeps its own handling and in-app navigation is unchanged. It is not a safety or readiness flag.
- Contract test `test/flags-kuxf-deep-links.test.ts`.

Versions 2.5.0 (open i18n PR) and 2.6.0 (open `kuxf.network_adaptation` PR) are reserved by other PRs; this release is rebased onto them when they merge first and takes the next free minor.

## 2.6.0 (minor, additive; KUXF kill switch)

### Added
- Flag key `kuxf.network_adaptation` (class `Module`, product `all`, scopes global, market, org, no launch lock, no gate): kill switch for `@kiorly/network-adaptation` (KUXF-07). Default ON. Off means apps use their fixed pre-adaptation transfer defaults; online and offline handling is unchanged. It is not a safety or readiness flag.
- Contract test `test/flags-kuxf-2.6.test.ts`.

Version 2.5.0 is reserved for the open i18n PR (#40); this release is rebased onto it when it merges first.

## 2.4.0 (minor, additive; new product flags)

Registers the flag keys of one new module product (`kiorly-aesthetics`). Default state follows the founder order of 26 Dec 2026 (flags default ON); the single launch-locked key stays OFF until its gate is recorded.

### Added
- Product value `kiorly-aesthetics` in the generated `FlagProduct` union.
- 11 flag keys `aesthetics.*` (class `Module`, except `aesthetics.premium_models` which is `Commercial`), no launch lock, no gate, scopes global, market, org.
- 1 launch-locked key `aesthetics.outcome_prediction` (class `Launch-locked`, gate id `aesthetics-outcome-prediction-validation`), OFF until a human records the gate.
- Contract test `test/flags-aesthetics-2.4.test.ts`.

Default ON is not clinical validation or public activation; the disclosure gate still blocks PRODUCTION surfaces; outcome prediction stays disabled.

### Not changed
- No existing key, class, scope, gate, event, path or field. Safety, kill-switch and readiness controls are not catalogue flags (ADR-025); they stay in the product manifest under its exempt classes.

## 2.3.0 (minor, additive; provider handle-reads wave 3)

One read and one event the Provider uses so it stops reading and writing the Marketplace-owned AnalyticsEvent table. Narrative, semantics and consumer steps: `docs/ANALYTICS_EVENT.md`.

### Added
- `analytics.event.v1` (1.0.0): the versioned read `aggregate` on the handle `analyticsAggregate` (a total per event name plus a breakdown by care type and visit location, scoped by market and optionally by provider; counts only) and the event `analytics.event.recorded.v1` (one tracked anonymous action, idempotent by `eventKey`, CLOSED list of 11 event names, bounded tokens only). Helpers `analyticsTotal`, `analyticsEventKey`, `isAnalyticsEventKey`, `recordAnalyticsEventOnce`.
- `openapi/kiorly-analytics-event.v1.openapi.json` (1.0.0, one GET operation mapped to the signed `service-handle-marketplace` port), generated types `AnalyticsEventApi`, event schema, example and `fixtures/events-v2.4` fixture for `analytics.event.recorded.v1` (producer `kiorly-provider`, privacy `NO_PATIENT_REFERENCE`, scope `CROSS_PRODUCT`), fixtures `fixtures/analytics-event-v1/`, `src/analytics-event.ts` exports.
- Contract tests `test/analytics-event-2.3.test.ts`. `fixtures/analytics-event-v1` is in the published `files`.

### Not changed
- No existing path, event, flag, enum value or field. No flag added.

## 2.2.0 (minor, additive; provider handle-reads wave 2)

One read contract the Marketplace owner serves to the Provider so the Provider stops reading the Marketplace-owned Review table. Narrative, semantics and consumer steps: `docs/REVIEWS_PUBLIC_SUMMARY.md`.

### Added
- `reviews.public-summary.v1` (1.0.0): versioned reads `publicSummary` (per-provider `count`, `ratingSum`, `average` plus the newest public comments, for the practitioner profile) and `orgFeedback` (the newest public feedback rows of one product organisation, for the dental site). Pure helpers `mergeReviewSummaries` and `roundReviewAverage` so the roll-up rule is written once.
- `openapi/kiorly-reviews-public.v1.openapi.json` (1.0.0, two GET operations mapped to the signed `service-handle-marketplace` port, handle `reviewsPublic`), generated types `ReviewsPublicApi`, fixtures `fixtures/reviews-public-summary-v1/`, `src/reviews-public-summary.ts` exports (`REVIEWS_PUBLIC_HANDLE`, contract id, limits, types).
- Contract tests `test/reviews-public-summary-2.2.test.ts`.
- Packaging: `fixtures/growth-owner-v1` and `fixtures/reviews-public-summary-v1` are now in the published `files` (the fixtures consumers convert against).

### Not changed
- No existing path, event, flag, enum value or field. No event added (a pure read contract), so no event registry or classification entry changes. No flag added.

## 2.1.0 (minor, additive; V21 P2 wave 1)

Two read contracts the Marketplace owner serves to the Provider so the Provider stops reading Marketplace-owned tables. Narrative, semantics and consumer steps: `docs/GROWTH_OWNER_READS.md`.

### Added
- `growth.slug-projection.v1` (1.0.0): events `growth.slug.upserted.v1` and `growth.slug.removed.v1` (producer `kiorly`, aggregate `GrowthSlug`, NO_PATIENT_REFERENCE, CROSS_PRODUCT, v2-draft) plus the cursor snapshot read `slugSnapshot`. Pure reducer and lookup `applyGrowthSlugChange`, `resolveGrowthSlug`, `growthSlugKey` so consumers do not rewrite the version rules.
- `growth.widget-policy.v1` (1.0.0): versioned read `widgetPolicy` returning the ACTIVE WIDGET_POLICY (`version`, `publishedAt`, `scope`, `scopeId`, `versionId`, `policy`); 404 `WIDGET_POLICY_NOT_PUBLISHED`; cacheable 60 s.
- `openapi/kiorly-growth-owner.v1.openapi.json` (1.0.0, two GET operations mapped to the signed `service-handle-marketplace` port, handle `growthOwner`), generated types `GrowthOwnerApi`, fixtures `fixtures/growth-owner-v1/`, event examples, `src/growth-owner.ts` exports (`GROWTH_OWNER_HANDLE`, contract ids, types).
- Contract tests `test/growth-owner-2.1.test.ts` (schemas, examples, fixtures, drift against `WIDGET_POLICY`, reducer rules).

### Not changed
- No existing path, event, flag, enum value or field. No flag added (the owner implementation is gated by the existing separation port flags).

## Tooling and pins (W48 / D-F, no wire change; ships with the next release after 2.1.0)

- Production dependencies pinned exactly to the versions the lockfile has always resolved: `ajv` 8.20.0, `ajv-formats` 3.0.1 (were `^8.17.1`, `^3.0.1`, so a consumer's install could resolve a different ajv than the one this package was tested with). `typescript` 5.9.3 and `tsup` 9.0.0 pinned exactly in devDependencies (decide the tarball bytes).
- `scripts/repro-check.mjs` (`npm run repro`): build and pack twice, require byte-identical tarballs; `--expect <sha256>` proves a published tarball is rebuildable. Run in CI.
- `.github/workflows/release.yml` (manual, main only): tag `v<version>` at the dispatched commit, sha256, CycloneDX SBOM, build-provenance attestation, GitHub release assets. It refuses an existing tag or release. `publish.yml` (GitHub Packages) is unchanged and still not executed.
- `test/release-pins.test.ts` guards the pins and `CONTRACTS_VERSION`.
- Audit note: 2.0.0 (commit `c2a96638`, sha256 `3bb5d623745c433b2deb7a30378d59bb01599156a21fbb31a379f97dfe712ec6`) and 2.0.1 (commit `43b86104`, sha256 `d4e3165456ca9b829e6d545ddda2df560fe0db52585b55151d8d6153027ae0cf`) were rebuilt byte for byte from those commits (MEASURED). Neither has a git tag yet; tags are back-filled only after the release workflow's dry-run evidence is reviewed, never moved afterwards. 2.0.1 carries `^` ranges for ajv, so it stays as published; consumers move to 2.0.2 by their own pin PR.

## 2.0.1

- `clinic.migration_hub_v1` is ENABLED by default (founder decision, 21 Dec 2026): class Commercial, no launch lock, no gate. Scopes unchanged (global, market, org).

## 2.0.0 (MAJOR, BREAKING: legacy brand spelling removed from every wire name)

Founder rule (12 Dec 2026): Kiorly names only; nothing old is accepted and there is no alias window. Every wire enum value, header, flag key, product value, OpenAPI file name, schema `$id` host and exported identifier that carried the retired brand word now carries `Kiorly`. Spelling only: every flag keeps its class, scopes, launch lock, default, dependencies and gate (verified entry by entry against 1.91.1), and no field, path shape or enum membership changed. Producers and consumers MUST upgrade together; a 1.x peer and a 2.0.0 peer will reject each other's wire values (that is intended).

### Mapping (old to new; all case-preserving: `kiorex`/`Kiorex`/`KIOREX` become `kiorly`/`Kiorly`/`KIORLY`)

| Kind | Old | New |
|---|---|---|
| Header | `X-Kiorex-Product-Key` (`CONTROL_PLANE_PRODUCT_KEY_HEADER`) | `X-Kiorly-Product-Key` |
| Header | `X-Kiorex-Enrolment` (`INTAKE_ENROLMENT_HEADER`) | `X-Kiorly-Enrolment` |
| Header | `X-Kiorex-Contract-Version` | `X-Kiorly-Contract-Version` |
| Header | `X-Kiorex-Org-Id` | `X-Kiorly-Org-Id` |
| Header | `X-Kiorex-Psp-Signature`, `X-Kiorex-Psp-Timestamp` | `X-Kiorly-Psp-Signature`, `X-Kiorly-Psp-Timestamp` |
| Wire enum | `KIOREX_MARKETPLACE` (booking source, operating mode) | `KIORLY_MARKETPLACE` |
| Wire enum | `KIOREX_WHATSAPP` (booking and consent channel) | `KIORLY_WHATSAPP` |
| Wire enum | `KIOREX_VAULT` (consent channel) | `KIORLY_VAULT` |
| Wire enum | `KIOREX_BOOKING`, `KIOREX_APP`, `KIOREX_OPS`, `KIOREX_CURATED`, `KIOREX_TELEMEDICINE` (issuer kind), `KIOREX_ORDERS`, `KIOREX_LISTING` | `KIORLY_BOOKING`, `KIORLY_APP`, `KIORLY_OPS`, `KIORLY_CURATED`, `KIORLY_TELEMEDICINE`, `KIORLY_ORDERS`, `KIORLY_LISTING` |
| Wire enum | event `target` `KIOREX` | `KIORLY` |
| Product value | `kiorex`, `kiorex-account` (flag product, per-purpose product lists) | `kiorly`, `kiorly-account` |
| Flag keys (42) | `kiorex.<name>` (36), `clinic.kiorex_listing`, `pharmacy.kiorex_orders`, `lab.kiorex_bookings`, `nurse.individual_kiorex_listing`, `kiorex.category.*` | the same with `kiorly` (full list in the PR description; matches `Docs/FLAG_KEY_RENAME.md` in the marketplace) |
| `FLAGS` constants | `FLAGS.KIOREX_*` | `FLAGS.KIORLY_*` |
| Identifiers | `kiorexStatus`, `kiorexPatientRef`, `kiorexReviewId`, `kiorexRef`, `KiorexReview`, `KiorexEventEnvelope`, `kiorexReceiveOutboxEvent`, `kiorexOutboxEvent`, `kiorexVerifyFamilyGrant` | `kiorly*` / `Kiorly*` |
| Event field/table names | `kiorex_listing`, `kiorex_orders`, `kiorex_bookings`, `kiorex_whatsapp` | `kiorly_*` |
| OpenAPI files | `openapi/kiorex-{communications,control-plane,growth,partner-intake,provider-onboarding,reference-catalogue,vertical-grants,vertical-reliability,webhooks}.v1.openapi.json` | `openapi/kiorly-*.v1.openapi.json` |
| Consumer contract | `consumer/kiorex-consumer-contract.json` | `consumer/kiorly-consumer-contract.json` |
| Schema `$id` host | `contracts.kiorex.com` | `contracts.kiorly.com` |
| Env var names in docs/examples | `KIOREX_RECORD_SHARE_HMAC_SECRET`, `KIOREX_OUTBOX_WEBHOOK_URL`, `KIOREX_WORKSPACE_CHECK_*`, `KIOREX_OIDC_ISSUER` | `KIORLY_*` |
| Dev registration (never production) | `kl_dev_kiorex` / `dev_kiorex_secret_change_me` | `kl_dev_kiorly` / `dev_kiorly_secret_change_me` |

### Changed
- `CONTRACTS_VERSION` 2.0.0. Generated events, flags, types and OpenAPI-derived sources regenerated from the renamed definitions.
- The webhook HMAC test vector body (target and booking source) and its expected signature were recomputed with the unchanged formula (`sha256 HMAC over "<timestamp>.<body>"`); the algorithm is not changed.
- Removed stray tracked `*.ts-E` sed backup files under `test/`.

### Not changed
- `LICENSE` copyright holder line and this file's historical entries keep their original wording.

### Consumer upgrade
Release order and checks: see the contracts release plan (private). Remove marketplace `toWire`/`fromWire`, `toContractProduct`, `toContractIssuerKind` and the header fallbacks when bumping to 2.0.0.

## 1.91.1 (patch, additive)

### Added
- Flags `clinic.enterprise_org`, `clinic.passport_portal_v1` and `clinic.passport_identity_v1` (kiorly-clinic, Launch-locked, global/market/org, default OFF). The Clinic already enforced them but they were missing from the catalogue, so super-admin Feature flags could not list or gate them. Enabling stays per organisation through the MFA step-up gate.

## 1.91.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Wave 1 package W1-CON-2 of programme KIORLY_I18N_FR_ES: rollout flags, additive wire widening to `ar | en | fr | es`, and a four-language notify layer (1.8.0). Arabic and English behave exactly as before; nothing in this release turns French or Spanish on.

### Added
- Flags `platform.i18n_fr` and `platform.i18n_es` (product `all`, scopes global/market/org, class Launch-locked so the code default is OFF, gate NEEDS_HUMAN). The plan names class Module; the catalogue invariant allows a default-OFF code default only for launch-locked flags.
- `localeSupportFromFlags` and `I18N_LANGUAGE_FLAGS` in `@kiorly/contracts/i18n`: computes `LocaleSupport` from the evaluated flags (fails closed; selectable only, messaging and indexing are separate options).
- Notify: `resolveRecipientLocale`, `resolveTemplateLocale`, `templateLocales`; `simpleTemplate` accepts optional `fr`, `es`, `review`, `version`, and per-language `subject` / `title`; `TemplateDefinition.version` and `localeReview`; `NotificationServiceOptions.localeSupport`; `NotificationIntent.initiator` (audit-only); `templateVersion` on `RenderedMessage`, `Attempt` and `AuditRecord`, `requestedLocale` on `RenderedMessage` and `AuditRecord`; `TemplateRegistry.versionOf`.

### Changed (additive)
- Wire: `locale` / `preferredLocale` enums in `CommunicationRequested`, `LabOrderPlaced`, `SeoQualityGateFailed`, the communications OpenAPI request and recipient, and the survey token claim now read `ar | en | fr | es` (values appended; old values keep their meaning; generated types regenerated). Older consumers that validate against 1.90.0 or earlier must not be sent `fr` or `es` (use `toLegacyLocale`).
- Notify `LOCALES` / `Locale` now come from the language registry (`ar | en | fr | es`). A recipient locale outside the four is still refused (`PARAM_MISSING recipient.locale`). Rendering resolves the language per template (see docs/NOTIFICATION_LAYER.md); with the default support map a French or Spanish recipient is rendered in English (audited as requested fr, rendered en).
- Notify default push / in-app title: `Kiorly` (Arabic `كيورلي`), replacing the retired brand word. Email HTML direction comes from the registry.
- `NOTIFY_LAYER_VERSION` 1.8.0, `CONTRACTS_VERSION` 1.91.0.
- Test helper `additiveOf` accepts an append-only `enum` growth (the earlier-baseline additive proofs otherwise reject any widened value set).

### Not changed
- Growth-config schemas (`MARKET_PROFILE`, `SEO`, `MARKET_GROWTH`, `ASSISTANT_POLICY`) and the supplier / Pay `{ en, ar }` instruction objects: they are separate data models (a market's content languages), not the wire `locale` field; a later package widens them with their consumers.

## 1.90.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Shared four-language contract for programme KIORLY_I18N_FR_ES (Arabic, English, French, Spanish). New subpath `@kiorly/contracts/i18n` (also `import { i18n } from "@kiorly/contracts"`). Isomorphic: no Node-only imports. No wire change: existing `locale: "ar" | "en"` fields in events, OpenAPI and generated schemas are untouched, and no flag was added (the per-language rollout switches are the `LocaleSupport` data type; flag wiring is a later additive step).

### Added
- Language registry (`ar`, `en`, `fr`, `es`): stable ids, autonyms (no flags), direction, CLDR plural categories, numbering (Western digits by default), formality (`vous` / `usted`), approved fallback order, `extendRegistry` for a fifth language, `LocaleSupport` rollout switches (default: ar and en on, fr and es off), `toLegacyLocale` for older ar/en-only clients.
- BCP 47 parsing and normalisation (`fr-FR`, `fr-CA`, `es-ES`, `es-MX`, `es-419`, `ar-EG`, `en-GB`), allowlist match to a language id, regional-to-base tag chains.
- Accept-Language parsing with q-values (RFC 9110, bounded) and negotiation over selectable languages.
- Preference resolution: explicit URL language (this view only) > saved account > device > browser/OS > market default (Arabic for Egypt) > platform default; only `explicitLocaleChoice` may persist.
- Fallback policy per content domain (`ui`, `error`, `marketing`, `seo`, `messaging`, `clinical`, `consent`, `financial`, `legal`): regional > base > approved source; critical domains never serve unreviewed text (`pickText`, `ReviewStatus`).
- Versioned bundle manifest (`kiorly.i18n.bundle/1`), validation, selection, staleness and a non-cryptographic content fingerprint.
- Number, money (minor-unit safe, integer arithmetic, EGP exponent from Intl), date (Africa/Cairo, Gregorian) and plural helpers; `parseFormattedMinorUnits` proves 699 / 6,990 / 29,990 EGP survive display in every language.
- Pseudo-localisation (`pseudoLocalize`, `pseudoLocalizeTree`) and the L01 coverage-matrix builder (`buildCoverageRows`, `renderCoverageMarkdown`); CLI `scripts/i18n-tools.mjs` (`npm run i18n:pseudo`, `npm run i18n:coverage`).

### Compatibility
- Older clients keep working unchanged. A response for an ar/en-only client maps fr and es to `en` with `toLegacyLocale`. Bundles for fr and es carry `minClientContract >= 2`.

## 1.89.1 (patch, additive)

### Added
- Flag `clinic.free_forever_v1` (kiorly-clinic, Launch-locked, global/market/org, default OFF): Free Forever plan overlay with intent-only upgrade and a never-delete downgrade. No payment is collected by this flag.

## 1.89.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

e-Prescription and Digital Trust domain events (spec section 34). These events were authored as 1.85.0 on the `etrust/wp9-events` branch; main moved on to 1.88.1 before the branch merged, so they are re-versioned to 1.89.0. Content is unchanged by the re-version.

### Added
- 34 new `v2-draft` event schemas with examples, all `NO_PATIENT_REFERENCE` and `CROSS_PRODUCT`. Closed objects with ids, closed codes and times only; no patient reference, drug names, free text, tokens or keys. `PrescriptionIssued` and `PrescriptionSuperseded` are unchanged. New Kiorly names `PrescriptionShared`, `PrescriptionRevoked` and `MedicationFullyDispensed` sit beside `PRESCRIPTION_SHARED`, `PrescriptionCancelled` and `DispenseCompleted`, which keep their wire names and are co-emitted until a reviewed major retires them. No producer emits any of these yet.

## 1.88.0 (minor; registry publish deferred, consumers use the vendored tarball)

Package rename (founder rule, 12 Dec 2026): `@kiorex/contracts` is now `@kiorly/contracts`; GitHub repo `mshall/kiorly-contracts`. Tarball is `kiorly-contracts-1.88.0.tgz` (from `npm run pack:local`).

### Changed
- `package.json` name, repository URL, README, docs, CI publish scope (`@kiorly`) and in-text package references use the new name. `./notify` and every other subpath export are unchanged.
- No wire change: event types, schema ids, flag keys (`kiorex.*`), headers (`X-Kiorex-Contract-Version`) and enum values are untouched. Kiorly-named aliases for those wire ids are a later additive step and are not in this release.

### Migration
- Consumers still on `@kiorex/contracts` keep working from their vendored old tarballs (`kiorex-contracts-<version>.tgz`); nothing was removed or republished. Switch by changing the dependency to `file:...kiorly-contracts-1.88.0.tgz` and imports from `@kiorex/contracts` to `@kiorly/contracts`; do not delete the old tarballs until every consumer has moved.

## 1.87.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Depth Master section 06 events (2026-12-12). Four events and four flags, all default OFF and launch-locked.

### Added
- Events `ResultReviewed` (Clinic or Lab: the responsible team reviewed a released result version; a sent message never closes a review), `RecallInstructionIssued` (clinician-approved follow-up, repeat care or vaccination), `PrescriptionClarificationRequested` (Pharmacy to Clinic) and `PrescriptionClarificationAnswered` (Clinic to Pharmacy). Identifiers, closed codes and times only: no free text, no clinical content, no names.
- Flags `clinic.continuity_events`, `lab.continuity_events`, `pharmacy.rx_clarification`, `clinic.rx_clarification`.

## 1.86.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

`openapi/kiorly-entitlement-ledger.v1.openapi.json` (draft 0.1.0): the Dispensing Entitlement ledger API of the e-Prescription and Digital Trust programme (WP5): `register`, `reserve`, `commit`, `release`, `correct` and a balance read. Prescription- and line-level authorised, dispensed, reserved and remaining quantities; per-call idempotency keys; reservation expiry; refill interval; stable rejection codes. Quantities and validity only (closed objects, no patient or clinical content). Nothing else changes. Pharmacy ships the first implementation behind an OFF flag; the Platform verification gateway (WP4) hosts the issuer-of-record ledger. A client that cannot reach the ledger must block digital dispensing.

## 1.85.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

V5.1 workforce flags (2026-12-12). Default OFF, launch-locked; recommend or draft only.

### Added
- `nurse.replacement_suggestions` (kiorly-nurse, Launch-locked, depends on `nurse.edition`): read-only replacement candidate ranking over the shared workforcePlan engine; clinical eligibility is a hard rule; never assigns by itself.
- `nurse.payroll_draft` (kiorly-nurse, Launch-locked, depends on `nurse.edition`): payroll DRAFT report; never pays, never files payroll tax.

## 1.84.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Product identity adoption (Universal Identity Framework): `LocalIdentityRecord` v1 (`identity/identity-mapping.v1.schema.json`), `proposeMapping` and read-only `dryRunMapping` with a `RegistryResolver` port. Standalone-safe: an absent or failing registry leaves records UNMAPPED. No flags, events or writes.

## 1.83.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Business briefing purposes `FI_BRIEFING_DAILY` and `FI_BRIEFING_WEEKLY` (Kiorly products only), templates `<product>.fi_briefing_daily` and `<product>.fi_briefing_weekly` with `org`, optional `date` and signed `link`. The hub needs 1.83.0 before a product sends them.

## 1.82.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Surgical Care & Medical Travel programme flags (2026-12-08). Default OFF; scaffolds only.

### Added
- `kiorex.surgical_care` (kiorex, Launch-locked): surgical marketplace / case / quotation / readiness APIs. Gate: clinical governance + Egypt healthcare advertising/tourism counsel + synthetic pilot (NEEDS_HUMAN).
- `kiorex.surgical_travel` (kiorex, Launch-locked, depends on `kiorex.surgical_care`): MANUAL travel reservation APIs. Gate: partner contracts + tourism licensing + MANUAL ops rehearsal (NEEDS_HUMAN).

## 1.81.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

E34 insurance programme flags (2026-12-08). Default OFF; scaffolds only.

### Added
- `kiorex.patient_insurance` (kiorex, Launch-locked): patient insurance memberships / profile (last4+hash). Gate: PDPL + no simulated-as-approved + OCR vendor before card capture (NEEDS_HUMAN).
- `kiorex.insurance_control_center` (kiorex, Launch-locked, global): Ops Insurance Control Center. Gate: ops lifecycle honesty + secret refs only.

## 1.79.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Consent-based patient marketplace acquisition (ADR-110). Default OFF; never auto-creates Kiorex accounts.

### Added
- `patients.marketplace_acquisition` (kiorly-clinic, Launch-locked, gate: Egypt counsel + 18-provider pilot + MessagingHub templates — NEEDS_HUMAN). Distinct from `patients.whatsapp_onboarding` (clinic self-registration).
- `kiorex.patient_acquisition_activation` (kiorex, Launch-locked, depends on `patients.marketplace_acquisition`): activation landing / link-or-activate surface.

### Pack note
`npm run pack:local` must follow `npm run generate && npm run build`. An earlier Clinic vendor of 1.79.0 shipped `flags/catalogue.json` (271) with a stale `dist` FLAG_CATALOGUE (137, missing orgScope rows). Repack after build before vendoring.

## 1.78.0 (minor; additive except one draft-API reshape, see below; registry publish deferred, consumers use the vendored tarball)

The onboarding API now matches what the platform serves (five mismatches found by the Clinic's signed client against 1.72.0).

### Added
- `ProviderApplication`: `orgRef`, `revision`, `expiresAt`, `riskSignals`, `restrictedCapabilities`; `ApplicationTask`: `dependsOn`, `expiresOn`.
- `ActivationDecision` (applicationId, risk, unmetMandatory, restrictedCapabilities, gates).
- OpenAPI: the product-facing base path `/api/v1/partners/v1`, signed with the Kiorly request signature and `X-Kiorly-Org-Ref`; the organisation is always the authenticated one (CreateProviderApplication has no orgRef). Ops routes are not part of this contract.

### Changed
- `policyPackVersion` max length 60 → 255 on ProviderApplication, ActivationGate and the ProviderApplicationStatusChanged event (the engine composes one version per policy layer). Widening only.
- **Draft API reshape (no released consumers)**: `GET /provider-applications/{applicationId}/activation-gates` answers the `ActivationDecision` object instead of a bare `ActivationGate[]`.

## 1.77.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

### Added
- `kiorex.provider_applicant_portal` (OB-14): kiorex, scopes global/market, launch-locked, **default OFF** (a new applicant-facing surface). OFF: applicants cannot start or change applications; ops routes unchanged.
- `kiorex.onboarding_ai_consultant` (OB-35): kiorex, class AI, launch-locked OFF (every AI-class flag is, since 1.70.1), depends on the portal flag. Non-clinical recommendations only; clinical AI stays OFF.

## 1.76.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

### Added
- `pharmacy.credential_events` (OB-26: the Pharmacy sends ProviderCredentialStatusChanged for its pharmacist credential register only when ON): kiorly-pharmacy, scopes global/market/org, launch-locked, **default OFF**. Gated on the Kiorex consumer being proven end to end, like `clinic.credential_events`.

## 1.75.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

### Added
- Flags `lab.credential_register` (OB-27: staff credential register on engines credentialExpiry, maker-checker verification, release gated on a valid signatory credential) and `lab.credential_events` (OB-28: ProviderCredentialStatusChanged from the Lab outbox, no PHI; depends on the register). Both launch-locked, default OFF.

## 1.74.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

### Added
- `clinic.onboarding_engine` (the Clinic onboarding engine adoption), `clinic.credential_events` (OB-24: credential events leave the Clinic only when ON) and `clinic.org_import_receiver` (OB-25: the org import receiver answers 403 when OFF): kiorly-clinic (Clinic and Nurse editions), scopes global/market/org, launch-locked, **default OFF**.

## 1.73.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

### Added
- `clinic.credential_expiry_v2` (Clinic modification CM08, licence-expiry notices) and `clinic.data_retention_v2` (CM09): kiorly-clinic, scopes global/market/org, **default OFF** (launch-locked; see 1.71.0 for why not class Module). Blocking an expired credential stays a safety control, never a flag (ADR-025).
- `clinic.onboarding_provider_policy` (OB-22): gates the ON-04 provider-policy strip and the Clinic document-intelligence route, which reached the live pilot path without a flag; default OFF.
- OB-02 in the engine's shape (engines 0.14.0): `types/provider-policy-layers.schema.json` and `policy-packs/provider-onboarding/EG.layers.json` (`{ layers }`: country x vertical layers with version, effective dates, status, two approvers, change reason, regulatory review, patch; the engine's EGYPT_POLICY_LAYERS 1.1.0 with separate syndicates per profession, every mapping NEEDS_COUNSEL_REVIEW). `providerPolicyLayers(market)` fails closed; `validateProviderPolicyLayers()`. The 1.72.0 flat pack stays for compatibility.
- Registry name `PHYSIO_SYNDICATE` (the engine's); `PHYSIOTHERAPY_SYNDICATE` from 1.72.0 is deprecated.

## 1.72.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Provider onboarding and credentialing, wave 1 (onboarding verification and completion backlog, 4 Dec 2026). Nothing removed or renamed.

### Added
- **OB-04 canonical domain model**: `types/provider-domain.schema.json` with nine distinct business entities (LegalEntity, Facility, Tenant, Professional, Employee, Affiliation, MarketplaceProvider, BillingAccount, SettlementBeneficiary) plus ProviderApplication, ApplicationTask, CredentialEvidence and ActivationGate. Entities refer to each other by id only; persons are Passport subject references; no national ids, bank numbers or tax-authority fields (ADR-011); credentials are evidence records, never token claims (ADR-029). `validateProviderDomain()`.
- **OB-05 lifecycle events**: `ProviderApplicationStatusChanged`, `ProviderCredentialStatusChanged` (Kiorex and every product), `ProviderActivationChanged` (partial activation and restriction per organisation, facility, service or professional). Each carries `eventVersion`, `correlationId` (required) and `causationId`, ids and codes only (NO_PATIENT_REFERENCE, CROSS_PRODUCT). The Clinic-specific ProviderVerificationDecided / UpdateRequested are unchanged.
- **OB-02 policy packs as data**: `types/provider-policy-pack.schema.json`, `policy-packs/provider-onboarding/EG.json` (the engine's EG pack 1.0.0, unchanged content; the OB-03 regulator corrections come as a new pack version), `providerPolicyPack(market)` which FAILS CLOSED for a market with no pack, `validateProviderPolicyPack()`.
- **Onboarding API**: `openapi/kiorex-provider-onboarding.v1.openapi.json` (idempotent create with a required Idempotency-Key, submit, task evidence, activation gates); types as `ProviderOnboardingApi`.
- **Flags** `kiorex.onboarding_document_intelligence` and `kiorex.onboarding_whatsapp`: launch-locked OFF (verification N-1 and N-3).

## 1.71.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Flags for the founder-approved Clinic modifications. Nothing removed or renamed.

### Added
- `clinic.branch_hours_v2` (CM03), `clinic.patient_profile_v2` (CM04), `clinic.insurance_v2` (CM06), `clinic.invoice_lifecycle` (CM07), `clinic.accountant_export` (CM10): product kiorly-clinic, scopes global/market/org, no dependencies, **default OFF**.
- They are class `Launch-locked` rather than `Module`: in this contract only a launch-locked flag evaluates OFF with no snapshot (every other class defaults ON). The founder enables each per organisation through a Kiorex snapshot with the gate recorded; an org or market OFF still wins.

## 1.70.1 (patch; registry publish deferred, consumers use the vendored tarball)

AI features never default ON (founder rule: clinical AI is OFF; verification report 4 Dec 2026).

### Changed
- Every AI-class flag is now launch-locked OFF, so with no Kiorex snapshot it evaluates OFF (`no_snapshot_launch_locked`); a snapshot turns it on only with its gate satisfied. Keys: `ai_assistant`, `clinic.ai_scribe`, `clinic.no_show_risk`, `pharmacy.forecasting`, `patients.voice_draft`, `patients.id_ocr_draft`, `kiorex.review_ai_moderation` (the last one already said "Default OFF" in its note but evaluated ON).
- Consumers: a product that relied on the code default to show one of these features now shows it OFF until Kiorex records the gate. Keys, classes and scopes are unchanged.

### Added
- `test/ai-flags-off-1.70.1.test.ts`: every AI-class flag is launch-locked with a written gate and evaluates OFF with no snapshot.

## 1.70.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Reference catalogue kinds for Kiorly Radiology and Kiorly Dental (E20 Clinical Terminology). Nothing removed or renamed; existing kinds keep their place.

### Added
- `REFERENCE_CATALOGUE_KINDS` gains `RAD_LOINC_PLAYBOOK` (LOINC/RSNA Radiology Playbook: LOINC imaging procedure codes with RadLex Playbook attributes) and `DENTAL_PROCEDURE_CURATED`.
- `DENTAL_PROCEDURE_CURATED` is a Kiorex-curated list (codes `KXD-` and four digits), not a licensed standard: CDT is licensed by the ADA for a fee and SNOMED CT needs a national or affiliate licence that Egypt does not hold, and no free dental procedure system fits. Optional `mappedSystem` / `mappedCode` only where a licence is on file.
- Payload types `ReferenceRadiologyProcedurePayload` and `ReferenceDentalProcedurePayload`; `DENTAL_PROCEDURE_CATEGORIES`, `DENTAL_TOOTH_SCOPES` (teeth in FDI notation, ISO 3950), `DENTAL_PROCEDURE_CODE_PATTERN`, `isValidDentalProcedureCode`.
- Licence codes `LOINC_RADLEX_LICENCE` (LOINC licence plus the RSNA RadLex licence) and `KIOREX_CURATED`; `RADLEX_LICENCE_URL`.
- No catalogue content ships: the platform import stays empty until the founder records the dataset file and its licence check.

## 1.69.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Worded forms can reach the patient app (S03, KVF 1.10.0). Nothing removed or renamed; a template without a body validates and digests as before.

### Added
- `types/form-template` `body` (optional): the full wording the patient reads (e.g. a consent text), `{en, ar}` both required when present, 1 to 20000 characters each. KVF 1.10.0 includes it in `templateDigest`, so the patient signs against exactly the text the app shows.
- `types/form-template` `requiresLegalReview` (optional boolean, KVF 1.10.0).

## 1.68.0 (minor; backward compatible)

Survey links that fit real names (wc-pharmacy report: a 30-letter Arabic pharmacy name, or any providerRef with cuid ids, overflowed 256 characters and `signSurveyToken` threw).

### Changed
- `SURVEY_TOKEN_PATTERN` and the `linkToken` variable type allow up to 512 characters (were 256).
- `orgName` is optional in survey claims: without it Kiorex shows the provider's listing or registration name. Products should leave long names out rather than truncate.
- Tokens signed before 1.68.0 (name inside, up to 256) still read and verify unchanged.

## 1.67.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

The patient feedback engine (assigned 1.65.0 by close-platform; released as 1.67.0 because 1.66.0 shipped first): the patient is asked once, by Kiorex, after any service. Nothing removed or renamed.

### Added
- Event `ProviderRatingUpdated` (producer kiorex, NO_PATIENT_REFERENCE, CROSS_PRODUCT): `ratingId`, `providerType` (CLINIC_DOCTOR, NURSE, PHYSIO, PHARMACY, LAB, RADIOLOGY, DENTAL), `providerRef`, `orgRef?`, `average`, `count`, `distribution` (1-5), `dimensions` (average per key), `lowScoreReviewRef?` (opaque id of a new 1-2 star review, so a product may open an internal complaint), `updatedAt`. Never text, tags, a patient or a visit.
- Verticals fragment 0.4.0: `POST /ratings` (product side, signed by Kiorex): the ProviderRatingUpdated data plus `eventId`; idempotent on eventId, an older `updatedAt` is ignored.
- `SurveyClaims.providerRef` (optional, wire key `r`): the provider's public Kiorex listing, so a survey link's review lands on that profile. Tokens without it are byte-for-byte unchanged.
- Flags `kiorex.patient_feedback` (kiorex, Module, ON: survey links open the one review form; the 0-10 recommend answer still reaches the product's POST /surveys/{surveyRef}/responses unchanged) and `kiorex.review_ai_moderation` (kiorex, AI, OFF, depends on the engine; may only hold a comment for human review).

## 1.66.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Private patient reliability record. Founder decision 4 Dec 2026: providers never rate patients publicly ("Lets not build a patient full rating as this is gonna be badly impacting"); Kiorex keeps a private, fact-based record instead. Nothing removed or renamed.

### Added
- Flags (kiorex, Launch-locked, gate GREL1 "counsel review (Egypt data protection law 151/2020, medical ethics) before production"): `kiorex.patient_reliability`, `kiorex.valued_patient_badge`; `kiorex.reliability_deposit_rule` (GREL1 + GREL2 founder sign-off of the threshold and amount; depends on `kiorex.pay_deposits`; never blocks a booking, never for urgent or emergency visits, live payments stay OFF).
- `openapi/kiorex-vertical-reliability.v1.openapi.json` (product to Kiorex, signed like the Health Passport partner routes, organisation-scoped): `POST /reliability/indicator` (RELIABLE | NEW | NOTE with factual AR/EN text, counts only, for the patient of one active booking at the caller; audited), `POST /reliability/excuse`, `POST /reliability/badge` (valued patient, positive only, shown only with the patient's consent), `POST /reliability/conduct-reports` (private report to Trust & Safety).
- Event `VerticalVisitOutcome` (producers Dental, Radiology, Clinic for Nurse and Physio; no patient reference): ATTENDED | NO_SHOW | LATE_CANCELLED, optional payment SETTLED | OVERDUE and `urgent`. Kiorex applies it only to a booking made in the Kiorex app at the sending organisation.

## 1.64.1 (patch, documentation only)

### Fixed
- The 1.64.0 note wrongly called the 1.63.0 survey link superseded. It is the design: products sign sv1 tokens and send REVIEW_INVITATION with the SURVEY link, and Kiorex's `/survey/:token` is the one review form (kiorex-reviews). No schema, flag or helper changed; nothing was removed.

## 1.64.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

One consistent switch per product for emitting the six cross-product vertical events to Kiorex. Nothing removed or renamed.

### Added
- `dental.vertical_events`, `radiology.vertical_events`, `pharmacy.vertical_events`, `clinic.vertical_events` (Launch-locked, default OFF, gate VE-WC: the wc-e2e suite proves the Kiorex consumers of 1.59.0 end to end, plus founder approval). They replace product-local switches (Pharmacy's KX_EMIT_VERTICAL_EVENTS, a Dental-local key of the same name). The Clinic emits for its Nurse and Physio organisations; the event's `product` names which. The consumer side (`kiorex.vertical_events`) stays ON.

### Note (corrected)
- The 1.63.0 survey link stays in use: products keep signing sv1 tokens and sending REVIEW_INVITATION with the SURVEY link; Kiorex's `/survey/:token` opens the one review form (kiorex-reviews, with `kiorex.patient_feedback` ON), and the 0-10 score still reaches the product's `POST /surveys/{surveyRef}/responses` unchanged.

, additive; registry publish deferred, consumers use the vendored tarball)

The shared Kiorex survey page behind review-invitation links (wave 2). Nothing removed or renamed.

### Added
- `src/survey-token.ts`: `signSurveyToken`, `readSurveyToken`, `verifySurveyToken` and `SURVEY_TOKEN_PATTERN`. Token "sv1" + base64url(claims) + HMAC-SHA256 signature with the secret the product already uses for its webhooks to Kiorex (selected by the client key in the claims; current and previous secret during rotation). Claims: product, client key, organisation reference and public name, survey reference, expiry, language; never a person.
- Verticals fragment 0.3.0: `POST /surveys/{surveyRef}/responses` (product side, signed by Kiorex): `{responseId, nps 0-10, comment?, answeredAt}`, idempotent on responseId, 409 ALREADY_ANSWERED.
- Flag `kiorex.survey_page` (kiorex, Module, ON).

### Changed (backward compatible)
- `linkToken` variable type: up to 256 characters (was 128), so a self-contained survey token fits the review invitation's `link`.

; defaults change, no key removed or renamed)

Founder decision FC-WC (4 Dec 2026, relayed by the programme coordinator): "For the clinic gaps apply them as well for the new features".

### Changed
- `clinic.digital_forms` (S03), `clinic.feedback` (S08), `clinic.credential_alerts` (S12) and `clinic.data_requests` (S19): class Module, default ON, no launch lock, gate FC-WC removed. General clinics (including Dr Ahmed's organisation, through its product's own rollout) get them like Dental, Radiology and Pharmacy.
- `clinic.group_sessions` (T05): the `pack_physio` org scope is removed, so group classes with capacity are available to every clinic (default ON).

### Added
- `clinic.insurance_claims` (S06, kiorly-clinic, Module, ON): insurance for general clinics with MANUAL or MOCK payers (REAL only after sandbox evidence).

### Unchanged (always OFF)
- Dictation and clinical AI, live payments (`*.kiorly_pay*`), controlled drugs, eRx legal validity (`dental.erx_handoff`), and `clinic.session_plans` (gate GKN1, a separate clinical sign-off; N09 pause and extend stay with it). S18 and S20 carry no flag.

, additive; registry publish deferred, consumers use the vendored tarball)

Review invitations can open the survey in hub-primary mode (Pharmacy follow-up, wave 2). Nothing removed or renamed; an invitation without a link renders as before.

### Added
- Deep-link kind `SURVEY` (`deepLink.ref` = opaque signed survey token).
- `REVIEW_INVITATION` template (`<prefix>.review_invitation`): optional `link` variable (`linkToken`). The hub renders it as `<survey base><token>`; when a request carries `deepLink {kind: SURVEY, ref}` and no `link`, the hub uses the ref. Without a configured https base the link is left out and the wording stays link-free (a message never carries a bare token).

## 1.60.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Hub templates for Kiorly Radiology and Kiorly Pharmacy (wave 2). The hub already registers every catalogue template under every product prefix, with one product-neutral wording per purpose (the organisation is a variable); the purpose table did not list these products, so `templateKeyFor` returned nothing and their sends fell back to TEMPLATE_UNKNOWN. Nothing removed or renamed; Dental's keys and wording are unchanged.

### Added
- `kiorly-radiology` may use `WAITLIST_OFFER` (`radiology.waitlist_offer`: org, date, time required), `RECALL_REMINDER` (`radiology.recall_reminder`: org required) and `REVIEW_INVITATION` (`radiology.review_invitation`: org required).
- `kiorly-pharmacy` may use `REVIEW_INVITATION` (`pharmacy.review_invitation`: org required); `RECALL_REMINDER` was already allowed.
- Wording stays purpose-only (organisation, date, time), EN and AR, consent rules per purpose unchanged (REVIEW_INVITATION is marketing class and opt-in).

## 1.59.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Vertical world-class programme, wave 2: Kiorex receives the six cross-product vertical events (1.56.0) so products can switch emitting on (wave 3). Nothing removed or renamed; event schemas are unchanged.

### Added
- Flag `kiorex.vertical_events` (kiorex, Module, default ON): Kiorex consumes `VerticalBookingHeld`, `VerticalBookingHoldResolved`, `FormSubmitted`, `InsuranceClaimStateChanged`, `SerialDispensed` and `AssessmentScored` idempotently on `eventId`. Where an event matches a patient-facing read model (a hold or booking the patient made in the Kiorex app, a form receipt for a patient known by their organisation-local key) it updates it; every other event is acknowledged and recorded. Off: all six are acknowledged and recorded only (never dead-lettered).

## 1.58.1 (patch)

### Fixed
- The example GTIN in `types/gs1-serial.schema.json` and the `SerialDispensed` event example was `06223000000017`, which fails the GS1 check digit; it is now `06223000000014`. A test checks every GTIN in the published examples (types, events, openapi, fixtures and the generated event examples) with `isValidGtin`. Schemas and payload shapes are unchanged.

## 1.58.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Vertical world-class programme, wave 2 (N04). Products had no way to check the Kiorex family grant that `GET /patients/{patientRef}/family-view` (1.57.0) requires. Nothing removed or renamed; 1.57.0 requests and answers are unchanged.

### Added
- `openapi/kiorex-vertical-grants.v1.openapi.json` (DRAFT): Kiorex-hosted `POST /api/v1/vertical/grants/verify {grantRef, orgRef, patientRef}` -> `{grantRef, status: ACTIVE | PENDING | EXPIRED | REVOKED | UNKNOWN, scopes, expiresAt?, checkedAt}`. Signed like the Health Passport partner routes (single-use nonce; Clinic per-organisation key with `X-Kiorly-Org-Ref`, Dental and Radiology by partner registration). No PHI and nothing about the family member. `UNKNOWN` also covers a grant for another patient or an organisation where the owner has no confirmed booking.
- Flag `kiorex.vertical_grant_verify` (kiorex, Module, default ON): 403 FEATURE_DISABLED when off.
- The family-view route now says how to use it: answer only on `ACTIVE` with `VIEW`; otherwise, and when Kiorex is unreachable or answers 403, 409 GRANT_NOT_ACTIVE (fail closed).

## 1.57.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Vertical world-class programme, wave 2 (wc-patient; coordinator decision 4 Dec 2026: wave 2 sessions pin 1.57.0). The patient-side reads Kiorex needs to offer online booking, forms, plans, home exercises and the family view for Kiorly Dental, Radiology, Nurse and Physio. Nothing removed or renamed; 1.56.0 requests and answers are unchanged.

### Added (`openapi/kiorly-verticals.v1.openapi.json`, fragment version 0.2.0, all DRAFT until a product serves them behind its flag)
- `GET /providers?product=` (S01): organisations of the product with online booking ON.
- `GET /services` and `GET /slots?serviceRef&from&to[&clinicianRef]` (S01): self-bookable services (referral-only services are never listed, FD-R03) with provider-set price and deposit (null when not shown; deposits are recorded by Kiorex, never charged by this API) and free times from the organisation's calendar (at most 31 days per call).
- `GET /patients/{patientRef}/forms-due` (S03, T02): forms to fill and outcome questionnaires with the patient's own past scores (instruments listed only once their licence is confirmed).
- `GET /patients/{patientRef}/plans` (S16): plans with phases, sessions planned and done, the estimate and `estimateSha256` (sha256 of the canonical estimate JSON), and the provider's acceptance wording (`APPROVED` wording only can be accepted remotely).
- `GET /patients/{patientRef}/programmes` and `POST /programmes/{programmeRef}/adherence` (T03): home exercise programmes (the organisation's own media) and the patient's ticks, idempotent on `tickRef` / `Idempotency-Key`; today or yesterday only.
- `GET /patients/{patientRef}/family-view?grantRef=` (N04): the schedule, care plan goals, family-facing visit summaries and invoice totals, only under an active Kiorex family grant that the product checks (409 GRANT_NOT_ACTIVE otherwise). Never diagnoses, medication, results, addresses or contact details.
- `X-Kiorly-Org-Ref` header: required on the new organisation routes, optional on the 1.56.0 routes (deployments hosting several organisations).
- Components: `Provider`, `Service`, `Slot`, `ScorePoint`, `FormDue`, `EstimateLine`, `PlanView`, `Exercise`, `Programme`, `FamilyView`.

### Rules
- Every route is HMAC-signed like the marketplace API, answers 403 FEATURE_DISABLED with the vertical's flag key (`x-flag` names it), and carries organisation-local patient keys only (`kxpr_...`), never a name, phone or national id.

## 1.56.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Vertical world-class programme, wave 0 (founder, 4 Dec 2026; workspace `_docs/verticals/WORLD_CLASS_GAP_AUDIT_2026-12-04.md`, `gap-table.json`). Every later wave pins this version. Nothing removed or renamed; 1.55.0 payloads, flags and evaluations are unchanged.

### Added
- **Flags (95)** in `flags/catalogue.json`, one per gap row and vertical (`dental.*`, `radiology.*`, `pharmacy.*`, `nurse.*`, `clinic.physio_*`, `clinic.field_offline`, `clinic.group_sessions`, `kiorex.patient_plan_acceptance`, and the general-clinic side `clinic.digital_forms`, `clinic.feedback`, `clinic.credential_alerts`, `clinic.data_requests`). 84 ship ON; 11 are launch-locked OFF: four dictation flags (clinical AI), `radiology.edge_gateway` (E-3), `radiology.teleradiology` (FD-R07), `pharmacy.storefront` (NH-PH-004) and the four general-clinic flags (founder decision, gate `FC-WC`). 37 are organisation-scoped. Patient recall reminders are `*.followup_reminders` (the token `recall` belongs to the drug-recall quarantine safety control).
- **Organisation scope** (schema extension): optional `orgScope {editions?, packs?}` on a catalogue entry; `EvalContext.edition` and `EvalContext.packs`; new reason `out_of_org_scope`. Nurse flags are scoped to the NURSE edition and physiotherapy flags to `pack_physio`, so general clinics and every other organisation see them OFF. Documented in `docs/FLAGS.md`.
- **Events (6, CROSS_PRODUCT, v2-draft)**: `VerticalBookingHeld`, `VerticalBookingHoldResolved` (S01), `FormSubmitted` (S03, answers hash only), `InsuranceClaimStateChanged` (S06, MANUAL or MOCK payers), `SerialDispensed` (P01, GS1, no patient reference), `AssessmentScored` (N01, T02, no score). Ids, states, organisation-local patient keys and hashes only.
- **Shared types** in `types/` (packaged): `insurance-eligibility`, `insurance-preauthorisation`, `insurance-claim` (MANUAL, MOCK or REAL payer mode; no invented payer interface), `form-template` (provider-authored wording only), `form-submission`, `credential`, `gs1-serial`.
- **API fragment** `openapi/kiorly-verticals.v1.openapi.json` (draft): booking holds, form templates and submissions, plan acceptance, eligibility and claim status, as Kiorex calls them on a vertical product.

## 1.55.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Kiorly Radiology and Kiorly Dental are first-class Kiorex Passport products. Nothing removed or renamed; 1.54.0 tokens validate unchanged.

### Added
- `identity/passport-org-claims.schema.json`: the `kx_orgs` claim (scope `kx_org`) as served by Passport, with the new optional `products` list per membership (`clinic`, `pharmacy`, `lab`, `radiology`, `dental`). Membership stays a hint (ADR-013); the clinic edition stays out of the token.
- Organisation product refs `kiorly_radiology_tenant_id` and `kiorly_dental_tenant_id` (listed in the schema's `x-product-ref-claims`), next to the clinic, pharmacy and lab refs.

## 1.54.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Visit plans for Kiorly Nurse (independent nurses and agencies) and physiotherapy clinics. Nothing removed or renamed; 1.53.0 payloads validate unchanged.

### Added
- Marketplace `POST /care-plan-availability` (DRAFT, P3) `{clinicId, clinicianId, typeId, plan: VisitPlanSpec}` returns every day of the plan window with the clinician's free times, a suggested selection and the shortfall; 403 FEATURE_DISABLED while the plan flag is off.
- `VisitPlanSpec` `{kind: ONE_TIME | WEEKS | MONTHLY | SESSIONS, startDate, weeks? (1-3), visitsPerWeek? (1-7), sessions? (1-60), weekdays?, timeOfDay?}`. MONTHLY is a subscription in 4-week periods, renewed until stopped; each renewal's visits reach Kiorex as another `CARE_PLAN_CONFIRMED` for the same `requestRef` (visits Kiorex does not have yet are added).
- `CarePlanRequest.plan` and `CarePlanRequest.selectedStarts` (optional): the plan the patient chose and the times they picked; the provider books exactly those on accepting, or re-picks when some were taken meanwhile. A request with a plan may be for a physiotherapy clinic (Clinic edition), at the clinic (no `visitAddress`) or at home.
- Flag `clinic.session_plans` (kiorly-clinic, Launch-locked, gate GKN1, default OFF): visit plans for Clinic-edition organisations. Nurse visit plans stay under `nurse.care_plans`.

## 1.53.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Kiorly Pay WS5 for Kiorly Clinic. Nothing removed or renamed; 1.52.0 payloads validate unchanged.

### Added
- Flag `clinic.kiorly_pay_gateway` (kiorly-clinic, Launch-locked, default OFF): new hosted-checkout invoice payments through the Kiorly Pay product API. The Clinic already reads this key (KIORLY_PAY_FLAG); cataloguing it lets Kiorex record its gate (it answered 404 FLAG_NOT_FOUND).

## 1.52.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Kiorly Pay WS1: `openapi/kiorly-pay.v1` follows the routes kiorex-platform (WS2) serves at 518c0ed3. Nothing removed that was ever served; 1.51.0 payloads validate unchanged.

### Added (kiorly-pay.v1)
- Payment links are served: POST `/payment-links` `{merchantRef, subject, amount, method?, expiresInSec? (300-2592000)}` (an Idempotency-Key replay returns the same url), GET `/payment-links/{linkId}?orgId`, POST `/payment-links/{linkId}/cancel {orgId}`. `PaymentLink` = `{id, url, qr, expiresAt, status (ACTIVE, USED, EXPIRED, CANCELLED), amount, subject, paymentId}`. The planned 1.48.0 link shape (`singleUse`, `ttlSeconds`, `intentId`, `CANCELED`) was never served and is replaced.
- Saved methods are served: GET `/saved-methods?orgId&kiorexPatientRef=|payerOrgRef=` returns `{savedMethods: [{id, methodFamily, brand, last4, expMonth, expYear, mitAllowed, status, createdAt}]}`; POST `/saved-methods/{id}/charges {orgId, customer?, amount, initiator CIT|MIT, subject}` returns the intent; POST `/saved-methods/{id}/revoke {orgId, customer?}`. The planned DELETE route is replaced by revoke.
- `Customer` `{kiorexPatientRef}` (a patient owned by the Passport subject, active grant required) or `{orgRef}` (the organisation billed, model C), exactly one.
- Error codes: 404 SAVED_METHOD_NOT_FOUND, LINK_NOT_FOUND; 409 SAVED_METHOD_NOT_ACTIVE, MIT_CONSENT_MISSING, CAPABILITY_NOT_AVAILABLE, LINK_NOT_CANCELLABLE, LINK_USED; 422 MERCHANT_AMBIGUOUS (send merchantId); 503 PAY_ENVIRONMENT_REFUSED.
- `nextAction` may be any standard checkout action (validated by the server with `validateCheckoutAction`).

### Clarified (events)
- `sequence` is one counter per payment across `PaymentIntentStatusChanged` and `PaymentRefundStatusChanged`.

## 1.51.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Kiorly Pay WS5 for Kiorly Pharmacy. Nothing removed or renamed; 1.50.0 payloads validate unchanged.

### Added
- Flag `pharmacy.kiorly_pay` (kiorly-pharmacy, Launch-locked): till card and wallet payments, customer-credit pay links, refunds and SaaS renewal charges through the Kiorly Pay product API; status only from signed callbacks; cash and POS-terminal recording stay local; model A (the pharmacy's merchant) and model C (the Kiorly SaaS merchant) never share a ledger; with the flag off, payments already made stay serviceable.

## 1.50.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Kiorly Pay WS5 for Kiorly Radiology and Kiorly Dental. Nothing removed or renamed.

### Added
- Flag `radiology.kiorly_pay` (kiorly-radiology, Launch-locked): booking deposits, full payments and refunds through the Kiorly Pay product API; state only from signed callbacks; model A and model B on separate merchants and ledger accounts.
- Flag `dental.kiorly_pay` (kiorly-dental, Launch-locked): invoice payments in full, in part or in instalments, and refunds, through the product API; model A only until Dental takes Kiorex bookings.
- Both: with the flag off, payments already made stay serviceable (callbacks applied, refunds through Kiorly Pay).

## 1.49.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Kiorly Pay WS5: Kiorly Lab becomes a client of the product payment API. Nothing removed or renamed; 1.48.0 payloads validate unchanged.

### Added
- Flag `lab.kiorly_pay` (kiorly-lab, Launch-locked, depends on `lab.module`). Off: no new Lab payment goes through Kiorly Pay (mock mode unchanged; real mode refuses with `KIORLY_PAY_DISABLED`); payments already made through Kiorly Pay stay serviceable (callbacks applied, refunds through Kiorly Pay).

## 1.48.0 (minor; registry publish deferred, consumers use the vendored tarball)

Kiorly Pay WS1: `openapi/kiorly-pay.v1` create body confirmed by WS2 (kiorex-platform). Additive or widening only.

### Changed (kiorly-pay.v1)
- POST payment-intents: `merchantRef.product` and `returnUrl` are optional (the product-key signature identifies the product; a different `product` is refused 403 MERCHANT_SCOPE); `country` (ISO-2) and `channel` added; `context`, `customerRef` and `expiresAt` marked `x-kiorly-status: planned` (the server strips them today). `additionalProperties` stays false.
- `channel` is `web`, `ios`, `android` or `pos` (the never-served `front_desk` value is dropped).
- `subject.type` follows the server: `^[A-Za-z_]{2,40}$`; ids follow `^[A-Za-z0-9_.:-]{1,120}$`.

### Changed (events)
- `PaymentIntentStatusChanged` and `PaymentRefundStatusChanged`: `subject.type` accepts the same pattern as the API (widened; 1.47.0 payloads still validate).

## 1.47.0 (minor; registry publish deferred, consumers use the vendored tarball)

Kiorly Pay WS1: `openapi/kiorly-pay.v1.openapi.json` aligned with the API kiorex-platform (WS2) actually serves. The 1.46.0 draft of this one spec was never served or consumed, so it is corrected in place rather than kept for 90 days; every other contract is unchanged and 1.46.0 payloads validate.

### Changed (kiorly-pay.v1 only)
- `method` is a plain family string (`card`, `wallet`, `cash_reference`, `bank_transfer`, `qr`, `bnpl`, `pos`); the `{family, brandHint}` object is gone.
- `orgId` is required: as a query parameter on GET methods, payment-intents/{id} and refunds/{id}; in the body of confirm, capture, cancel and refunds.
- `GET /methods` returns `{methods: [{method, brandingRequired: string[]}]}` and takes orgId, country, currency, amountMinor, merchantId.
- Confirm `{orgId, method, channel?, country?}`; capture `{orgId, amountMinor?}`; cancel `{orgId}`; refund `{orgId, amountMinor?, reason}` returns `{id, paymentId, amountMinor, status}`.
- PaymentIntent requires id, status, amount, refundedMinor, captureMode, subject, createdAt; `capturedMinor`, `merchantRef` and `updatedAt` are optional; `attempts` (seq, operation, state, failureClass) is added. `nextAction` served today: redirect, pending, none.
- Error codes are the served ones, per status: 400 IDEMPOTENCY_KEY_REQUIRED, INVALID_AMOUNT, UNSUPPORTED_CURRENCY, INVALID_QUERY, REFUND_EXCEEDS_CAPTURE, PARTIAL_REFUND_NOT_SUPPORTED; 401 product-key guard codes; 403 MERCHANT_SCOPE; 404 FEATURE_DISABLED, PAYMENT_NOT_FOUND, REFUND_NOT_FOUND; 409 IDEMPOTENCY_KEY_REUSED, NOT_AUTHORIZED, NOT_CANCELABLE, NOT_REFUNDABLE, DISPUTE_OPEN, PROVIDER_LIFECYCLE, ADAPTER_UNAVAILABLE, PROVIDER_ACCOUNT_UNKNOWN; 422 MERCHANT_NOT_CONFIGURED, MERCHANT_NOT_ACTIVE, NO_ELIGIBLE_PROVIDER (with decisionId and per-candidate reasons).
- Idempotency-Key: 8-120 chars of `[A-Za-z0-9_.:-]`.
- saved-methods and payment-links are marked `x-kiorly-status: planned` (not served yet, 404).

## 1.46.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Kiorly Pay WS1: the product payment API and payment events. Nothing removed or renamed; 1.45.0 payloads validate unchanged.

### Added
- `openapi/kiorly-pay.v1.openapi.json` (generated by `scripts/kiorly-pay-openapi.mjs`, `npm run generate:kiorly-pay`): the Kiorly Pay product payment API served by kiorex-platform (base `/api/v1/kiorly-pay/v1`, product-key HMAC via `signControlPlaneRequest`, `Idempotency-Key` required on every mutating call). Operations: listPaymentMethods, createPaymentIntent, getPaymentIntent, confirmPaymentIntent, capturePaymentIntent, cancelPaymentIntent, createRefund, getRefund, listSavedMethods, deleteSavedMethod, createPaymentLink. Products send a merchant reference and a method family, never a provider. Types: `KiorlyPayApi`. The typed client is `@kiorex/pay-contract/client` (1.0.0).
- Events `PaymentIntentStatusChanged` and `PaymentRefundStatusChanged` (producer kiorex, NO_PATIENT_REFERENCE): ids, integer minor amounts, closed codes, per-aggregate `sequence`. Products fulfil on SUCCEEDED (or AUTHORIZED with MANUAL capture), never on UNKNOWN or a redirect.

## 1.45.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Kiorly Lab adopts the supplier order link of 1.43.0. Nothing removed or renamed; 1.44.0 payloads validate unchanged.

### Added
- Flag `lab.supplier_order_link` (kiorly-lab, Launch-locked, depends on `lab.module`). The link, view and response contract is unchanged. Lab order quantities are decimals, so the Lab issues a link only when every line is a whole number of units (refusal code `SUPPLIER_LINK_FRACTIONAL_QUANTITY` on the Lab API); the view's integer `quantity` stays as it is.

## 1.44.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Single communication layer (ADR-101): Kiorex Passport sign-in codes through the hub (F4b). Nothing removed or renamed; 1.43.0 payloads validate unchanged.

### Added
- `kiorex-account` in `COMMS_PRODUCTS`, template prefix `account` (`account.otp`, `account.account_security`); OTP and ACCOUNT_SECURITY allow it, no other purpose does.
- Launch-locked flag `account.otp_via_hub` (depends on `kiorex.comms_ingress`).

### Clarified
- OTP is sent ONLY by signed request from the product's durable outbox (`commsClient`), never as `CommunicationRequested`: an event would carry the code. The hub refuses OTP on the event path (ADR-101).

## 1.43.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Supplier order link: a buyer product sends its supplier, through the hub as purpose SUPPLIER_ORDER, a signed, expiring, single-use link to a read-only order page. Kiorly Pharmacy first; written product-agnostic so Lab and Dental can reuse it. Nothing removed or renamed; 1.42.0 payloads validate unchanged.

### Added
- `src/supplier-link.ts`: `signSupplierLink`, `parseSupplierLink`, `verifySupplierLink` (token `sl1` + link id + HMAC-SHA256 over link id, organisation, document and expiry; current and previous secret), `newSupplierLinkId`, `supplierLinkExpiry` (default 7 days, clamped 1 to 30), `SUPPLIER_LINK_ERROR_CODES` (LINK_INVALID 404, LINK_EXPIRED 410, LINK_REVOKED 410, LINK_USED 409, VALIDATION_FAILED 422, FEATURE_DISABLED 403), schemas and validators for the order view (business data only, `additionalProperties: false`), the supplier's answer (ACCEPT; DECLINE with a reason; PROPOSE_CHANGES with lines and/or a date) and its result.
- `openapi/kiorly-supplier-order-link.v1.openapi.json` (generated from those schemas by `npm run generate:supplier-link`; a test fails on drift) and `src/generated/supplier-order-link-api.ts`.
- SUPPLIER_ORDER template variables: optional `link` (linkToken) and `date` (requested delivery date).
- Flag `pharmacy.supplier_order_link` (kiorly-pharmacy, Launch-locked, depends on `pharmacy.module`).
- Test `test/supplier-link-1.43.test.ts` (expired, tampered, reused codes, schemas, hub request, drift); version regexes extended.

## 1.42.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

G-P1-07, Lab merges (3 Dec 2026): Kiorex acts on Lab PatientIdentityMerged without ever placing a lab result in an account other than the one that placed the order.
- New events `LabResultDeliveryHeld` and `LabResultDeliveryResolved` (producer kiorex, aggregate LabResultDelivery): Kiorex tells the laboratory that it held a result (reason ACCOUNT_MISMATCH, optional mergeId) and how operations decided it (DELIVERED_TO_ORDER_ACCOUNT or REJECTED). Ids and closed codes only; a patient reference, values or results are refused by the schema.
- New launch-locked flag `kiorex.lab_identity_events` (Kiorex).
- No existing event, schema, path or flag changed. Test `test/lab-hold-1.42.test.ts`.

## 1.41.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Real analyzer integration (founder decision, 3 Dec 2026). Nothing removed or renamed; 1.40.0 payloads validate unchanged.

### Added
- Flag `lab.device_gateway` (kiorly-lab, Launch-locked, depends on `lab.analyzer_interfaces`): the outbound-only Lab Device Gateway (ASTM, HL7 v2.5.1 over MLLP, file drop, optional POCT1-A). Gate: per-model hardware validation at a pilot lab, the vendor interface specification, founder approval.

## 1.40.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Single communication layer (ADR-101): browser Web Push through the hub, so the Clinic (and later others) can drop their own Web Push sender. Nothing removed or renamed; 1.39.0 payloads validate unchanged. Communications API 1.1.0.

### Added
- Channel `WEB_PUSH` in `COMMS_CHANNELS` (request `channels`, recipient `preferredChannels`, status attempts, `CommunicationDelivered/Read.channel`, `CommunicationFailed.channelsTried/lastChannel`, opt-out channel). It sits right after `PUSH` in the RESULT_READY, ORDER_UPDATE, PRESCRIPTION_UPDATE, SAFETY_ALERT and STAFF_ALERT chains and nowhere else. A consumer with a strict enum must accept the new value.
- `recipient.webPush` (at most 10): `{ subscriptionRef, endpoint (https), keys: { p256dh, auth } }`. The endpoint and keys travel only in the signed request and the signed recipient lookup; they are stored encrypted and purged like other contact points. Events carry only the opaque `subscriptionRef`.
- `CommunicationFailed.deadSubscriptionRefs` (optional): subscriptions the push service declared gone (404 or 410); the product deletes them.
- Launch-locked flag `kiorex.comms_web_push` (depends on `kiorex.comms_ingress`): off = the hub treats WEB_PUSH as unavailable and moves along the chain.
- `COMMS_LIMITS.maxWebPushSubscriptions` (10).

### Changed
- The communications OpenAPI description carries a fixed label instead of the current package version, so a contracts release no longer rewrites it.

## 1.39.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Radiology partner API: facility licence evidence for Kiorex ops approval (G-XP-01 follow-up). Nothing removed or renamed; 1.38.0 payloads validate unchanged.

### Added
- `Facility` (openapi/kiorly-radiology-partner.v1.openapi.json): optional `licenceNo`, `licenceValidUntil` (date), `radiationLicenceNo`, `radiationLicenceValidUntil` (date). Values are what the centre recorded in Kiorly Radiology, never verified with a regulator by Kiorly; each is absent when not recorded. Test `test/radiology-partner-1.39.test.ts`.

## 1.38.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Patient identity adoption by Kiorly Pharmacy (gap G-P1-07). Nothing removed or renamed; 1.37.0 payloads validate unchanged.

### Added
- `PatientIdentityMerged`: `producers` = `kiorly-clinic`, `kiorly-lab`, `kiorly-pharmacy` (schema unchanged). The Pharmacy emits it for a merge a pharmacist decided (permission customer.merge), opaque ids only.
- `PatientIdentityConflictDetected`: `producers` = `kiorly-clinic`, `kiorly-pharmacy` (schema unchanged). The Pharmacy emits it when a new customer shares a phone with existing ones (code `SHARED_PHONE_NEW_RECORD`), for review, never an automatic merge.
- Flag `pharmacy.identity_events` (kiorly-pharmacy, Launch-locked, depends on `pharmacy.module`): gate = PDPL counsel on cross-product identity events and a consumer that acts on Pharmacy merges and conflicts. Test `test/pharmacy-identity-1.38.test.ts`.

## 1.37.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Patient identity adoption by Kiorly Lab (gap G-P1-07). Nothing removed or renamed; 1.36.0 payloads validate unchanged.

### Added
- `PatientIdentityMerged`: `producers` = `kiorly-clinic`, `kiorly-lab` (schema unchanged). The Lab emits it for a merge a person decided in its patient registry, opaque ids only.
- Flag `lab.identity_events` (kiorly-lab, Launch-locked, depends on `lab.module`): gate = PDPL counsel on cross-product identity events and a consumer that acts on Lab merges. Test `test/lab-identity-1.37.test.ts`.

## 1.36.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

G-XP-01 read-through gaps, agreed with the Kiorex platform session. Additions to `openapi/kiorly-radiology-partner.v1.openapi.json`; the security scheme is unchanged:
- `POST /partner/v1/inbound/events` (scope `radiology.partner.inbox`) relays a contract event into one organisation's inbox (body `{organizationId, source: "kiorex", event}`, answer 202 `{outcome, eventId}`, deduplicated on eventId).
- `GET /partner/v1/patients/{kiorexPatientRef}/reports?facilityId=` lists the released reports only. An unknown reference answers `[]`.
- `GET /partner/v1/patients/{kiorexPatientRef}/reports/{reportId}?facilityId=` (scope `radiology.partner.reports`) returns the sealed document of one released report, with no name, date of birth or contact. `imagesAvailable` is always false; images and share links stay out of scope.
- 1.35.0 operations and payloads are unchanged.

## 1.35.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

G-XP-01 (founder decisions 2a-A and 2b-A, 3 Dec 2026): the Radiology partner API that Kiorex calls.
- New `openapi/kiorly-radiology-partner.v1.openapi.json` (draft): facilities and modalities, services, slots, book (idempotent on `sourceRef`), cancel, booking status. It mirrors the Kiorex ImagingPort. Security is a Passport client-credentials access token only (issuer, audience `kiorly-radiology`, allow-listed client, scopes `radiology.partner.read` and `radiology.partner.book`). An unconfigured centre answers 503 (fail closed). The patient is the per-centre Kiorex reference; the booking carries the received referral with its consent token.
- New launch-locked flag `radiology.partner_api` (Kiorly Radiology).
- No existing event, schema, path or flag changed. Test `test/radiology-partner-1.35.test.ts`.

## 1.34.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Founder decision G-XP-05 (3 Dec 2026, ADR-080 amendment): a Kiorly Clinic (or Nurse) that ordered directly from the Lab receives the same structured values as on the Kiorex relay path, under its own release consent. Nothing removed or renamed; 1.33.0 payloads validate unchanged.

### Changed (additive)
- `LabStructuredResultsShared.data.consentEvidence.scope` items: `KIORLY_CLINIC_IMPORT` and `KIORLY_NURSE_IMPORT` added beside `KIOREX_VAULT`. A copy sent to the ordering clinic carries `channel` and `scope` = that import channel; a consumer accepts only the scope that names itself. Test `test/lab-1.34.test.ts`.

## 1.33.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Single communication layer (ADR-101): template catalogue. Cross-product runs showed products building their own keys (`clinic.appointment_reminder_whatsapp`, `lab.push_<id>`) and sending internal ids as variables, which the hub answers with TEMPLATE_UNKNOWN. Decision: ONE template per purpose per product, key `<prefix>.<template>`, the hub chooses the channel rendition; internal ids go in `deepLink.ref`. Nothing removed or renamed; 1.32.0 payloads validate unchanged.

### Added
- `COMMS_TEMPLATE_CATALOGUE` (18 templates: the hub's 15 built-ins, plus `family_update`, `review_invitation` and `supplier_order`, which the hub adds), `COMMS_TEMPLATE_PREFIX`, `COMMS_VARIABLE_TYPES` (with patterns; new type `reference`), `COMMS_OPS_REGISTERED_PURPOSES` (MARKETING, CONVERSATIONAL_REPLY: templates registered by ops).
- `templateKeyFor(product, purpose)`, `templateOfKey(key)`, `checkTemplateVariables(key, purpose, vars)` (same rules and codes as the hub).

## 1.32.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Single communication layer (ADR-101) follow-up: supplier messages move to the hub too, so Pharmacy keeps no provider account of its own. One purpose and one recipient kind added; nothing removed or renamed; 1.31.0 payloads validate unchanged.

### Added
- Purpose `SUPPLIER_ORDER` (TRANSACTIONAL, chain e-mail then WhatsApp, respects quiet hours, 7-day expiry, products kiorly-pharmacy, kiorly-lab, kiorly-dental): purchase orders, requests for quotation and dental lab work orders to a business contact; never patient data.
- Recipient kind `SUPPLIER` in `COMMS_RECIPIENT_KINDS` (request schema and `CommunicationRequested.recipientKind`).


## 1.31.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

PascalCase aliases for the four Clinic telehealth events registered in 1.29.0: `TelehealthSessionCreated`, `TelehealthSessionStarted`, `TelehealthSessionEnded`, `TelehealthSessionMissed`. The dotted wire names (`telehealth.session.*`) stay the event types and what the Clinic sends; the alias lets the Kiorly vertical-framework manifest, which only accepts PascalCase names, declare the events. A receiver must accept either spelling (the schemas' `type` is now an enum of both). No payload, field, flag or path changed. Test `test/telehealth-1.29.test.ts` extended.

## 1.30.0 (minor; registry publish deferred, consumers use the vendored tarball)

Producer metadata only: the 11 Dental events of 1.26.0 name their product `kiorly-dental` (as the flags catalogue already does) instead of the hosting repository `kiorly-radiology`. Wire names, schemas, payloads and flags are unchanged; 1.29.0 payloads validate unchanged. Lets the workspace event-drift check map each event to the manifest that declares it.

## 1.29.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Kiorly Clinic telehealth session events (gap G-P1-03). The Clinic has emitted these to Kiorex for Kiorex-booked VIDEO visits since ADR-039 without a registered contract (its 1.9.0 proposal never landed). Registered now under the exact wire names (lowercase dotted, no renaming): `telehealth.session.created`, `telehealth.session.started`, `telehealth.session.ended`, `telehealth.session.missed` (producer `kiorly-clinic`, aggregateType `TelehealthSession`, status `v2-draft`, classified `NO_PATIENT_REFERENCE` / `CROSS_PRODUCT`). Closed payloads (`additionalProperties: false`): ids, times and closed codes; `joinUrl` is the booking patient's bearer link. `patientCharged` is the constant `false` on a missed session.

- Not included: the `telehealth.video` flag and the marketplace OpenAPI `VIDEO` additions from the same proposal (flag defaults are a separate decision).
- Documented, no schema change: the Clinic publishes `PatientConsentGranted` / `PatientConsentRevoked` (1.21.0) on every consent state change with `purposeCode` in `RECORD_SHARE_<scope>`, `DATA_PROCESSING`, `AI_PROCESSING`, `MARKETPLACE_SHARING`, `MESSAGING_<purpose>` (G-P0-02), and consumes `LabReportCorrected` (G-P0-01).
- No existing event, field, flag or path changed. Test `test/telehealth-1.29.test.ts`.

## 1.27.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Single communication layer (ADR-101, founder decision 2 Dec 2026): the Kiorex MessagingHub becomes the only sender of SMS, WhatsApp, e-mail and push for every product. Nothing existing was removed or renamed; 1.27.0 payloads, flags and OpenAPI documents are unchanged.

### Added
- `openapi/kiorex-communications.v1.openapi.json` (API 1.0.0, draft): `POST /comms/v1/requests` (idempotent, `Idempotency-Key` equals `body.idempotencyKey`, `dryRun` for shadow mode), `GET /comms/v1/requests/{communicationId}`, `GET /comms/v1/requests/by-key/{idempotencyKey}`, `POST /comms/v1/requests/{communicationId}/cancel`, `POST /comms/v1/opt-outs`, `GET /comms/v1/purposes`, `GET /comms/v1/usage`; product-side webhooks `communicationStatus`, `communicationReply`, `recipientLookup`. Auth is the existing product-key HMAC (`signControlPlaneRequest`); callbacks use `signWebhook`. No new crypto.
- `src/communications.ts` (exported from the root): purpose catalogue `COMMS_PURPOSES` (19 purposes with class, fallback chain, quiet-hours behaviour, expiry, consent basis, allowed products, safety flag), `COMMS_ERROR_CODES` (closed, with HTTP status and retryability), `COMMS_FAILURE_CODES`, states, headers, limits, `validateCommunicationRequest`, `validateOptOutRequest`, `plannedChain`, `commsIdempotencyKey`, `requiresLocalFallback`; generated types `CommunicationsApi`.
- Five events, opaque ids and closed codes only (no address, name, token, text or clinical content; the PHI ratchet passes with no baseline entry): `CommunicationRequested` (producer: any Kiorly product, outbox alternative to the REST call; contacts fetched by `contactRef`; personal-looking variable keys are refused by the schema), `CommunicationDelivered`, `CommunicationRead`, `CommunicationFailed`, `CommunicationOptOutRecorded` (producer kiorex). They realise the master prompt's E38 candidates NotificationDelivered/NotificationFailed under the founder's names.
- Six flags, all launch-locked (effective OFF): `kiorex.comms_ingress`, `clinic.comms_via_hub`, `pharmacy.comms_via_hub`, `lab.comms_via_hub`, `radiology.comms_via_hub`, `dental.comms_via_hub`. `FlagProduct` gains `kiorly-radiology` (additive union member).
- Test `test/communications-1.28.test.ts`; older version-range assertions accept 1.28; the dental key-set assertion ignores the cross-product `dental.comms_via_hub`.

Producer metadata (gap G-P1-03). `ReferralLinkCreated` and `ReferralLinkRevoked` are emitted by Kiorly Clinic (and its Nurse edition), Kiorly Pharmacy and Kiorly Lab, each with `data.product` set. The index entry and `EVENT_META` gain an optional `producers` array listing every emitting product; `producer` is unchanged (the primary owner), so readers of 1.26.0 see the same values. No schema, payload, flag or path changed. Test `test/producers-1.27.test.ts`.

Not an event, recorded here so it is not registered by mistake: Kiorly Lab's `LabFacilityRecordUpdated` is the signed control-plane call `POST /api/v1/lab/facility-records` (1.18.0 OpenAPI), not a webhook event.

## 1.26.0 (minor, additive; registry publish deferred, consumers use the vendored tarball)

Radiology and Dental domain events (gap G-P1-03). 24 new event types, registered under the wire names `kiorly-radiology` already emits (no renaming): Radiology `RadiologyReferralCreated`, `RadiologyReferralVerified`, `RadiologyAppointmentBooked`, `RadiologyPatientCheckedIn`, `RadiologyExaminationStarted`, `RadiologyExaminationCompleted`, `ImagingStudyReceived`, `ImagingQualityCheckCompleted`, `RadiologyReportSigned`, `RadiologyReportAmended`, `RadiologyChargeCaptured`, `RadiologyReportShared`, `CriticalFindingAcknowledged`; Dental `DentalExamSigned`, `DentalTreatmentPlanAccepted`, `DentalTreatmentItemCompleted`, `DentalWorkOrderStateChanged`, `DentalSterilizationRecallRaised`, `DentalImagingRequested`, `DentalAppointmentStateChanged`, `DentalConsentSigned`, `DentalInvoiceIssued`, `DentalPaymentRecorded`, `DentalPrescriptionIssued`. Every payload is closed (`additionalProperties: false`) and carries ids, codes, counts, hashes, amounts and timestamps only.

- New file `events/classification.json`: privacy class (`NO_PATIENT_REFERENCE` or `PSEUDONYMOUS_PATIENT_REF`, an organisation-local opaque key) and scope (`CROSS_PRODUCT` or `LOCAL`) per classified event. Kept outside the schemas so strict validators of earlier schemas see no new keyword. Seven events are `CROSS_PRODUCT` (referral verified, appointment booked, examination completed, report amended, critical finding acknowledged, dental imaging requested, dental appointment state); the other 17 are `LOCAL` until a consumer is reviewed.
- `DentalPrescriptionIssued` describes a printed prescription RECORD: not an electronic prescription, not legally valid by itself, never issued for a controlled medicine.
- No existing event, field, flag or OpenAPI path changed. 1.25.0 payloads validate unchanged. Test `test/radiology-dental-1.26.test.ts`.

## 1.25.0 (minor, additive; tagged locally `v1.25.0`, registry publish deferred, consumers use the vendored tarball)

Kiorly Dental completion. Three new flags (`dental.messaging`, `dental.erx_handoff`, `dental.patient_app`), each for something that depends on a vendor, a regulator or counsel. `dental.lab_work_orders` and `dental.staff_app` become ordinary Module flags (not launch-locked): they are internal capabilities, switched by the entitlement and `dental.enabled`. No event, schema or other flag changed.

## 1.24.0 (minor, additive; tagged locally `v1.24.0`, registry publish deferred, consumers use the vendored tarball)

- `PrescriptionIssued.data.signature.contentSha256` (optional): SHA-256 of the canonical hand-off content, signed with the statement, so a pharmacy can prove the drugs, quantities, validity and prescriber it received are what the Clinic signed. 1.23.0 payloads validate unchanged.

## 1.23.0 (minor, additive; tagged locally `v1.23.0`, registry publish deferred, consumers use the vendored tarball)

eRx doctor notifications. One new event; no existing event, field or flag changed. 1.22.0 payloads validate unchanged.

### Added
- `PrescriptionPharmacyChosen` (Kiorex to the issuing Clinic): the patient chose or changed the pharmacy (`choiceKind` CHOSEN or CHANGED), opaque `pharmacyRef`, the pharmacy's business name, time. No patient name, no drug names, no free text. Test `test/erx-notify-1.23.test.ts`.

## 1.22.0 (minor, additive; tagged locally `v1.22.0`, registry publish deferred, consumers use the vendored tarball)

eRx signature (ADR-066, `@kiorex/erx-core` 0.3.0). One optional field; nothing required was added, nothing removed or renamed. 1.21.0 payloads validate unchanged.

### Added
- `PrescriptionIssued.data.signature` (optional): detached ES256 JWS (`header..signature`) over a statement of ids and the snapshot digest, `kid`, `alg`, `digestSha256`, `version`, `issuer`, `signedAt`, optional `jwksUrl` and a claimed `trustLevel` (receivers recompute the level from the key and never trust the claim). Absent means the prescription is level L1 (token only). A signature is a technical integrity control, not a statement of legal validity.
- Test `test/erx-signature-1.22.test.ts`; older version-range assertions accept 1.22.

## 1.21.0 (minor, additive; tagged locally `v1.21.0`, registry publish deferred, consumers use the vendored tarball)

Patient identity programme (`@kiorex/patient-identity`, ADR-023 ships ON). Nothing required was added to an existing event, schema, OpenAPI path or flag; no field, enum value or type string was removed or renamed. 1.20.0 payloads and catalogue entries validate unchanged.

### Added
- Fifteen events, minimal PII (opaque ids, closed codes, counts and timestamps; no name, phone, national id, date of birth, address, e-mail or free text), `additionalProperties: false` on `data`, payloads mirroring the engine builders: `PatientRegistrationStarted`, `PatientRegistrationCompleted`, `PatientRegistrationFailed`, `PatientIdentityCreated`, `PatientIdentityVerified`, `PatientIdentityMatched`, `PatientIdentityConflictDetected`, `PatientProfileUpdated`, `PatientRecordLinked`, `PatientIdentityMerged`, `PatientConsentGranted`, `PatientConsentRevoked`, `PatientRelationshipCreated`, `PatientMigrationCompleted` (producer `kiorly-clinic`) and `HealthPassportRedeemed` (producer `kiorex`). `eventVersion` (1), `tenantId` and `correlationId` are required members of `data`; `eventId` and `occurredAt` are the envelope's.
- Nine flags, all default ON, none launch-locked: `patients.identity_match`, `patients.self_registration`, `patients.voice_draft`, `patients.id_ocr_draft`, `patients.kiosk`, `patients.whatsapp_onboarding`, `patients.offline_drafts`, `patients.onboarding_analytics` (kiorly-clinic) and `kiorex.health_passport` (kiorex). The National ID checksum, duplicate guard, consent and audit rules are safety controls and have no flag (ADR-025).
- Not added: a RADIOLOGY partner kind. The partner `kind` enums (partner-intake, pharmacy, lab, marketplace OpenAPI) are shared response/request enums across several specs; widening them could break strict consumers, and Radiology has no partner-intake path in the contract yet.
- Examples and types are generated. Test `test/identity-1.21.test.ts`; older version-range assertions accept 1.21.

## 1.20.0 (minor, additive; tagged locally `v1.20.0`, registry publish deferred, consumers use the vendored tarball)

Kiorly Dental (KDE, ADR-095). Flags only: no event, schema, OpenAPI path or existing flag changed; 1.19.0 payloads and catalogue entries are unchanged.

### Added
- Six launch-locked flags, product `kiorly-dental`, all effective OFF until gate evidence exists: `dental.enabled` (GDN1), `dental.marketplace` (GDN2, depends on `kiorex.marketplace` and `dental.enabled`), `dental.imaging`, `dental.lab_work_orders`, `dental.staff_app` (GDN1, depend on `dental.enabled`), `dental.ai` (GDN1, depends on `dental.enabled` and `ai_assistant`). New gate ids: GDN1 (dental clinical safety review by a credentialed dentist, NEEDS_HUMAN) and GDN2 (marketplace: counsel and dental board review, NEEDS_HUMAN).
- `FlagProduct` gains `kiorly-dental` (additive union member).
- Sterilization, disinfection, consent, guardian and pregnancy-screening rules are safety controls and have no flag (ADR-025). Clinic keeps `pack_dental` and maps it to `dental.access` at its adapter; no live key is renamed.
- Test `test/dental-1.20.test.ts`; older version-range assertions accept 1.20.

## 1.19.0 (minor, additive; tagged locally `v1.19.0`, registry publish deferred, consumers use the vendored tarball)

Radiology programme (`_docs/radiology/RAD_BACKLOG.md`). Nothing required was added to an existing event; no field, enum value, path or type string was removed or renamed. 1.18.0 payloads validate unchanged.

### Added
- `RadiologyReferralIssued`, `RadiologyReferralCancelled`, `RadiologyReferralSuperseded` (Clinic): electronic radiology referral as an immutable hashed snapshot per version, same conventions as the Prescription and Lab order events. The opaque referral reference is never in an event. Needs a consent token.
- `RadiologyReportReleased`, `RadiologyCriticalFindingEscalated` (kiorly-radiology): ids, version, sealed content hash and level only; never report text, findings or contacts.
- Examples and types are generated. Test `test/radiology-1.19.test.ts`; older version-range assertions accept 1.19.

## 1.18.0 (minor, additive; tagged locally `v1.18.0`, registry publish deferred, consumers use the vendored tarball)

Laboratory integration stream (closes the cross-product gaps of LAB_CONTINUATION). Nothing required was added to an existing event or schema; no field, enum value, path or type string was removed or renamed. 1.17.0 payloads validate unchanged.

### Added
- Event `LabCriticalAcknowledged` (Clinic, relayed by Kiorex to the Lab): a doctor acknowledged a critical result. Ids, who, when, channel; never values.
- `LabStructuredResultsShared.data.consentEvidence` (optional: capturedAt, channel, scope, expiresAt): evidence of the patient's release consent. The Lab now sends the event only with it.
- Lab OpenAPI 0.6.0: optional `electronicOrder {labOrderId, version, digestSha256}` on `InboundLabOrder`; optional `turnaroundHours` and `coordinatedWith` per test on `GET /tests`.
- Webhooks OpenAPI 1.3.0: `POST /lab/facility-records` (Lab to Kiorex, product-key HMAC, product `kiorly-lab` only) and schema `LabFacilityRecordPost`.
- Test `test/lab-1.18.test.ts`; older version-range assertions accept 1.18.

## 1.17.0 (minor, additive; tagged locally `v1.17.0`, registry publish deferred, consumers use the vendored tarball)

Laboratory programme (`_docs/lab/LAB_BACKLOG.md`). Nothing required was added to an existing event; no field, enum value, path or type string was removed or renamed. 1.16.0 payloads validate unchanged.

### Added
- `LabReportRevoked` (Lab): a signed report version was revoked (ADR-064). Ids, version, closed `reasonCode`; never values or free text.
- `LabOrderIssued`, `LabOrderCancelled`, `LabOrderSuperseded` (Clinic, Kiorex telemedicine, external intake): electronic laboratory order as an immutable hashed snapshot per version, same conventions as the Prescription events. Needs a consent token; patient self-booking never uses them.
- `LabStructuredResultsShared` (Lab to a consenting Kiorex vault): structured results with original value, unit, interval, method and performing lab, plus the opaque `verifyRef`. The only lab event that carries values.
- Examples and TypeScript types are generated. Test `test/lab-1.17.test.ts`; older version-range assertions accept 1.17.

## 1.16.0 (minor, additive; tagged locally `v1.16.0`, registry publish deferred, consumers use the vendored tarball)

eRx P1-3 (ERX_BACKLOG). Nothing required was added to an existing event; no field, enum value, path or type string was removed or renamed. 1.15.0 payloads validate unchanged.

### Added
- Event `PrescriptionCancelled` (Clinic to Pharmacy and the Kiorex vault, status v2-draft: the Clinic emitter is P2-6): `prescriptionId` (the id `PrescriptionIssued` used for that version), `clinicId`, `patientRef`, `version`, `cancelledAt` required; optional `encounterId`, `digestSha256` (hex of the cancelled canonical snapshot), closed `reasonCode` (`ISSUED_IN_ERROR | CLINICAL_CHANGE | PATIENT_REQUEST | SAFETY | OTHER`), `cancelledBy.id`. No free text, no patient name, no drug names (the doctor's note stays in the Clinic). Consumers stop honouring every version; a dispense already completed is not undone.
- Event `PrescriptionSuperseded` (Clinic, status v2-draft): sent for the OLD version after an amend and re-sign, naming `supersededBy` (the `<encounterId>:v<N>` id that the new `PrescriptionIssued` carries) and `supersededByVersion`; optional digests of both snapshots and `reasonCode` (`AMENDED | CORRECTED | OTHER`). Replaces the consumer-side guess documented in 1.15 ("treat the `:vN` id as a replacement").
- Both are idempotent on `eventId` (and on the prescription ids); examples and TypeScript types are generated. Test `test/erx-1.16.test.ts`; the version-range assertions of older tests accept 1.16.

### Not in 1.16.0 (still needs P1-1 and founder decisions D-1 to D-5)
- The `ErxDocument` schema, the registry events (`RxClaimed`, `RxDispensed`, `RxClaimReleased`, `RxStatusChanged`) and the registry and verify OpenAPI. The shared logic lives in `@kiorex/erx-core` (separate package) so the contract does not duplicate it.

## 1.15.0 (minor, additive; tagged locally `v1.15.0`, registry publish deferred, consumers use the vendored tarball)

eRx P0-5 / P0-6 (ERX_BACKLOG). Nothing required was added; no field, enum value, path or type string was removed or renamed.

### Added
- `PrescriptionIssued` (Clinic to Pharmacy): optional `validUntil`, `validityDays`, `prescriber { id, name, nameAr, licenceNo, licenceVerified, profession, specialty, facility { id, name, nameAr } }`; per item optional `form`, `route`, `frequency`, `durationDays`, `refills`, `quantitySource` (`PRESCRIBER | DERIVED | UNSPECIFIED`; `UNSPECIFIED` = the legacy placeholder quantity 1 that the pharmacist must confirm). Absent validity means the issuer stated none: consumers apply market policy and never invent a window.
- `PRESCRIPTION_SHARED` (Clinic to the Kiorex vault): optional `validUntil`, `validityDays`, `prescriber`; per item optional `activeIngredient`, `strength`, `form`, `route`, `quantity`, `quantityUnit`, `refills`, `quantitySource`.
- `kiorly-pharmacy` OpenAPI 0.3.1 `OrderIntent.prescription`: optional `lines[]` (the lines of the SIGNED prescription, never derived from the ordered SKUs), `validUntil`, `prescriber`, `source`; `verificationToken` documents the expiring, revocable, optionally pharmacy-bound `kxrx2.*` token (legacy `kxrx1.*` keeps verifying for a deprecation window).
- Test `test/erx-p0-1.15.test.ts`; the older baseline tests now accept a property schema that only gained optional properties (`additiveOf` in `test/helpers.ts`), still failing on any removed or changed key.

## 1.14.0 (minor, additive; tagged locally `v1.14.0`, registry publish deferred, consumers use the vendored tarball)

### Added
- `src/reference-catalogue.ts` and `openapi/kiorex-reference-catalogue.v1.openapi.json` (ADR-063): the signed, versioned, paged reference catalogue feed (catalogue, snapshot page, item with tombstone status, licence and attribution block, source and as-of per item) that Kiorly Pharmacy and Kiorly Lab pull from the Kiorex platform into read-only mirrors. Kinds `DRUG_EG` (medicines of the Egyptian Drug Authority, loaded only from a file with written permission) and `LAB_LOINC` (LOINC). Helpers: `normaliseSearchText` (one Arabic-aware normaliser for producer and consumers), `isValidGtin`, `isValidLoincNum`, `signReferenceFeedPage` / `verifyReferenceFeedPage`, `validateReferenceFeedPage`, the verbatim `LOINC_REQUIRED_NOTICE`. The package carries SHAPES and wording only, never catalogue content.
- Test `test/reference-catalogue-1.14.test.ts`. No existing path, schema, field, flag or config key changed; version-range assertions in older tests were widened to accept 1.14.

## 1.13.2 (patch, additive; tagged locally `v1.13.2`, registry publish deferred)

### Added
- Flag catalogue: `clinic.pay_collections` (kiorly-clinic, global/market/org, Launch-locked, gate = finance and counsel review of the Kiorly Pay screens). The Clinic has enforced this key since the Pay screens; the catalogue now lists it (104 keys) so the control plane serves it instead of treating it as unknown.

### Changed (documentation of an existing endpoint)
- `openapi/kiorly-marketplace.v1.openapi.json` `POST /commission-collections` request body now matches what the Clinic accepts: `collectedMinor`, `deductedMinor`, `invoicedMinor`, `paidMinor` required (the Clinic rejects a body without them), optional nullable `invoiceNo`, `invoiceDueAt`, `cutoffAt`, `collectAt`, and the per-claim item schema. No path or operationId changed; the sender (Kiorex) already sends these fields.

### Fixed (test)
- `test/openapi-drift.test.ts`: the superset check against the sibling Clinic spec reported 20 differences that were only spelling and sender-side narrowing (`nullable` vs a type array with null, an inlined schema vs a shared `$ref`, `mode` as an enum where the Clinic copy says string) plus the four missing optional fields above. The comparator now understands those equivalences (sender narrowing is allowed only for the two Kiorex-sent request bodies `/commission-collections` and `/commission-rates`); any removal, retyping or widening is still drift.

## Unreleased (documentation only)

- `openapi/kiorly-lab.v1.openapi.json`: the 401 description of the partner routes now reads `HMAC_REJECTED (...)`, the code the Lab returns since the kx-test hardening (27 Nov 2026), identical in shape to the Pharmacy: `{ statusCode: 401, code: "HMAC_REJECTED", message: <reason> }` (previously `INVALID_CLIENT`, `INVALID_SIGNATURE` with `reason`, `REPLAYED_NONCE`). No schema, path or field changed; the platform client only reads the status.

## 1.13.1 (patch, additive; tagged locally `v1.13.1`, NOT published)

### Added
- `INTEGRATION_MODES` config schema accepts the keys `CARD_GATEWAY` (generic card acquirer) and `BANK_IPN` (bank / IPN rail), each `mock` or `real`, like every other integration. Additive only: no key, enum value or default removed; a stored 1.13.0 payload validates unchanged and an absent key still means "mock". The Kiorex platform patched both keys locally; that patch is removed once this tarball is vendored.
- Proof: `test/growth-config-sweep.test.ts` (new INTEGRATION_MODES 1.13.1 case) and the unchanged 1.12.0 baseline test. `CONTRACTS_VERSION` = 1.13.1.

## 1.13.0 (consolidated; PREPARED on branch `contracts-1.13.0`, NOT tagged, NOT published: the founder decides the publish)

Additive minor over 1.12.0 (no field, type string, path, enum value (one request enum gains a value), config key or flag removed or renamed; every new field is optional; no required field added to an existing event, schema or request). This one release **replaces** the "unreleased 1.13.0 and 1.14.0" arrangement: the Phase 4 corporate set that was waiting for "1.14.0" (below) is part of this release, so one publish carries everything every wave asked for (launch guide 11.38, 11.41, 11.63, 11.76, 11.81, 11.88, 11.91, 11.94, 11.121). Additive proof: `test/growth-1.13.test.ts` against `test/growth-baseline-1.12.0.json`.

### Added
- **Config kinds** (JSON Schema, also `@kiorex/contracts/growth-config/*`): `FRAUD_RULES` (twoPersonOnMoney cannot be switched off; per-surface actions closed so a surface can never reach attribution, commission or booking), `SEO_AUTOMATION` (`autoNoindex` default false), `LTV_POLICY` and `EXPERIMENT_POLICY` (k floor 10), `ATTRIBUTION_MODELS` (reporting only), `AUTOMATION_POLICY` (journey caps), `MARKET_PROFILE` (market facts; `market.<cc>.live` stays the human gate), the Phase 4 `CORPORATE_POLICY` and `LOYALTY_RULES` (points per completed booking, tiers, window, FIFO expiry, annual cap, conversion block; every amount 0 = off; no cash, top-up or transfer key). Optional `ATTRIBUTION_POLICY.products.<PHARMACY|LAB|NURSE>.windows`. Shapes are the ones the Kiorex API already validates locally, so the local validators can be removed after publishing.
- **COM-3 commission policy on the rate view (additive, same 1.13.0)**: `CommissionRateView` gains optional `disclosure` (provider-facing texts as the Kiorex super admin entered them, Arabic and English, empty = wording not set: hide the block, keep the numbers; `showOverrideReason`) and `counsel` (funds-flow counsel status of the market, informational); the rate spec gains optional `currency`, `rounding`, `minCollectMinor`, `graceDays`, `retryDays`, `invoiceDueDays`, `reminderDays`, `disputeWindowDays`, `savedMethodChargeAllowed`. No value and no wording is part of this package. Nothing required was added. NOT published.
- **Config kinds, configurability sweep (additive, same 1.13.0)**: `RECOMMENDATION_POLICY` (k never below 10), `REWARD_GUARDS` (loss block never below 30 days), `LIFECYCLE_STAGES`, `CROSS_PRODUCT_POLICY`, `REFERRAL_FRAUD_THRESHOLDS` (14 detection numbers, bounded on both sides), `INTEGRATION_RUNTIME` (circuit breaker and retry) and `INTEGRATION_MODES` (the approved mock or real mode per integration, never a credential). Every property carries a `default` equal to the value that shipped in code, so a stored version that omits a key changes nothing. `EXPERIMENT_POLICY`, `AUTOMATION_POLICY` and `ATTRIBUTION_MODELS` were already in this set; the platform now reads them. Proof: `test/growth-config-sweep.test.ts` plus the unchanged 1.12.0 baseline test.
- **Flags** (catalogue 103 keys): `growth.attribution_models`, `growth.cohorts_ltv`, `growth.fraud_scoring` (ON, shadow), `growth.automation_journeys`, `growth.ai_recommendations` (**launch-locked**, KX-11 governance), `growth.seo_automation`, `growth.market_onboarding`, `clinic.sponsored_promotions` (Clinic mirror, org scope), plus `growth.corporate` and `growth.loyalty` (both launch-locked). A flag absent from the catalogue evaluates ON today; after the publish these have documented defaults.
- **Events** (Kiorex outbox, aggregate references only): `ExperimentStarted`, `ExperimentStopped`, `ExperimentConcluded`, `ExperimentSrmDetected`, `ExperimentShipRequested`, `FraudCaseOpened`, `FraudCaseResolved`, `GrowthRecommendationProposed`, `GrowthRecommendationDecided`, `GrowthJourneyPublished`, `GrowthJourneyKilled`, `MarketOnboardingStateChanged`, `SeoQualityGateFailed`, `SeoVitalBudgetBreached`, the Phase 4 `CorporateAccountCreated`, `CorporateCodeRedeemed`, `CorporateLeadReferred`, and the Phase 4 loyalty events `LoyaltyPointsAccrued`, `LoyaltyPointsConverted`, `PartnershipCodeRedeemed` (internal, opaque references only). Optional fields: `PROVIDER_PROMOTION_UPDATED` gains `name`, `budgetCapMinor`, `perPatientLimit`, `eligibility`, `fundingMode`, `reviewKinds`; `PatientAcquisitionRecorded` gains `product`.
- **OpenAPI**: marketplace 1.7.0: `POST /promotions/{promotionId}/reverse`, `POST /promotions/{promotionId}/review-decision`, `GET /growth/staff-phone-match` (keyed hashes in, one boolean out), the optional `sponsoredDiscount {applied, amountMinor, reason}` on the `POST /bookings` 201 answer. Pharmacy and Lab `ProductAcquisitionBlock`: `origin` accepts `CROSS_PRODUCT`, optional `factRef`.
- **`src/growth.ts`**: `PHASE3_ERROR_CODES` (`JOURNEY_INVALID`, `RECOMMENDATION_NOT_AGGREGATE`) with statuses, `GROWTH_FLAGS_1_13`, `PRODUCT_FUNNEL_EVENTS` (`order_started`, `order_placed`, `lab_booking_started`, `lab_booking_placed`), `LOYALTY_TIERS`, `LOYALTY_ENTRY_TYPES` (ACCRUE, EXPIRE, REVERSE, TIER_BONUS, CONVERT: no wallet verb), `PARTNERSHIP_KINDS`, `PARTNERSHIP_STATUSES`, `PARTNERSHIP_FUNDING_MODES`, `LOYALTY_ERROR_CODES`, `QUARANTINE_TOUCH_ACTION`, `PROMOTION_EXPENSE_LINE_CODE`, `staffPhoneMatchHash` / `staffPhoneMatchDigits` and `fixtures/growth-v1.13/staff-phone-match-vectors.json` (the Clinic and Kiorex keep their own copy and prove it against the vectors).

- **Commission rates and charge status (COM-1 / COM-2, additive, same 1.13.0)**: the event `COMMISSION_CHARGE_STATUS_CHANGED` (the Clinic has emitted it since COM-1; Kiorex mirrors it as a claim, idempotently and in time order) and the optional `tenantId`, `clinicId`, `decisionAmount`, `disputeDeadline`, `disputeStatus` on the three `COMMISSION_CHARGE_*` events (Kiorly Clinic already sends them). Rates are set by default **per organisation type** (CLINIC, PHARMACY, LAB) and overridden **per organisation** by Kiorex super admins under maker-checker, append-only and effective-dated; the product only displays them. New signed Kiorex-to-partner commands: marketplace `POST /commission-rates` (and the documented `POST /commission-collections`), pharmacy `POST /marketplace/v1/commission-rates`, lab `POST /integration/v1/commission-rates`, all with the schema `CommissionRateView` (history rows with scope DEFAULT or ORG, kind RATE or INHERIT, effectiveFrom, reason, spec; a monotonic `version`; no actor identity). `src/commission-rate.ts` ships the vocabulary and the reference `effectiveCommissionRate` / `commissionAmountMinor`; `fixtures/commission-v1.13/rate-vectors.json` proves every implementation against the same cases. **No numeric rate is part of the contract**: an empty history is "rate not set" and no commission is charged (the numbers are a founder / finance decision). Proof: `test/commission-rate-1.13.test.ts`.

- **Cross-product hints (gap closure, optional)**: `PRESCRIPTION_SHARED.data.appointmentId` and `LabOrderPlaced.data.appointmentId` (the visit the document came from; absent = Kiorex infers within 7 days), the new Clinic event `CARE_PLAN_SUGGESTED` (ids and a time only; a clinician prompt for follow-up care at home), and an optional `acquisition` (existing `AcquisitionBlock`) on the marketplace `CarePlanRequest`; optional visit times `CHECKED_IN.checkedInAt`, `COMPLETED.checkedInAt` and `COMPLETED.completedAt` (the Kiorex short-visit fraud rule; times only).

### Not in 1.13.0 (needs a person)
- A separate `growth.product_ingest` flag: `growth.attribution` keeps gating it unless the founder asks for a switch.
- Ratification of the draft partner events (`OrderReady`, `DispenseCompleted`, `OrderRejected`, `LabResultReleased`) stays human (G-14).
- Counsel and founder gates on every launch-locked flag.

### Package
- `CONTRACTS_VERSION` = 1.13.0. Consumers pin it with `npm run pack:local` after the founder publishes.

### (history) the corporate set that was written as unreleased 1.14.0, now inside 1.13.0


Additive only. `package.json` stays 1.12.0 and no tarball is packed: 1.13.0 (wave 7 kinds, events and flags) has not been published, so a version jump here would hide it. Consumers keep the vendored 1.12.0 tarball and validate these items locally until the single publish.

### Added
- **Flag** `growth.corporate` (kiorex, global and market, **launch-locked**: counsel on employee data and benefit tax treatment, CFO on invoicing, H-16). `whenOff`: no code redeemed, no benefit quoted or applied; accounts, leads and aggregate reports stay visible to ops; benefits already reserved are settled normally.
- **Config kind** `CORPORATE_POLICY` (schema `src/growth-config/CORPORATE_POLICY.schema.json`): eligibility checks (open code, verified e-mail domain, approved HR list), funding mode, code format, HR list match window, `minAggregateK` (cannot be below 10). It holds **no price, discount value or ceiling**: those are per-account terms entered by ops after a signed contract (NEEDS_HUMAN).
- **Events**: `CorporateAccountCreated`, `CorporateCodeRedeemed` (Kiorex internal; opaque references only, never delivered to an employer) and `CorporateLeadReferred` (Clinic to Kiorex; company name, size bucket and an opaque contact reference only; creates no reward or fee share).
- **`src/growth.ts`**: corporate vocabulary (`CORPORATE_ACCOUNT_STATUSES`, `CORPORATE_FUNDING_MODES`, `CORPORATE_CODE_KINDS`, `CORPORATE_VERIFIED_BY`, `CORPORATE_LEAD_SOURCES`, `CORPORATE_LEAD_STATUSES`, `CORPORATE_BENEFIT_ENTRY_TYPES` (RESERVE, REDEEM, RELEASE, REVERSE only: no wallet verb), `CORPORATE_MIN_K` = 10, `CORPORATE_ERROR_CODES`).
- Tests: `test/growth-corporate.test.ts`; the three launch-locked lists in `flags-catalogue.test.ts` and `growth.test.ts` gained the new key.

## 1.12.0

Additive minor (no field, type string, path, enum value, config key or flag removed or renamed; every new field is optional; no required field added to an existing event, schema or request; the root entry point only gains exports). Foundations of the growth **Phase 2** (work package GRW-P2-X0 of `_docs/growth/GROWTH_PHASE2_4_WORK_PACKAGES.md`). Every default is `PROPOSED_DEFAULT`. Consumers pin 1.12.0 via `npm run pack:local` (`dist-pack/kiorex-contracts-1.12.0.tgz`).

### Added
- **Product discriminator** (Phase 4 foundation): `ReferralLinkCreated` and `ReferralLinkRevoked` gain optional `product` (`CLINIC` default, `PHARMACY`, `LAB`, `NURSE`; absent = `CLINIC`); new Kiorex-produced `ProductAcquisitionFact` (partner products only; origin, reason, decision, policy version, evidence hash, outcome; never patient data; it can only remove a fee, never add one); `src/growth.ts` `PRODUCTS`, `PARTNER_FACT_PRODUCTS`, `productOf`. `openapi/kiorly-pharmacy.v1.openapi.json` 0.3.0 and `kiorly-lab.v1.openapi.json` 0.5.0 gain the optional `acquisition` block **schema** (`ProductAcquisitionBlock`) on `OrderIntent` and `InboundLabOrder`; its use starts with package P4-B2.
- **Events** (JSON Schema, example, fixture in `fixtures/events-v2.4/`): `CampaignCreated`, `CampaignStatusChanged`, `CampaignBudgetThresholdReached`, `CampaignApprovalDecided`, `ReferralCodeIssued`, `ReferralRelationshipCreated`, `ReferralQualified`, `ReferralRejected`, `RewardIssued`, `RewardRedeemed`, `RewardReversed`, `RewardExpired`, `RewardHeld`, `AssistantConversationEscalated`, `AssistantBudgetBreakerTripped`, `LifecycleDecisionRecorded` (aggregate counters only), `IntegrationRunFailed` (all Kiorex-internal), `ProviderVerificationUpdateRequested` (Clinic to Kiorex), `ProviderVerificationDecided` (Kiorex to Clinic), `WAITLIST_OFFER_CREATED` and `WAITLIST_OFFER_EXPIRED` (Clinic; `WAITLIST_OFFER` stays the delivered event). No payload carries a name, phone, e-mail, message text or health datum.
- **Growth config kinds** with JSON Schema (also `@kiorex/contracts/growth-config/*`): `CAMPAIGN_POLICY`, `REFERRAL_RULES`, `REWARD_RULES`, `LIFECYCLE_POLICY`, `ASSISTANT_POLICY`, `INTEGRATION` (settings keyed by integration kind in one version); optional `ATTRIBUTION_POLICY.ltBinding` (`NONE` | `SESSION_HASH`, absent = `NONE`) and optional `SEO.delistedStatus` (`404` | `410` | `301_CLINIC`, absent = `404`) for the gap-closure package GC-1. `GROWTH_CONFIG_KINDS` names the new kinds next to the ten older proposed names (kept).
- **Flags** (`flags/catalogue.json`, 86 keys): `growth.campaign_approval_required`, `growth.provider_marketing_v2` (org scope, Kiorly Clinic), `growth.assistant_real_model` (**launch-locked**, safety-review gate), `growth.lifecycle_journeys`, `growth.referral_fraud_enforce` (OFF = shadow mode) and the ten concrete `growth.integrations.<kind>` keys (`googleads`, `searchconsole`, `ga4`, `playconsole`, `appstoreconnect`, `metaads`, `tiktok`, `whatsappcloud`, `fcmapns`, `crux`). `flags/safety-never-flags.json` gains five controls that are never flags: assistant emergency short-circuit, PHI guard on model input, consent check on marketing send, k-anonymity floor, `assertAdSafe`.
- **`src/growth.ts`**: campaign states and the transition table (`CAMPAIGN_STATES`, `CAMPAIGN_TRANSITIONS`, `canTransitionCampaign`, pause reasons, approval kinds, channels, care-type buckets), campaign error codes (`CAMPAIGN_NOT_FOUND` 404, `CAMPAIGN_INVALID` 422, `CAMPAIGN_INVALID_TRANSITION` 409, `CAMPAIGN_CEILING_EXCEEDED` 409, `CAMPAIGN_APPROVAL_REQUIRED` 409, `CAMPAIGN_SELF_APPROVAL` 403, `CAMPAIGN_BUDGET_EXHAUSTED` 409, `CAMPAIGN_LOCKED` 409, `CAMPAIGN_KEY_TAKEN` 409), message classes, referral code alphabet and validity (`isValidReferralCode`), referral reject reasons and statuses, reward modes, kinds, ledger entry types and reason codes, `rewardIdempotencyKey` (`rwd:<type lower case>:<opaque id>`), assistant tool names and error codes, `INTEGRATION_KINDS`.
- **OpenAPI**: `kiorex-growth` 1.1.0 (public `GET /growth/v1/campaign/resolve` returning only a landing target and a campaign token, never a budget; patient `GET /referral/me`, `POST /referral/invites`, `GET /referral/rewards`, `POST /referral/claim`; `POST /assistant/link`; `GET/PUT /preferences`; `patientSession` scheme). `kiorly-marketplace` 1.6.0: booking `channel` accepts `KIOREX_WHATSAPP`; the Kiorex pay-link registration `POST /pay/links` is documented; provider listings may declare `modalities` (including `VIDEO`); optional Rx `items[]` on `PRESCRIPTION_SHARED` and optional `followUp.intervalDays` beside (not inside) the signed visit `summary`. Waitlist join and leave and slot capacity were already in 1.1.0 and are unchanged. Rewards never reach the clinic: no referral or reward field exists on a marketplace call. `kiorex-webhooks` 1.2.0: delivery shapes of `ProductAcquisitionFact` and the provider verification loop.
- **`@kiorex/contracts/notify`**: `quietUntil(at, quiet, zone?)` additive third argument and optional `QuietHours.zone` (IANA). With a zone the end of the quiet window is computed on the local calendar, so the two nights a year Cairo changes its offset no longer end the window an hour early (fall back) or late (spring forward). The two-argument form is unchanged (fixed offset).

### Rev 2.6 amendment (still 1.12.0, additive): two separate credit systems and provider-sponsored promotions
- **Events**: Kiorex-internal `RefundDestinationChosen`, `RewardRestored`, `GoodwillGranted` (patient credit; never delivered to a clinic); Clinic `ProviderCreditGranted`, `ProviderCreditConsumed`, `ProviderCreditExpired` (provider wallet CR-05; never on a patient surface; aggregate-only toward ops); `PROVIDER_PROMOTION_UPDATED` (Clinic to Kiorex projection), `PromotionReviewDecided` (Kiorex to Clinic), `SponsoredDiscountReserved`, `SponsoredDiscountDebited`, `SponsoredDiscountReleased`, `SponsoredDiscountReversed` (Clinic to Kiorex). No payload carries a patient identity.
- **Optional fields**: `COMMISSION_CHARGE_CREATED` and `COMMISSION_CHARGE_REVERSED` gain `feeBasisMinor`, `sponsoredDiscountMinor`, `basisPolicyVersion` (also on `CommissionAdjusted`); marketplace `POST /bookings` gains the optional `sponsoredDiscount` block; both deposit-paid calls gain the optional `tender {cardMinor, patientCreditMinor, sponsoredDiscountMinor}`.
- **Marketplace 1.6.0**: signed promotion commands `POST /promotions/{promotionId}/reserve` (idempotent budget hold, refusals `BUDGET_EXHAUSTED`, `NOT_ELIGIBLE`, `PAUSED`, `WALLET_INSUFFICIENT`, `LIMIT_REACHED`, the patient travels only as an opaque keyed `patientRef`) and `/release`. Growth OpenAPI 1.1.0: `GET /growth/v1/credit`, `GET/POST/DELETE /growth/v1/credit/household`, `POST /growth/v1/rewards/quote` (checkout lines), `POST /pay/v1/refunds/preview`, schema `RefundDestination` (absent means ORIGINAL).
- **Flags**: launch-locked `growth.patient_credit`, `growth.refund_as_credit`, `growth.family_credit`, `growth.support_goodwill`, `growth.sponsored_promotions`; `clinic.provider_credit_v2`, `clinic.usage_bundles` (Kiorly Clinic, org scope, not locked).
- **Config**: new kind `SPONSORED_PROMOTION_POLICY` (commission basis `GROSS_BEFORE_SPONSORED` default, high-value thresholds, funding defaults); `REWARD_RULES` uses the work-package field names (`redemptionMaxBp`, `minPayableMinor`, `postToPayLedger`, `reversalWindowDays`, `holdMaxDays`, `manualApprovalAboveMinor`, `issueOn` without SIGNUP or BOOKING_CREATED) and the optional `credit` block (`maxOpenBalanceMinor`, `refundAsCredit`, `family`, `goodwill`, `campaignScope`).
- **`src/growth.ts`**: `REWARD_KINDS_V2`, `REWARD_FUNDING`, `REFUND_DESTINATIONS` and `refundDestinationOf` (anything but the exact string `CREDIT` is ORIGINAL), `GOODWILL_REASONS`, `REWARD_ISSUE_ON`, `CHECKOUT_LINE_CODES`, promotion statuses, reserve refusals and budget entry types.
- **`fixtures/credit-ledger-vectors.json`**: fixed numbers both credit implementations must pass (refund allocation with the RC-4 invariant including the D 500, S 100, C 150, K 250 example, FIFO with scoped lots first, expiry, reversal). Tests: `test/growth-1.12-credit.test.ts`.

### Package
- `CONTRACTS_VERSION` = 1.12.0. Tests: `test/growth-1.12.test.ts` (additive diff against `test/growth-baseline-1.11.0.json`: events, OpenAPI paths and schema properties, config schemas, flags, `growth.ts` exports; new events, OpenAPI, vectors in `fixtures/growth-v1.12/vectors.json`, config schemas, flags, safety controls), `test/notify/quiet-until-zone.test.ts` (Cairo DST vectors). Older tests accept 1.12 where they pinned 1.11 and their expected lists grew only by the additions above.

## 1.11.0

Additive minor (no field, type string, path, enum value or flag removed or renamed; every new field is optional; no required field added). Closes the contract gaps listed in the growth Wave 2 and 3 as-built notes (packages F, C, J, D1). Every default is `PROPOSED_DEFAULT`. Consumers pin 1.11.0 via `npm run pack:local` (`dist-pack/kiorex-contracts-1.11.0.tgz`).

### Added
- `src/growth-config/SEO.schema.json`: optional keys `templates` (title and description per locale `ar`/`en` and page type `home, hub, city, district, care-district, city-hub, district-hub, same-day, telemedicine, doctor, nurse, clinic, pharmacy, lab`; no markup, at most 120/320 characters), `paginatedIndexable`, `reviewMarkupMinCount` (1..1000), `sameDayWindowHours` (1..72), `minAvailableProviders` (1..50), `maxParentSimilarityPercent` (50..100). They are the keys kiorex-platform `validateSeoExtensions` (apps/api/src/growth/seo) already honours, so the maker-checker write path can now store them. Placeholder names inside a template are validated by Kiorex (the JSON Schema cannot express them).
- `openapi/kiorly-marketplace.v1.openapi.json` 1.4.0 -> 1.5.0: optional `lt` (Clinic link-touch token) on `POST /bookings`; signed link registry lookup `GET /referral-links/{code}` (`marketplaceGetReferralLink`, 404 `REFERRAL_LINK_NOT_FOUND`) and the reconciliation feed `GET /referral-links` (`marketplaceListReferralLinks`, `updatedSince`, `limit`, `cursor`); schemas `ReferralLinkRecord`, `ReferralLinkPage`, `ReferralLinkError`. Both reads use the existing marketplace HMAC; no patient data.
- Events: `ReferralLinkCreated` gains optional `orgRef` and `clinicRef`; new Clinic-produced `ReferralLinkRevoked` (`linkCode`, `orgRef` required, `revokedAt`, optional `reason`). Kiorex consumes both to keep its link registry (code known before its first token; a revoked code stops deciding PROVIDER_LED for new bookings). Fixtures in `fixtures/events-v2.4/`.

### Link registry mechanism (ARCH 4.2 and 6.4)
1. The Clinic emits `ReferralLinkCreated` / `ReferralLinkRevoked` (and `PAUSED` is visible through the lookup) through its outbox, with the organisation reference.
2. Kiorex `LinkRegistryService` stores code -> organisation and the status. A code can belong to one organisation only (a conflicting claim is never honoured).
3. When an event was missed, Kiorex reads `GET /referral-links/{code}` (signed) at decision time for an unknown or stale code, and reconciles with `GET /referral-links?updatedSince=`.
4. A revoked or paused code never makes a new booking PROVIDER_LED, whatever the age of the signed `lt`. Revocation can only remove a fee, never add one. The Clinic keeps its own booking-time check.

### Package
- `CONTRACTS_VERSION` = 1.11.0. Tests: `test/link-registry-1.11.test.ts` (additive diff against `test/growth-baseline-1.10.0.json`, SEO keys, `lt`, registry operations, events); older tests accept 1.11.

## 1.10.0

Additive minor (no field, type string, path, enum value or flag removed or renamed; every new field is optional; the root entry point only gains exports). Publishes the contract of the **growth and patient acquisition engine** (ARCH `_docs/growth/GROWTH_ARCHITECTURE_DECISIONS.md`, work package GRW-P1-A). Every default below is `PROPOSED_DEFAULT` until the founder ratifies it. Consumers pin 1.10.0 via `npm run pack:local` (`dist-pack/kiorex-contracts-1.10.0.tgz`).

### Added
- `openapi/kiorly-marketplace.v1.openapi.json` 1.3.0 -> 1.4.0: optional signed `acquisition` block on `POST /bookings` (`AcquisitionBlock`: `origin` PROVIDER_LED | MARKETPLACE | UNATTRIBUTED, `decisionId`, `policyVersion`, `reason`, `evidenceHash` sha256 hex, optional `touch {kind, ref, at}`), optional documented `attribution`, and 400 `ACQUISITION_BLOCK_INVALID` / `ACQUISITION_EVIDENCE_HASH_INVALID`. Responses are unchanged. A Clinic that does not know the block ignores it and treats the booking as `UNATTRIBUTED`; today's chargeability rule applies unchanged. The block can only REMOVE a commission, never add one.
- `openapi/kiorex-growth.v1.openapi.json` 1.0.0 (new, draft): public `POST /growth/v1/touch`, `POST /growth/v1/events`, `GET /api/v1/bootstrap` (path `/bootstrap` under the `/api/v1` server) and the evidence read `GET /growth/v1/evidence/{bookingId}` (ops session or signed partner). Generated types: `GrowthApi`.
- Events (JSON Schema, examples, `fixtures/events-v2.4/*`): `CommissionAdjusted` (kiorly-clinic), `PatientConsentUpdated` (kiorex), and the internal-outbox `AttributionAssigned`, `PatientAcquisitionRecorded` (kiorex) and `ReferralLinkCreated` (kiorly-clinic); the internal ones are never delivered to partners.
- Additive optional fields: `COMMISSION_CHARGE_CREATED` and `COMMISSION_CHARGE_REVERSED` gain `decisionRef`, `origin`, `policyVersion`; `PROVIDER_PROFILE_UPDATED` gains `widgetOrigins[]` (https origins, at most 10); every appointment status event gains `acquisitionOrigin`.
- Flags (`flags/catalogue.json`, 68 keys now): `growth.provider_links`, `growth.attribution`, `growth.ssr_public_pages`, `growth.seo_landing_pages`, `growth.widgets`, `growth.deep_links`, `growth.campaigns`, `growth.experiments`, pattern `growth.integrations.<kind>`, and launch-locked `growth.analytics_visitor`, `growth.marketing_messaging`, `growth.patient_referral`, `growth.rewards`, `kiorex.whatsapp_ai_assistant`. Safety controls stay out of the catalogue (ADR-025).
- `src/growth.ts`: `ACQUISITION_ORIGINS`, `ATTRIBUTION_REASON_CODES`, `ACQUISITION_SOURCE_KINDS`, `COMMISSION_DISPUTE_REASONS` (adds `PROVIDER_LED_EVIDENCE`), `GROWTH_EVENT_NAMES` (15 canonical funnel events, client and server partitions), `GROWTH_ERROR_CODES` and `GROWTH_ERROR_STATUS`, `GROWTH_CONFIG_KINDS`, widget origin rule (`isValidWidgetOrigin`, 10 max), `growthCanonicalJson`, `computeAttributionInputsHash` (the `evidenceHash`), `validateAcquisitionBlock`, `validateGrowthConfig`, `acquisitionOriginOf`.
- `src/growth-config/*.schema.json` (also exported as `@kiorex/contracts/growth-config/*`): JSON Schemas for config kinds `ATTRIBUTION_POLICY`, `SEO`, `WIDGET_POLICY`, `CONSENT_DEFAULTS`, `MARKET_GROWTH`. The other kinds of ARCH section 16 ship with their phase.
- Fixtures `fixtures/growth-v1.10/{vectors,acquisition-examples}.json`: fixed vectors for the canonical JSON, the evidence hash and the widget origin rule. Clinic keeps its own copy of the helpers (its Docker build context cannot reach this package) and proves them against these vectors, as it does for the 1.9.0 intake helpers.

### Package
- `CONTRACTS_VERSION` = 1.10.0. Tests: `test/growth.test.ts` (additive diff against a 1.9.0 snapshot, acquisition examples, vectors, events, flags, config schemas), `test/flags-catalogue.test.ts` extended.

## 1.9.0

Additive minor (no field, type string, path or flag removed or renamed). Publishes the partner **connection intake** that kiorex-platform has served since ADR-040 and secures it. Consumers pin 1.9.0 via `npm run pack:local` (`dist-pack/kiorex-contracts-1.9.0.tgz`).

### Added
- `openapi/kiorex-partner-intake.v1.openapi.json` 1.0.0: `POST /partners/v1/connection-requests` (`submitConnectionRequest`) and `GET /partners/v1/connection-requests/{id}` (`getConnectionRequestStatus`), request/response schemas (strict, `additionalProperties: false`), error codes (`INVALID_JSON`, `INVALID_REQUEST`, `INVALID_KIND`, `INVALID_BASE_URL`, `CREDENTIALS_REQUIRED`, `READINESS_TOO_LARGE`, `INTAKE_UNAUTHORIZED`, `PAYLOAD_TOO_LARGE`, `RATE_LIMITED` with `Retry-After`, `PARTNER_CONNECTION_NOT_FOUND`). Generated types: `PartnerIntakeApi`.
- `src/intake.ts`: `deriveIntakeSigningKey`, `signIntakeRequest`, `verifyIntakeSignature`, `generateEnrolmentCode`, `generateIntakeKey`, `newIntakeNonce`, `enrolmentIdOf`, constants (`INTAKE_MAX_BODY_BYTES` 64 KiB, 5 minute window, nonce pattern).
- Test `test/partner-intake.test.ts` (spec shape, fixed signing vector, sign/verify, replay window).

### Behaviour change on an existing, previously unpublished endpoint (documented, not a published-contract break)
- The first request of an organisation must be signed with a one-time **enrolment code** created by Kiorex ops (`X-Kiorex-Enrolment: kxe_<id>`); the response returns an **intake key** once, which signs every later request. Clinic and Nurse no longer sign with the shared Kiorly webhook secret; Pharmacy and Lab no longer sign with the webhook secret they submit (that secret only configures their own outbound webhooks). Single use, expiry (default 7 days, max 14), revocable, audited, stored as sha256 only. Replay protection: 5 minute timestamp window plus a single-use signed `nonce`. Every authentication failure is the same 401 `INTAKE_UNAUTHORIZED`. Rate limits per IP and per orgRef; 429 carries `Retry-After`.

### Package
- `CONTRACTS_VERSION` = 1.9.0.

## 1.8.0

Additive minor (no field, type string, path or flag removed or renamed; every new field is optional). Founder-delegated decisions of 23 Nov 2026 (`PROPOSED_DEFAULT delegated by founder 23 Nov 2026` where a policy is involved). Consumers pin 1.8.0 via `npm run pack:local` (`dist-pack/kiorex-contracts-1.8.0.tgz`).

### Arabic names (partner catalogues)
- `kiorly-pharmacy.v1.openapi.json` 0.1.0 -> 0.2.0: `CatalogueItem` and the `Quote` items gain optional `nameAr`, `formAr` (Arabic dosage form), `strength`/`form` (quote) and `activeIngredient` (catalogue). Absent => clients fall back to `name` / `form` (never blank). Search on both partners already matches Arabic and English; GET `/catalogue?q=` accepts either script.
- `kiorly-lab.v1.openapi.json` 0.3.0 -> 0.4.0: `GET /tests` items gain optional `nameAr`, `preparationAr`, `sampleTypeAr`; `POST /tests/quote` tests gain optional `nameAr`.

### OUT_FOR_DELIVERY
- New event `OrderOutForDelivery` (producer kiorly-pharmacy, `v2-draft`): `orderId`, `pharmacyId`, `branchId?`, `outForDeliveryAt`, `estimatedDeliveryMinutes?`, `dispatchedBy?`. Sits between `OrderReady` and `DispenseCompleted`, DELIVERY orders only, no address or courier contact. Kiorex mirrors it as `OUT_FOR_DELIVERY`; a Kiorex that does not know the event ignores it (unknown order types are acknowledged and dropped), and `DispenseCompleted` still completes the order, so old consumers keep working.
- `OrderResult.status` (pharmacy OpenAPI) may now be `OUT_FOR_DELIVERY` (consumers must tolerate unknown values, as before).

### Partial fulfilment
- `DispenseCompleted` gains optional `lines[{sku, quantityRequested, quantityDispensed}]` and `deliveryMade`. With `partial: true` and `lines`, Kiorex refunds the rejected/unavailable lines pro-rata (policy `PROPOSED_DEFAULT`, configurable per market/org); without `lines` the order still parks in `PARTIAL_REVIEW` exactly as before.

### Package
- `CONTRACTS_VERSION` = 1.8.0. Tests: `test/schemas.test.ts` (OrderOutForDelivery, old and new DispenseCompleted payloads), `test/partner-additive.test.ts` (Arabic fields optional and non-required, OUT_FOR_DELIVERY in the status enum, 1.7.0 payloads still validate).

## 1.7.0

Additive minor (no field, type string, path or flag removed or renamed; the root entry point is unchanged). Adds the shared **notification layer** as a new subpath export `@kiorex/contracts/notify` (ESM + CJS + types): pure TypeScript, no I/O, designed to sit above each product's channel adapters (SMS, Email, WhatsApp, Push, in-app inbox). Full guide: `docs/NOTIFICATION_LAYER.md`. Consumers pin 1.7.0 via `npm run pack:local` (`dist-pack/kiorex-contracts-1.7.0.tgz`).

### Added (`src/notify/`)
- `NotificationIntent` (type code, recipient `{id, phone?, email?, deviceIds?, locale ar|en}`, params, severity ROUTINE | IMPORTANT | CRITICAL, `idempotencyKey`, `dedupe`).
- `TemplateRegistry` and `simpleTemplate`: per intent, per-channel renderers with ar/en (SMS text with segment check, email subject/html/text, WhatsApp template name + vars or free text, push title/body/deep-link `data`, in-app inbox item), `validate()` for CI.
- PHI-free guard: templates declare `allowedParams` (undeclared keys rejected), `PhiGuard` rejects configured patterns in SMS, push and WhatsApp bodies.
- `RoutingPolicy` (`DEFAULT_ROUTING`): ordered channels per severity, fallback after no delivery receipt within a timeout, CRITICAL fans out in parallel; the in-app inbox is a sidecar written first.
- Preference and consent gate (`PreferenceStore`, `evaluateGate`, `quietUntil`): consent, opt-out, quiet hours with CRITICAL / `quietBypass` override, WhatsApp 24 h window and template rule, missing-address skip with a recorded reason.
- Normalized `DeliveryStatus` (QUEUED, SENT, DELIVERED, READ, FAILED, SKIPPED), forward-only `mergeStatus`, per-channel vendor normalizers, `parseNeutralStatusBody`.
- One `AuditRecord` shape and `AuditSink`; `DispatchStore` (idempotency, dedupe, provider-ref index, due list) with `MemoryDispatchStore`.
- `ChannelAdapter` interface (`send`, `parseWebhook`, `verify`) and `NotificationService` (`dispatch`, `tick`, `applyStatus`, `handleWebhook`) taking injected adapters, preference store, audit sink, store and clock.
- `MockChannelAdapter` and `createMockAdapters` for tests.

### Package
- `exports["./notify"]` plus `typesVersions` (node-resolution consumers); tsup builds a second entry (`dist/notify.{js,cjs,d.ts,d.cts}`). `CONTRACTS_VERSION` = 1.7.0.

### Tests
- `test/notify/` (60 tests): routing, fallback timing with a fake clock, CRITICAL fan-out, consent, opt-out, quiet hours, WhatsApp window, PHI guard, idempotency and dedupe, status normalization, webhook replay and out-of-order, ar/en rendering, audit shape. 100 % statements, branches, functions and lines on `src/notify`.

### Adoption
- kiorex-platform adopts it first (see `docs/NOTIFICATION_LAYER.md`); clinic, pharmacy, lab and passport are NOT migrated yet, the migration order is documented.

## 1.6.0

Additive minor (no field, type string, path or flag removed or renamed). Ratifies the Kiorly Lab proposals of `kiorly-lab/Docs/NURSE_SAMPLES.md` (NH-LB-034) for KNLAB01 / KLORD05: a nurse-collected sample handed to Kiorly Lab through Kiorex. Kiorly Nurse stays an EDITION of Kiorly Clinic (ADR-031): no new repository, producer or event type. No tax-authority fields. Consumers pin 1.6.0 via `npm run pack:local` (`dist-pack/kiorex-contracts-1.6.0.tgz`).

### Events
- `LabOrderPlaced` (producer kiorly-clinic): new OPTIONAL `originEdition` (CLINIC | NURSE), `prescriberName`, `identifiersChecked` (>= 2 DISTINCT identifier KINDS from the Lab's vocabulary `fullName | dateOfBirth | phone | nationalId | externalId`, never values; `fullName` is accepted for nurse intake only), `patient` (minimum demographics `fullName`, `dateOfBirth`, `sex`, `phone`, `preferredLocale`; sent only under the consent token, relayed by Kiorex and not retained, never a national id) and `nurseCollection` (`visitRef`, `collectorRef`, `collectorName`, `collectedAt`, `handedOverAt`, `temperatureC`, `samples[{label, specimenType, container}]` with the tube-label pattern `^[\x21-\x7e]{3,40}$`). A Clinic-edition event is unchanged.
- `LabOrderCreated` / `LabOrderStatusChanged` (producer kiorly-lab): new OPTIONAL `originEdition: "NURSE"`; `source` stays `KIORLY_CLINIC` (the enum is not widened).
- Example: `fixtures/nurse-lab-handoff-v1.6.json`.

### OpenAPI `openapi/kiorly-lab.v1.openapi.json` 0.2.0 -> 0.3.0 (still `x-status: draft`)
- `InboundLabOrder` stays strict (`additionalProperties: false`), relaxed ONLY for the new optional `nurseCollection` (schema `NurseCollection`, strict), `identifiersChecked` (min 2) and `collection.districtId`; `consentChannels` gains `KIORLY_NURSE_IMPORT`.
- Third client source `KIORLY_NURSE` (`x-client-sources`): submits only nurse-collected orders; documented 409 `ACCESSION_DUPLICATE` and 422 refusals (`CONSENT_REQUIRED`, `TWO_IDENTIFIERS_REQUIRED`, `COLLECTED_IN_FUTURE`, `HANDOVER_TIME_INVALID`, `SAMPLE_*`).
- New `GET /integration/v1/orders/{sourceRef}/custody` (`labGetOrderCustody`, schema `LabOrderCustody`): per specimen custody events (type, time, temperature, `by: NURSE | LAB`), no names, no PHI; KIORLY_NURSE / KIORLY_CLINIC clients, own orders only.

### OpenAPI `openapi/kiorly-marketplace.v1.openapi.json` 1.2.0 -> 1.3.0
- New `POST /lab-orders/{orderId}/status` (`marketplaceLabOrderStatus`): Kiorex relays the lab status of a hand-off to the Kiorly tenant (status, sanitized custody events, and on release the report id + secure link). No results, no PHI. Idempotent; the headline status is monotonic (a stale push answers 200 `applied:false`).

- `PARTNER_DEV_DEFAULTS.labNurse` (dev client `kl_dev_nurse`, KIORLY_NURSE source): Kiorex's second registration at the Lab.

### Tests
- Nurse `LabOrderPlaced` example validates, malformed tube label / no samples / single identifier / unknown edition / missing consent token are refused; `originEdition` on the Lab events; strict-order relaxation limited to the three ratified fields; custody `by` enum; marketplace status push.

## 1.5.0

Additive minor (no field, type string, path or flag removed or renamed). Rev 2.3 contracts (KX-09 v2.3 §03/§04/§08, backlog item 1 of `_docs/CHANGES_2.2_to_2.3.md`; Kiorly Nurse is an edition of Kiorly Clinic, KX-23 / ADR-031, so there is no new repository, client or endpoint set). No tax-authority fields anywhere. Consumers pin 1.5.0 via `npm run pack:local` (`dist-pack/kiorex-contracts-1.5.0.tgz`).

### OpenAPI `openapi/kiorly-marketplace.v1.openapi.json` 1.1.0 -> 1.2.0 (KX-09 §03)
- `GET /providers` (KX-09 §03): documented response adds optional `profession` (PHYSICIAN | DENTIST | PHYSIOTHERAPIST | NURSE, ADR-029), `edition` (CLINIC | NURSE), `serviceLocations[]` (IN_CLINIC | HOME), `coverageDistricts[]`, `verification.register`, `assignsClinician` (agencies). New `components.schemas`: `Profession`, `Edition`, `ServiceLocation`, `ProviderV23Fields`, `ProviderVerification`, `ProviderList`.
- `GET /clinics/{clinicId}/slots` (KX-09 §03): optional query `serviceLocation`, `district`, `lat`, `lng`; slots now carry `serviceLocation` + `district` (schema `Slot`); documented 404 (listing not LIVE) and **422 `OUT_OF_COVERAGE`**.
- `POST /holds` (KX-09 §03, KX-05 HVBK): request body schema `SlotHoldRequest` with optional `visitAddress {district, line1, building, floor, flat, landmark, lat, lng}` (`VisitAddress`; only `district` is required inside it; the address is mandatory in practice for HOME visit types, which the schema cannot express because visit type is looked up server-side); documented 409 `SLOT_TAKEN` and 422 `OUT_OF_COVERAGE`.
- `POST /bookings` (KX-09 §03/§08): documented **422 `OUT_OF_COVERAGE`** (zone change after hold: release the hold, show in-zone alternatives); the address is carried from the hold.
- `POST /care-plan-requests` (KX-09 §03, **P3, draft**): `marketplaceCreateCarePlanRequest`, `x-status: draft`, `x-phase: P3`, idempotent on `requestRef`, 422 when the provider offers no care plans. Not added to `consumer/kiorex-consumer-contract.json` (not required until P3 ships).
- Generated SDK types regenerated (`KiorlyMarketplaceApi`).

### Events (all `producer: kiorly-clinic`, `x-status: v2-draft`; schemas + examples + generated types; example copies in `fixtures/events-v2.3/`)
- `HOME_VISIT_ASSIGNED` (KX-09 §04, KX-23 KNKX01): assignee `displayName`, `photoUrl`, `badge`, `profession`; **phone/mobile/email forbidden**; no address.
- `HOME_VISIT_EN_ROUTE` (KX-09 §04): `enRouteAt`, optional coarse `etaMinutes`; no coordinates/address.
- `HOME_VISIT_ABORTED_UNSAFE` (KX-09 §04, KX-05 BR61): `noShow` const `false`, `depositAction` const `HOLD_FOR_REVIEW` (never auto-forfeit), category-only reason, optional `district`.
- `SAFETY_ALERT_RAISED` (KX-09 §04/§08, KX-05 HVSAF): `kind` TIMER_EXPIRED | SOS | UNSAFE_ABORT, `deliverTo` ORG_SAFETY_CONTACT | KIOREX_OPS, `deliverWithinSeconds` const 60, optional `district`; no free text.
- `CARE_PLAN_CONFIRMED` / `CARE_PLAN_ENDED` (KX-09 §04, P3 draft, Nurse edition, KX-23 KNCP): schedule with appointment IDs / end reason and counts; no clinical content.
- `ReferralIssued` (KX-09 §04, KX-05 PT04): consent token required; secure link and ids only (no diagnosis/notes).
- `MedicationOrderShared` (KX-09 §04, KX-23 KNMAR/BR57): consent token, signed `orderVersion` and `expiresAt` required; secure link only (no medicine lines).
- Across home-visit/safety/care-plan events `visitAddress`, `address`, `line1`, `lat`, `lng`, `latitude`, `longitude`, `geostamp`, `phone` are schema-forbidden (KX-09 §04, KX-08 §07 geostamp retention; analytics are district-level only). `SLOTS_CHANGED`, `COMPLETED` etc. unchanged (their optional `serviceLocation`/arrival time from KX-09 §04 remain tolerated additive fields).

### Flags (KX-08 §10 Rev 2.3, KX-23 §09, KX-05 §11): 15 new keys, catalogue now 57 entries
- `clinic.profession.physiotherapy`, `clinic.home_visits` (launch-locked, GHV1 + GHV2), `clinic.home_route_view` and `clinic.home_dispatch` (both depend on `clinic.home_visits`).
- `nurse.edition`, `nurse.individual_tenants` (dep `nurse.edition`), `nurse.care_plans` and `nurse.mar` (launch-locked, GKN1), `nurse.private_duty_shifts` (dep `nurse.edition`), `nurse.family_updates` (Integration, dep `whatsapp_reminders`), `nurse.individual_kiorex_listing` (launch-locked, GKN2, dep `kiorex.home_visits`).
- `kiorex.home_visits` (launch-locked, GHV1 + GHV2, dep `clinic.home_visits`), `kiorex.category.physiotherapy` (launch-locked, GPR1), `kiorex.category.nursing` (deps `kiorex.home_visits`, `nurse.edition`), `kiorex.visit_tracking` (dep `kiorex.home_visits`).
- `clinic.specialty_templates.<code>`: gate text extended with `physio: GPR2` (KX-05 §07). Additive catalogue fields `gateIds[]` (GHV1, GHV2, GPR1, GPR2, GKN1, GKN2, NH010) and `edition: "NURSE"` (nurse.* keys); `FlagProduct` gains `"kiorly-nurse"`; generated `FLAGS.*` constants for the new keys.
- `flags/safety-never-flags.json` (ADR-025): 4 new never-a-flag controls: `scope_of_practice_enforcement`, `profession_verification`, `home_visit_safety` (safety timer, SOS, unsafe-abort, address masking), `mar_safety_checks` (allergy/duplicate checks, doctor-order requirement).

### Tests / fixtures
- Tests: schema validity and examples for the 8 events, PHI/address/phone exclusion, BR61 no-penalty constants, 60 s safety delivery; flag catalogue vs ADR-025, per-key class/scopes/dependencies/gates, acyclic dependency graph; OpenAPI additions; drift test now asserts the pinned spec is an additive **superset** of the Kiorly OpenAPI file instead of byte-equal (see below).
- `fixtures/events-v2.3/*.json` (envelope examples) and `fixtures/marketplace-v1.2-home-visit.json` (provider sync, HOME slots, hold with address, OUT_OF_COVERAGE, care-plan request), validated in tests.

### Kiorly side must implement (NOT done here; `clinics-management/apps/api/openapi/marketplace.openapi.json` is untouched)
The Kiorly OpenAPI file still equals the 1.1.0 text. Until Kiorly implements the following and re-exports the file, `kiorly-marketplace.v1.openapi.json` is intentionally a superset of it (the drift test enforces "superset, nothing removed or changed"):
1. Provider sync: emit `profession`, `edition`, `serviceLocations[]`, `coverageDistricts[]`, `verification.register`, `assignsClinician`.
2. Slots: accept `serviceLocation`, `district`, `lat`, `lng`; return `serviceLocation` and `district` on slots; 422 `OUT_OF_COVERAGE`.
3. Holds: accept and validate `visitAddress`; require it for HOME visit types; 422 `OUT_OF_COVERAGE` on hold and on book; address carried from hold to booking, encrypted, masked after 24 h.
4. `POST /marketplace/v1/care-plan-requests` (P3).
5. Outbox emitters for the 8 events above.
When Kiorly re-exports, copy the file back over `openapi/kiorly-marketplace.v1.openapi.json` (or re-apply the diff) and the drift test can return to strict equality.

### Assumptions (documents ambiguous; narrowest additive shape chosen)
- Marketplace spec had no `components`; schemas were added as `components.schemas` and the file re-serialised (`JSON.stringify` 2-space), so the diff is larger than the semantic change. OpenAPI stays 3.0.3 (`nullable`, single-value `enum` instead of 3.1 `const`).
- Error code for "provider does not offer care plans" is not named in KX-09: `CARE_PLANS_NOT_OFFERED`. Care-plan request body (`requestRef`, `clinicId`, `clinicianId?`, `typeId?`, `preferredStartDate?`, `notes?`, `visitAddress?`, `patient`) and the ack are my minimal draft; 200 on first and replayed request.
- `OUT_OF_COVERAGE` body shape (`statusCode`, `code`, `message`, `district?`, `alternatives?[]`) is assumed; Kiorly may return only code + message.
- Event payloads: KX-09 lists only guarantees, not fields. Fields beyond those guarantees (e.g. `reasonCategory` values, `kind` values for alerts, care-plan `reason` values, `etaMinutes`, `orderVersion`) are minimal assumptions. `HOME_VISIT_ASSIGNED` carries no district. Aggregate types: `Appointment` (home-visit events), `SafetyAlert`, `CarePlan`, `Referral`, `DoctorOrder` (from KX-08 §07 entity names). `ReferralIssued` / `MedicationOrderShared` carry a secure link and ids but no clinical content (same pattern as `LabResultReleased`); receiver fetches content with the consent token.
- Status `v2-draft` for all 8 events until the producers ratify (same convention as the Lab drafts); `consumers` for ReferralIssued/MedicationOrderShared are other Kiorly tenants via Kiorex, so the envelope keeps `target: KIOREX` like other Kiorly Clinic events.
- Nurse flags use `product: "kiorly-nurse"` (KX-08 lists the product "Kiorly Nurse") but Nurse runs inside the Clinic runtime, so the control-plane snapshot `product` enum is unchanged and platform should serve `nurse.*` in the `kiorly-clinic` snapshot. The edition rule ("nurse.* evaluate only for NURSE-edition orgs", KX-08 §08) is encoded as catalogue metadata only; `evaluateFlag` is NOT changed (follow-up if platform wants it in the evaluator).
- Gate evidence ids are placeholders (`gateIds` are labels, no gate is recorded satisfied, per CLAUDE.md NEEDS_HUMAN). `clinic.profession.physiotherapy` is a plain Module flag as in KX-08; the physio template launch lock (GPR2) lives on the existing `clinic.specialty_templates.<code>` pattern key.
- `package-lock.json` version string (stale at 1.3.0) not touched.

## 1.4.1

Patch (loosening, additive). Record-share events (`VISIT_SUMMARY_SHARED`, `PRESCRIPTION_SHARED`, `RECORD_SHARE_REVOKED`) now also accept `aggregateType: "Record"` (the vault-record naming used by Kiorex tooling); Kiorly Clinic keeps emitting `Encounter` / `Patient`, which stay the canonical values.

## 1.4.0

Additive minor (no field removed or renamed). Reconciliation of Kiorex <-> Kiorly Pharmacy / Kiorly Lab against the RUNNING services (first real HTTP integration; before this only fake partner servers existed).

- **Partner addressing (resolves NH-PH-024).** There is NO `X-Kiorex-Org-Id` header. The partner integration **client key** (`X-Kiorly-Client-Key`, already part of the request scheme) is bound to exactly one partner organisation on the partner side, so the HMAC credentials address the tenant; the branch/lab is addressed by id in the path/body (`pharmacyId` = branch id, `labId`).
- **Webhook scheme extension.** `WEBHOOK_HEADERS.clientKey` / `signWebhook({ clientKey })`: partners add `X-Kiorly-Client-Key` to outbox events so Kiorex picks the per-partner webhook secret (Kiorly Clinic keeps the single global secret and does not send it).
- **Constants.** `PARTNER_API_PATH` (`/marketplace/v1` for pharmacy, `/api/v1/integration/v1` for lab), `PARTNER_WEBHOOK_PATH` (`/api/v1/webhooks/pharmacy|lab` on Kiorex), `PARTNER_DEV_DEFAULTS` (dev keys, local only).
- **OpenAPI** `openapi/kiorly-pharmacy.v1.openapi.json` (new, draft): `GET /pharmacies`, `GET /catalogue`, `POST /catalogue/quote`, `POST /orders` (idempotent on orderId), `POST /prescriptions/validate`, `POST /orders/{orderId}/cancel`, `GET /availability`. `openapi/kiorly-lab.v1.openapi.json` 0.2.0: `GET /labs`, `GET /tests`, `POST /tests/quote`, `GET /labs/{labId}/slots`. `openapi/kiorex-webhooks.v1.openapi.json` 1.1.0: `POST /webhooks/pharmacy`, `POST /webhooks/lab`.
- Events: no schema change. `OrderReady`/`DispenseCompleted`/`OrderRejected`/`LabResultReleased` stay `v2-draft` until the owners ratify (NEEDS_HUMAN #23).

## 1.3.0

Additive minor (no field removed or renamed). Kiorly Lab draft contracts (kiorly-lab NH-LB-025), all `x-status: v2-draft` / `draft`.

- **Events** (producer `kiorly-lab`, mirroring its outbox emitters; envelope `target: KIOREX`): `LabOrderCreated`, `LabOrderStatusChanged`,
  `LabCriticalEscalated`, `LabReportCorrected`, `LabInvoiceIssued`, `LabPaymentRecorded`. Ids, statuses and amounts only; never result
  values (`values`/`results` are forbidden on the critical and report events). Money in these two events is a decimal in major units
  (that is what Kiorly Lab emits today), unlike Kiorex's integer minor units.
- **OpenAPI** `openapi/kiorly-lab.v1.openapi.json` (`x-status: draft`): inbound `POST /integration/v1/orders` (`labCreateOrder`, idempotent on
  `sourceRef`), plus `GET /integration/v1/orders/{sourceRef}`, `POST .../cancel`, `GET /integration/v1/reports/{reportId}/pdf`. Same HMAC
  scheme as the marketplace API. Not frozen until NH-LB-023 is approved.
- Examples for `kiorly-lab` events now include `target: "KIOREX"` (as Kiorly Lab sends); `LabResultReleased` is unchanged.
- Kiorly Pharmacy: not checked in this release (no emitters yet).

## 1.2.0

Additive minor (no field removed or renamed). Kiorex Passport (kiorex-account) identity work KA-06/08/09/10/11.

- **Events** (producer `kiorex-account`, status `v2-draft`): `guardian.link.changed` (KA06), `membership.changed` (KA09),
  `account.merged` (KA08). Identifiers and relationship facts only, no clinical data (ADR-013).
- **Access-token claims** (documented here because they are the identity contract; no schema file exists for tokens). All additive,
  all optional, none clinical: `acr` (`urn:kiorex:acr:basic` | `urn:kiorex:acr:mfa`) and `amr` (RFC 8176 values plus `totp`, `fed`)
  and `auth_time` as the step-up signal (KA10); `kx_orgs: [{org_id, role_hint}]` only when scope `kx_org` is requested (KA09);
  `act: {sub}` (RFC 8693 actor) on guardian acting-as tokens where `sub` is the dependant and `scope` is a subset of
  `dependant:profile dependant:booking dependant:consent` (KA06). Products must keep ignoring unknown claims.
- OpenAPI: no change. Flags: no change in the catalogue (`account.provider_sso` is a kiorex-account IdP flag, registered by the control plane later).

## 1.1.0

Additive minor (no field removed or renamed).

- **Marketplace OpenAPI** (also in clinics-management `apps/api/openapi`, kept identical): `GET /analytics/slot-capacity`
  (`marketplaceSlotCapacity`, HMAC, counts of open marketplace slots per clinician per clinic-local day, for Kiorex liquidity
  "slots/day"); waitlist: `POST /waitlist` (`marketplaceJoinWaitlist`, idempotent on `externalRef`), `GET|DELETE /waitlist/{externalRef}`
  (`marketplaceGetWaitlist`, `marketplaceLeaveWaitlist`), `POST /waitlist/offers/{offerId}/accept|decline`
  (`marketplaceAcceptWaitlistOffer`, `marketplaceDeclineWaitlistOffer`). Added to the consumer contract.
- **Events**: new `WAITLIST_OFFER` (Kiorly -> Kiorex; a cancelled slot offered to a Kiorex-sourced waitlist entry) and
  `LabOrderPlaced` (Kiorly Clinic -> Kiorly Lab via Kiorex, KCV204, consent token required).
  `PrescriptionIssued` now has a producer (KCV203): status `v2-draft` -> `emitted`; optional `aggregateType/aggregateId` added
  to `data`; Kiorly sends `quantity: 1` per item (no pack count in the clinic Rx).
- `PRESCRIPTION_SHARED` gains an optional `pdf: { url, expiresAt }` (signed expiring link to the Rx PDF, KX-11 "Rx PDF").
- Flags: no change.

## 1.0.0

Initial release (NH-019, KX-09 §07). Contents: Kiorly marketplace OpenAPI + Kiorex consumer contract (copied unchanged from
clinics-management `apps/api/openapi/`), control-plane and webhook OpenAPI, event JSON Schemas, flag catalogue, HMAC helpers,
`validateEvent`, `evaluateFlag`.

### Where Kiorly's code differs from KX-09 (the code wins; schemas follow the code)

1. **Webhook signature scheme.** KX-09 §02 and INTEGRATION.md say `X-Kiorly-Signature` is an HMAC "over the body". Kiorly's
   `OutboxDeliveryService` actually sends `X-Kiorly-Timestamp` (unix seconds), `X-Kiorly-Event`, `X-Kiorly-Event-Id` and
   `X-Kiorly-Signature: sha256=<hex>` where hex = HMAC-SHA256(secret, `${timestamp}.${rawBody}`). `signWebhook`/`verifyWebhook`
   implement this. (The *request* scheme Kiorex -> Kiorly matches KX-09 exactly.) Kiorex's receiver must verify with
   `verifyWebhook`, not a body-only HMAC.
2. **Envelope.** Kiorly's body is `{eventId,type,aggregateType,aggregateId,target,occurredAt,data}`; it includes `target` ("KIOREX")
   which KX-09 omits. `eventId` is the outbox row id (cuid), not a ULID. `data` also repeats `aggregateType`/`aggregateId`.
3. **Reschedule type string.** KX-09 calls it `APPOINTMENT_RESCHEDULED`; Kiorly emits `RESCHEDULED`. Schema accepts both
   (`validateEvent` aliases); producers should keep emitting `RESCHEDULED` until a major version changes it.
4. **Appointment payload.** KX-09's example shows `externalReference, clinicId, clinicianId, startsAt, endsAt, bookingSource,
   isNewPatientAtBooking, version`. Kiorly emits `appointmentId, clinicId, previousStatus, nextStatus, bookingSource` (+ metadata:
   `externalReference`, `cancelledBy`, `cancellationReason`, `depositRefundable`, `source`). `clinicianId`, `startsAt`, `endsAt`,
   `isNewPatientAtBooking`, `version` are NOT emitted today and are declared optional. Only `RESCHEDULED` carries `startsAt`.
5. **Cancellation metadata is not universal.** KX-09 says CANCELLED_* "carries reason and depositRefundable". Kiorly attaches
   `cancelledBy/cancellationReason/depositRefundable` for clinic cancellations (staff status change, system confirm-timeout) and for
   marketplace patient cancellations, but the staff "cancel" path (appointments.service cancel) and some patient paths emit none.
   Fields are optional; Kiorex must fall back to its own policy when `depositRefundable` is absent.
   `CANCELLED_BY_CLINIC` can also be `cancelledBy: "SYSTEM"` (marketplace confirm timeout).
6. **Aggregates.** `SLOTS_CHANGED` uses aggregateType `Clinic`, aggregateId = clinicianId. `COMMISSION_CHARGE_*` use aggregateType
   `Appointment`, aggregateId = appointmentId (inferred by the outbox helper), not the charge id. `PROVIDER_PROFILE_UPDATED` is
   aggregateType `MarketplaceListing`.
7. **Events emitted by Kiorly but absent from KX-09 §04** (schemas added, `x-status: kiorly-extra`): `MARKETPLACE_BOOKING_CONFIRM_TIMEOUT`,
   `VISIT_SUMMARY_SHARED`, `PRESCRIPTION_SHARED`, `RECORD_SHARE_REVOKED`.
8. **v2 events have no producer yet** (`x-status: v2-draft`): `PrescriptionIssued`, `OrderReady`, `DispenseCompleted`,
   `OrderRejected`, `LabResultReleased`, `subject.deleted`, `session.revoked`, `flag.changed`. Their payloads are designed from
   KX-06/07/04/08 requirements (KPRX01/06, KPMKT05, KLCRIT03, KA05/07) and are the part most likely to need a minor bump once built.
9. **Marketplace spec paths.** The OpenAPI server base is `/marketplace/v1` and that is also the deployed URL: Kiorly excludes it from the
   Nest global prefix (`/marketplace/v1/...`, NOT `/api/v1/marketplace/v1`). HMAC signing uses the path as requested (`/marketplace/v1/...`).

### Decisions made where documents were silent (needs human confirmation)
- Control-plane request auth reuses the marketplace canonical string but identifies the product with `X-Kiorex-Product-Key` and does
  not send the secret as a header. INTEGRATION.md says only "same scheme as marketplace HMAC".
- `flag.changed` push is signed with the webhook scheme (item 1). Snapshot `signature` = base64url HMAC-SHA256 over sorted-key JSON of
  the snapshot without `signature` (`signSnapshot`/`verifySnapshot`).
- PSP webhook: a normalised body + `sandbox-fake` signature are defined; real Paymob/Fawry/InstaPay payloads are adapter-owned.
- Plan entitlement (rule 4) is not in the snapshot; `evaluateFlag` accepts `ctx.entitled` supplied by `@RequiresEntitlement`.

## 1.80.0
- ASSISTANT_POLICY budgets: optional costPerTenantDayMinor / costPerFeatureDayMinor / costPerAgentDayMinor (0 = off).
