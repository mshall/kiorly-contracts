# Consent revoked-scope read: `consent.revoked-scope.v1` (contracts 2.20.0)

Status: additive minor, provider handle-reads wave 5. Replaces one direct read the Provider makes of the Marketplace-owned record-sharing consent. Public repo: no data, no ids, no findings.

## What the Marketplace owns and what the Provider gets

| Read method | Wire | Replaces |
|---|---|---|
| `isRevoked` | `GET /consent/revoked-scope` | a count of consent rows with `granted = false` for a scope, over the patient's linked accounts, used to decide whether a lab-result relay may be shared |

Method of the Marketplace's signed service-handle port: port `service-handle-marketplace`, handle key `consentScope` (`CONSENT_SCOPE_HANDLE`). Shape: `openapi/kiorly-consent-scope.v1.openapi.json` (generated types `ConsentScopeApi`). Fixtures: `fixtures/consent-revoked-scope-v1/*.json`. No event, no projection: one cheap request-time read.

## Semantics (binding for producer and consumer)

`isRevoked({ subs, scope })`
- `subs` is 1 to 10 linked patient accounts (`CONSENT_SCOPE_LIMITS.subsMax`); more is a 400. `scope` is one of `VISIT_SUMMARY`, `PRESCRIPTIONS`, `LAB_RESULTS`, `SHARE_WITH_OTHER_CLINICS` (`CONSENT_SCOPES`).
- `revoked` is true when at least one account has an explicit consent row for the scope with `granted = false`. An account that never decided is not revoked.
- The answer is one boolean plus `asOf`. No rows, no counts, no per-account breakdown (a count would tell which account revoked).

## Fail closed (the reason this contract has a helper)

This read guards a sharing action, so silence must never mean "allowed".
- Owner unreachable is a typed 503; the consumer MUST block the sharing, as if the scope were revoked.
- `isSharingBlockedByConsent(answer)` is false only for a well-formed answer with `revoked === false`; revoked, missing, malformed or error-shaped answers block.
- `readConsentRevokedFailClosed(read, { subs, scope })` does the whole consumer step: no accounts means nothing to revoke (the owner is not called, not blocked); more than 10 accounts is blocked, never truncated (a dropped account could hide a revocation); a throwing or rejecting owner is blocked.
- No caching of an "allowed" answer longer than 60 s.

## Compatibility notes

- Additive minor: new OpenAPI file, new exports, nothing existing changed.
- Evolution inside v1: new optional response fields are additive; consumers ignore unknown fields. A breaking shape becomes `consent.revoked-scope.v2` (90 days dual support).
- Deviation from the table read it replaces, intentional: the old code asked the owner's table for a row count; the contract returns the boolean only.

## Consumer steps (Provider)

1. Pin `@kiorly/contracts` at 2.20.0 or later and `@kiorly/platform` at the release that carries the `consentScope` handle (see the mailbox pins message).
2. Replace the direct count with `readConsentRevokedFailClosed(consentScope.isRevoked, { subs: linkedSubs, scope: "LAB_RESULTS" })` and block the relay when it returns true.
3. Fixture test with the owner denied (503): the relay is blocked.
4. Human clinical and privacy review (G-07, G-08) precedes the change; this contract does not replace it.
