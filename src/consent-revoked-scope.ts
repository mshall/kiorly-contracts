// Consent revoked-scope read (contracts 2.20.0, additive; provider handle-reads wave 5). The Marketplace OWNS the patient record-sharing consent (RecordShareConsent); the Provider must not read that table.
//   consent.revoked-scope.v1  one versioned read `isRevoked`: has any of these linked patient accounts explicitly withdrawn this sharing scope? Answer: ONE boolean (no rows, no counts).
// Served by the Marketplace over the signed `service-handle-marketplace` port (handle key `consentScope`). FAIL CLOSED: an owner that cannot answer means the scope is treated as revoked and the sharing is BLOCKED.
// Wire shape: openapi/kiorly-consent-scope.v1.openapi.json. Narrative and consumer steps: docs/CONSENT_REVOKED_SCOPE.md.

export const CONSENT_REVOKED_SCOPE_CONTRACT = { id: "consent.revoked-scope.v1", version: "1.0.0", since: "2.20.0" } as const;

/** The owner-side handle the read is exposed on (signed Marketplace service-handle port). */
export const CONSENT_SCOPE_HANDLE = { port: "service-handle-marketplace", key: "consentScope", read: ["isRevoked"] } as const;

export const CONSENT_SCOPES = ["VISIT_SUMMARY", "PRESCRIPTIONS", "LAB_RESULTS", "SHARE_WITH_OTHER_CLINICS"] as const;
export type ConsentScope = (typeof CONSENT_SCOPES)[number];
export const CONSENT_SCOPE_LIMITS = { subsMax: 10 } as const;

export interface ConsentRevokedScopeInput { subs: string[]; scope: ConsentScope }
export interface ConsentRevokedScopeAnswer { revoked: boolean; asOf: string }

/** True unless `answer` is a well-formed owner answer with `revoked === false`. Revoked, missing, malformed, error-shaped or any other value blocks (fail closed). */
export const isSharingBlockedByConsent = (answer: unknown): boolean =>
  !(typeof answer === "object" && answer !== null && (answer as { revoked?: unknown }).revoked === false);

/**
 * The consumer step written once: asks the owner and returns whether the sharing must be BLOCKED.
 * No accounts to check => nothing to revoke, the owner is not called and the answer is false. More than `subsMax` accounts => blocked (never truncated, a silently dropped account could hide a revocation).
 * The owner throwing, rejecting or answering malformed => blocked.
 */
export async function readConsentRevokedFailClosed(read: (input: ConsentRevokedScopeInput) => Promise<unknown>, input: ConsentRevokedScopeInput): Promise<boolean> {
  if (input.subs.length === 0) return false;
  if (input.subs.length > CONSENT_SCOPE_LIMITS.subsMax) return true;
  try { return isSharingBlockedByConsent(await read(input)); } catch { return true; }
}
