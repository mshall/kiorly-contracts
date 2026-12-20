# Usage, testing and upgrade notes

How to consume the contracts, test them and upgrade.

> Consolidated 1 Dec 2026 from 3 documents; the earlier files stay in git history. Status labels are unchanged.

## Contents

1. Using and developing @kiorly/contracts
2. Kiorly contracts test guide (DEV ONLY)
3. Upgrade notes (kiorly-contracts)

---

## Using and developing @kiorly/contracts

_Former file: `docs/USAGE.md`_

Full usage, pinning and release notes (moved out of the README so the landing page stays short).

### Use in code

```ts
import {
  signKiorlyRequest, verifyKiorlyRequest, signWebhook, verifyWebhook,
  validateEvent, evaluateFlag, featureDisabledBody, FLAGS,
} from "@kiorly/contracts";

// Kiorly -> Kiorly (path = the path the server receives, query ignored). The marketplace API is NOT under /api/v1: it answers at /marketplace/v1/...
// (signing "/marketplace/v1/providers" gets 200 from the Kiorly API; "/api/v1/marketplace/v1/providers" is a 404)
const { headers } = signKiorlyRequest({ clientKey, clientSecret, method: "POST", path: "/marketplace/v1/holds", body: json });

// Kiorly -> Kiorly receiver: verify the RAW body, then de-duplicate on eventId
const ok = verifyWebhook({ secret, body: rawBody, timestamp: req.headers["x-kiorly-timestamp"], signature: req.headers["x-kiorly-signature"] });
const parsed = validateEvent(envelope.type, envelope); // unknown type => { valid:false } -> log + 2xx

// Flags: local, pure, no network. snapshot may be null (fail-static code defaults)
const d = evaluateFlag(snapshot, FLAGS.KIORLY_MARKETPLACE, { market: "EG", orgId });
if (!d.enabled) throw new ForbiddenException(featureDisabledBody(d)); // 403 FEATURE_DISABLED {key,scope}
```

Types from the OpenAPI files: `import type { KiorlyMarketplaceApi, ControlPlaneApi, WebhooksApi } from "@kiorly/contracts"`
(`KiorlyMarketplaceApi.paths`, `.components`, `.operations`). Raw files are importable as `@kiorly/contracts/openapi/<file>`,
`/events/<file>`, `/flags/<file>`, `/consumer/<file>`.

### Pinning and versions (producers and consumers)

- **Pin an exact version** (no `^`/`~`) in every repo: `"@kiorly/contracts": "1.0.0"`. Upgrades are an explicit PR that runs the
  repo's contract tests. Both producer and consumer CI fail on drift (KX-09 §01/§07).
- **Semver per contract.** Additive (new optional field, new event, new endpoint) = **minor**. Removing/renaming a field, event type,
  path or enum value, or tightening a schema = **major**. Docs-only/bugfix = patch.
- **90-day rule.** A major change keeps the old contract working in parallel for 90 days (producer emits both / accepts both),
  announced in the Kiorly Docs hub and the ops console banner. Consumers must tolerate unknown fields and unknown event types
  (log + 2xx); schemas never set `additionalProperties: false` on `data`.
- **Breaking a published contract needs a human decision** (CLAUDE.md "Stop and ask").
- Producers (Kiorly marketplace, Kiorly Pay, Account, control plane) validate outgoing payloads against `events/*.schema.json` in non-production;
  consumers validate on receipt.

#### Consuming from GitHub Packages (not available yet)

> Nothing is published: the local `gh` token has no `write:packages` scope. Until the founder approves publishing from the `publish` workflow, consumer CI installs a **vendored tarball** (see `kiorly-platform/Docs/CONTRACTS_DISTRIBUTION.md`, `scripts/vendor-contracts.sh`).

