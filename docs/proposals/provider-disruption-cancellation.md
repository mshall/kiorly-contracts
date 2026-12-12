# Proposal: patient cancellation after a provider disruption (draft, additive, not published)

Status: PROPOSED, no code, no version bump. Raised by Depth Master slice C (12 Dec 2026).

## Problem
When a doctor or clinic stops being bookable, the marketplace now tells each patient with a future booking (event `DISRUPTION`, notice `PROVIDER_UNAVAILABLE`) that they may reschedule or cancel with the deposit refunded. A patient cancel goes to the Clinic (`POST /bookings/:ref/cancel`), which applies its own cancellation window and may answer 422 `CANCELLATION_WINDOW_CLOSED`. The patient is then stuck in a situation the provider caused.

## Proposed additive contract
1. `POST /bookings/:externalReference/cancel` request gains an optional `cause`: `"PATIENT" | "PROVIDER_DISRUPTION"` (default `"PATIENT"`, so every existing caller is unchanged).
2. With `cause = PROVIDER_DISRUPTION` the Clinic must (a) ignore its patient cancellation window, (b) record `cancelledBy = "PATIENT"` and `cancellationReason = "PROVIDER_DISRUPTION"`, (c) answer `depositRefundable: true`.
3. The Clinic validates the claim itself: it accepts the cause only if the clinician or clinic of that appointment is currently not bookable (listing paused, suspended, deactivated, or clinician unavailable on that date). Otherwise 422 `DISRUPTION_NOT_CONFIRMED` and the normal window applies. The marketplace never decides refund eligibility alone.
4. Event `CANCELLED_BY_PATIENT` gains optional `cause` echoing the above.

## Compatibility
- Old marketplace, new Clinic: field absent, behaviour identical.
- New marketplace, old Clinic: unknown field ignored by the current validation (verify: whitelist must not reject unknown keys; if it does, the marketplace sends `cause` only when the Clinic advertises `capabilities.cancelCause`). Patient sees today's behaviour.
- Contracts minor bump (additive): request schema, event schema, fixtures for both causes, flag-free.
- Marketplace already refunds a provider-caused cancel when a DISRUPTION record exists, so no money rule moves.

## Open questions for a human
- Who may confirm a disruption when the Clinic's own data is stale (ops override)?
- Whether the window waiver also applies to reschedule fees.
