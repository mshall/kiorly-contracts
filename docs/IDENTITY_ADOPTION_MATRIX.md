# Identity adoption matrix (Universal Identity Framework §79), 11 Dec 2026

Contract: `@kiorly/contracts` 1.84.0, `LocalIdentityRecord` v1 (`identity/identity-mapping.v1.schema.json`). Every adapter is read-only: no migration, link, write, schema change or product behaviour change. Product ids stay authoritative. A dry run prints mapping keys and counts only.

## Domains

| Canonical domain | Responsible engine / owner | Source repository | Data owner | Registry API / events | Status |
|---|---|---|---|---|---|
| Practitioner (UPRID) | Provider Registry (identity-core) | kiorly-platform `provider-registry` | Registry for the canonical record; each organization for its own staff row | `POST /api/v1/identity-resolver/matches` (on platform `main`); no events consumed | Mapping BUILT, FIXTURE_TESTED; linking not built |
| Organization (UOID) | Organization Registry (identity-core) | kiorly-platform `organization-registry` (not published yet) | Registry / each tenant | none yet | Same |
| Facility, branch (UFID, UBID) | Provider Registry / Organization Registry | kiorly-platform | Registry / each tenant | none yet | Same |
| Workforce (UWID), patient (KUPID) | identity-access / E10 EMPI | | | | Not touched by this workstream |

## Products: local record to canonical record

| Product (repo, product code) | Organization | Facility / branch | Practitioner | Registrations used | Account link | Adapter and dry run |
|---|---|---|---|---|---|---|
| Clinic and Nurse edition (clinics-management, `CLINIC`) | `Tenant` | `Clinic` (child = BRANCH) | `User` (physician, nurse, or with a profession) + `ClinicianVerification` | tax number, `licenseNumber`, `syndicateNumber` (assumed authority) | `KiorlyIdentityLink` | `apps/api/src/identity-adoption`, `apps/api/scripts/identity-dry-run.ts` |
| Pharmacy (kiorly-pharmacy, `PHARMACY`) | `Tenant` (no registration held) | `Branch` | `StaffUser` pharmacists and licence holders + `StaffCredential` | credential issuer and number, else `licenceNo` / `pharmacistLicenceNo` (assumed) | `StaffUser.subject` | `apps/api/src/identity-adoption` |
| Laboratory (kiorly-lab, `LAB`) | `Tenant` (none held) | `Lab` = FACILITY, `FacilityVerification` preferred | `StaffUser` signatories, directors, licence holders + `StaffCredential` | recorded authority, else assumed | `StaffUser.subject` | `apps/api/src/identity-adoption` |
| Radiology (kiorly-radiology, `RADIOLOGY`) | `organizations` (none held) | `branches` | `staff_links` radiologists, technicians + `staff_credentials` | credential issuer; branch `licence_no` | `staff_links.passport_sub` | `apps/api/src/identity-adoption.ts` |
| Dental (kiorly-dental, `DENTAL`) | `organizations` (none held) | no branch registry (chairs carry a free branch id) | `staff_links` dentists, hygienists + `vertical_records` credentials | credential issuer | `staff_links.passport_sub` | `apps/dental-api/src/identity-adoption.ts` |
| Staff app (kiorly) | holds no organization, branch or practitioner records; it passes product ids and Passport tokens to each product API | | | | | none needed |

Not mapped on purpose: external referring doctors (Radiology `referrer_accounts`, Clinic `ExternalLabOrder.doctorLicenceNo`, Lab referrers) are unverified claims, not registrations; Pharmacy and Lab non-professional staff belong to the workforce index.

## Common to all adapters

| Item | Value |
|---|---|
| Permissions | Operator-run script with the product's own database access; no HTTP route is exposed |
| Standalone fallback | No resolver, a failing or a slow one leaves records `UNMAPPED`; nothing blocks |
| Matching | Exact (market, authority, number); Passport subject only for practitioners when the issuer is the platform's; one hit is a CANDIDATE, several a CONFLICT |
| Passport issuer | `KIORLY_OIDC_ISSUER` env for Pharmacy, Lab, Radiology, Dental; without it accounts are omitted |
| Deployment dependency | A deployed marketplace registry and a product key per product (control-plane HMAC; `record.product` must match the key) |

## Open
- No resolver has run against a live registry; with the three variables unset every record dry-runs as `REGISTRY_UNCONFIGURED` or `NO_MATCH_KEY`.
- Authority codes (`EG_<PROFESSION>_SYNDICATE`, `EG_FACILITY_LICENCE`, `EG_TAX_REGISTRATION`) are assumed, UNVERIFIED. identity-core accepts them; registry stewards must record registrations under the same codes.
- Records with no market default to the product's stored market or `EG` (Clinic tenant without a market).
- Dry runs have run on synthetic data only; none on real tenants.

## Resolver client (11 Dec 2026)

Each product's identity dry run now calls `POST /api/v1/identity-resolver/matches` when `KIORLY_IDENTITY_URL`, `KIORLY_IDENTITY_PRODUCT_KEY` and `KIORLY_IDENTITY_PRODUCT_SECRET` are all set, and stays standalone when any is unset. Names are not sent. BUILT, FIXTURE_TESTED against a fake registry; not run against a live one.

- Nurse: its records live in Clinic, so it is covered by the Clinic client (product `CLINIC`).
- Staff app: holds no organization, branch or practitioner records, and a mobile app must not hold a product secret, so it has no client.

## Workspace stale check and authorize (11 Dec 2026)

Clinic (with Nurse), Dental, Pharmacy, Lab and Radiology carry the client. Standalone unless configured.

- Stale check: needs `KIORLY_WORKSPACE_CHECK_URL` and `KIORLY_WORKSPACE_CHECK_KEY`; refuses only on Passport's 409.
- Authorize: observe-only with `KIORLY_AUTHZ_OBSERVE=true`; logs would-be denials, never blocks.
- BUILT, FIXTURE_TESTED. Web capture of `kx_workspace_context` checked in a browser against a local probe server. Not run against a live Passport or registry.
- Open, outside the products: Kiorly Home does not pass the context yet; no workspace check key is issued; enforcement needs ACTIVE organization mappings in the registry.