```
# .npmrc in the consuming repo (token: a PAT/GITHUB_TOKEN with read:packages — never commit it)
@kiorly:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

#### Consuming locally before anything is published (`file:`)

```
cd kiorly-contracts && npm run pack:local
# -> kiorly-contracts/dist-pack/kiorly-contracts-<version>.tgz
```

In another repo (adjust the relative path), either of:

```jsonc
"@kiorly/contracts": "file:../kiorly-contracts/dist-pack/kiorly-contracts-1.0.0.tgz"
// monorepo apps (e.g. kiorly-platform/apps/api): "file:../../../kiorly-contracts/dist-pack/kiorly-contracts-1.0.0.tgz"
```

then `npm install`. Re-run `pack:local` and `npm install` after contract changes. The tarball is gitignored; the version string stays
`1.0.0` until a release is cut, so reinstall with `npm install --force` if npm reports the lock as up to date.

### Develop

```
npm install
npm run generate   # events/ + flags TS + OpenAPI types (sources: scripts/event-defs.mjs, flags/catalogue.json, openapi/*.json)
npm run lint       # tsc --noEmit
npm test           # vitest: schemas, examples, HMAC vectors, flag rules, ADR-025, consumer-contract drift
npm run build      # generate + tsup (ESM + CJS + d.ts)
```

Edit event schemas **only** in `scripts/event-defs.mjs`, then `npm run generate`; CI fails if generated files are stale.
`openapi/kiorly-marketplace.v1.openapi.json` and the consumer contract are copies of Kiorly's files: change them in
clinics-management first, then re-copy and bump the version.

HMAC vectors (`test/hmac-vectors.json`) were produced by executing Kiorly's own `marketplace-hmac.ts` functions; when the sibling
repo is present the test also compares live.

### Releasing (not automated yet)

1. Update `CHANGELOG.md`, bump `package.json` version per the semver rule, tag `vX.Y.Z`.
2. Run the `publish` workflow (`workflow_dispatch`) with the tag. Publishing to GitHub Packages is immutable; the founder approves it.




### What lives where

| Path | What |
|---|---|
| `openapi/kiorly-marketplace.v1.openapi.json` | Kiorly Clinic marketplace API (copied from clinics-management; Kiorly stays the producer) |
| `consumer/kiorly-consumer-contract.json` | The Kiorly marketplace's consumer-driven expectations of the Clinic API |
| `openapi/kiorly-control-plane.v1.openapi.json` | Flag snapshot (`GET /control/v1/flags/snapshot`, HMAC, ETag/304), `flag.changed` push, universal `403 FEATURE_DISABLED {key,scope}` |
| `openapi/kiorly-webhooks.v1.openapi.json` | Kiorly marketplace -> Clinic receiver `POST /api/v1/webhooks/kiorly`, PSP webhook shape, OIDC back-channel logout |
| `openapi/kiorly-pharmacy.v1.openapi.json`, `openapi/kiorly-lab.v1.openapi.json` | Kiorly marketplace -> Pharmacy / Lab machine APIs (draft, reconciled against the running services in 1.4.0) |
| `events/*.schema.json` (+ `examples/`) | JSON Schema 2020-12: envelope + one schema per event |
| `fixtures/events-v2.3/*.json`, `fixtures/marketplace-v1.2-home-visit.json` | Example JSON for the Rev 2.3 events and marketplace additions (validated in tests; not shipped in the package) |
| `flags/catalogue.json`, `flags/safety-never-flags.json` | KX-08 §09 flag catalogue; ADR-025 never-a-flag list |
| `src/` | Types (openapi-typescript + generated event types), `validateEvent`, HMAC helpers, `evaluateFlag`, typed `FLAGS` |


Back to the [README](../README.md) · [Docs index](INDEX.md)

---

## Kiorly contracts test guide (DEV ONLY)

_Former file: `docs/USAGE.md`_

> **DEV ONLY / synthetic.** All names, phones, e-mails, passwords, OTPs and TOTP seeds below are fake values for the local stack; they are refused when `NODE_ENV=production` and the sign-in quick-pick ("Test users (dev only)") is not in production builds. Providers are mocked (dev inbox / logs, PSP `sandbox-fake`, video `mock`). No tax-authority integration.
> This guide is the repo's slice of the workspace guide `USAGE.md` (parent folder `kiorly-v2/`, not part of this repository). Facts verified against the seeds and dev databases on 23 Nov 2026.

This repo seeds nothing and has no sign-in screen, so there is no quick-pick panel here. It holds the shared synthetic cast the other products seed from.

### Run the checks

```bash
cd kiorly-contracts
npm install
npm test                  # vitest: schema validation, OpenAPI drift, fixtures, HMAC, flag evaluator (needs no stack); 116 tests on 21 Nov 2026
npm run build             # generate events/flags/types + tsup
npm run pack:local        # tarball into dist-pack/ for the file: dependency used by the other repos
```

### Test users and data it carries

* `fixtures/demo-personas.json`: the 35 Passport personas (phones `+201000000001/2/99`, patients `+201000001001..1013`, org members `+201000002001..2005`, Nurse cast `+2010000030xx`, ops `+201000009001..3`); the same phones and subs as `kiorly-account/config/seed-users.json`. Passport OTP for all: `000000`.
* `fixtures/demo-marketplace-bookings.json`: the 28 marketplace bookings `mk01..mk28` (which patient, doctor, state, deposit state) behind the booking flows in the workspace guide.
* `fixtures/demo-nurse-lab.json`: the KNLAB01 nurse-sample orders `demo_lo_nl1..4` (released, awaiting validation, in transit, refused).
* Dev HMAC registrations for the local stack are in `DEMO_DATA.md`.

### How to test it against the live stack

1. Bring the stack up and seed it (above).
2. Signed marketplace call: `GET http://localhost:3010/marketplace/v1/providers` signed with the dev key from `DEMO_DATA.md` returns 200 (the path is `/marketplace/v1/...`; the `/api/v1/marketplace/...` form is 404).
3. Paste an example from `events/examples/` into a consumer contract test, or `curl` it, to see what a producer emits and a consumer must accept.
4. After changing a schema run `npm test` here, then each consumer's contract tests (Clinic, marketplace).

For the product flows (booking, deposits, reschedule, cancel, lab, pharmacy, telemedicine, records, family, reviews, ops flags, onboarding import, staff app, Passport sign-in/out, Arabic/RTL) with every user and credential, see the workspace `USAGE.md` and the guides in the product repos.

---

## Upgrade notes (kiorly-contracts)

_Former file: `docs/USAGE.md`_

Toolchain and dependency refresh of 20 Nov 2026. Runtime: **Node 26.13.1 (Lithium, Active LTS)**.

### Versions

| Tool | Before | After |
|---|---|---|
| Node.js (`.nvmrc`, CI, `engines`) | 22 (`>=22`) | 26.13.1 (`>=26.13.0`) |
| npm (bundled with Node 26.13.1) | 11.12 | 11.20 |
| TypeScript | 5.9.3 | 5.9.3 (**pinned**, see below) |
| @types/node | 22.20.5 | 26.6.6 |
| Vitest | 2.1.9 | 5.1.1 (+ explicit `vite` 8.3.8, required peer) |
| tsup (esbuild) | 8.5.1 | 9.0.0, `target: node26` |
| openapi-typescript | 7.13.0 | 7.13.0 (latest) |
| ajv / ajv-formats | 8.x / 3.x | 8.x / 3.x (latest within major) |
| actions/checkout, actions/setup-node | v4 | v7 (`node-version-file: .nvmrc`) |

### Pinned / blocked

- **TypeScript stays on 5.9.x (`~5.9.3`).** TypeScript 7 (native compiler) has no JS compiler API: `openapi-typescript` (used by `npm run generate`) crashes at import (`ts.factory` undefined) and declares `peerDependencies: typescript ^5.x`, and `tsup` builds `.d.ts` through the compiler API. TypeScript 6.0 satisfies neither the peer range nor tsup's dts step cleanly (`baseUrl` deprecation error inside tsup). Unblocks when `openapi-typescript` ships a release supporting TS 6/7 and `tsup` builds declarations without the JS API; then bump `typescript` and rerun the verify steps.

### Breaking changes handled

- Vitest 5 requires `vite` as an explicit peer: added as devDependency (`^8.3.8`). No config or test changes were needed.
- Node 26: `tsup` target moved to `node26`; CI uses `.nvmrc` as the single source of the Node version.

### Verify

```bash
nvm use            # reads .nvmrc (26.13.1)
rm -rf node_modules && npm ci
npm run lint && npm test && npm run build
npm run pack:local # vendored tarball recipe: dist-pack/kiorly-contracts-<version>.tgz
npm audit          # 0 vulnerabilities at upgrade time
```

Results at upgrade time: typecheck clean, 116/116 tests, build (ESM, CJS, d.ts) and tarball OK, generated files unchanged, `npm audit` clean.
