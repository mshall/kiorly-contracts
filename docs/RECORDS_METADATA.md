# Records metadata reads: `records.metadata.v1` (contracts 2.20.0)

Status: additive minor, provider handle-reads wave 5. Replaces six direct reads the Provider makes of the Marketplace-owned patient vault (`SharedRecord`). Public repo: no data, no ids, no findings.

## What the Marketplace owns and what the Provider gets

| Read method | Wire | Replaces |
|---|---|---|
| `describe` | `GET /records/describe` | single-record reads of file metadata (after an upload, and when attaching a record to a lab order) |
| `labReports` | `GET /records/lab-reports` | the patient's lab-result list, matched to orders |
| `releasedDocuments` | `GET /records/released-documents` | the documents a clinic released to a patient in a window |
| `resolveLabResult` | `GET /records/lab-result` | the lookup of the record id of one lab report |

Methods of the Marketplace's signed service-handle port: port `service-handle-marketplace`, handle key `recordsMetadata` (`RECORDS_METADATA_HANDLE`). Shapes: `openapi/kiorly-records-metadata.v1.openapi.json` (generated types `RecordsMetadataApi`). Fixtures: `fixtures/records-metadata-v1/*.json`. No event, no projection.

## VAULT METADATA ONLY (binding)

Never returned by any read: the encrypted clinical payload, the storage key, the patient account, patient or dependant references, the clinic reference, the revocation reason, the verification reference, prescription state or the source event. Response schemas are closed (`additionalProperties: false`) and a test fails if one of those names appears in a response schema.

- `labReports`: the old read returned the encrypted payload so the Provider could match a report to an order. The owner does the match instead: the caller sends `orderRefs` and each returned item carries the `orderRef` it belongs to. A record that matches no order is omitted.
- `describe`: the owner takes `sub` as input and checks it. A record of another account, a missing record, a revoked record and a record of another `kind` all answer the same 404 `RECORD_NOT_FOUND` (`RECORDS_NOT_FOUND_CODE`): no cross-patient oracle. The old read returned `sub` so the caller could compare; that field is gone.
- `releasedDocuments` and `resolveLabResult` are also scoped by `sub`; `clinicId` and `reportId` are lookup keys and are never returned.
- File metadata (name, size, type, hash, title) is still personal data: only the minimum fields each use needs are returned.

## Semantics

`describe({ sub, recordId, kind? })` returns `recordId`, `kind`, `title`, `fileName`, `mimeType`, `sizeBytes`, `sha256` for an ACTIVE record of `sub` (and of `kind` when given; the lab site asks for `UPLOAD`).

`labReports({ sub, orderRefs })`: `orderRefs` 1 to 50. Items are `LAB_RESULT` records of `sub`, newest first, at most 100: `recordId`, `orderRef`, `sourceRef`, `reportVersion`, `verifyStatus` (`VERIFIED`, `UNVERIFIED`, `WITHDRAWN` or null), `status` (`ACTIVE`, `REVOKED`), `signedAt`. The consumer keeps its own rule for which statuses it shows.

`releasedDocuments({ sub, clinicId, kinds, from, to, limit? })`: `kinds` is 1 to 3 of `VISIT_SUMMARY`, `PRESCRIPTION`, `LAB_RESULT`; ACTIVE records signed in `[from, to]`, newest first, at most `limit` (default and maximum 20): `recordId`, `kind`, `title`, `signedAt`.

`resolveLabResult({ sub, reportId })` returns `{ recordId | null, asOf }`.

Every response carries `asOf`. Owner unreachable is a typed 503 and the consumer degrades (lists empty, document unavailable) or denies; nothing fails open and nothing is cached beyond 60 s.

## Compatibility notes

- Additive minor: new OpenAPI file, new exports, nothing existing changed.
- Evolution inside v1: new optional response fields are additive. A breaking shape becomes `records.metadata.v2` (90 days dual support).
- Deviations from the table reads, all intentional: no payload, no `sub` echo, no `clinicId`, the order match is done by the owner, and a record of another account is a 404 rather than a row.

## Consumer steps (Provider)

1. Pin `@kiorly/contracts` at 2.20.0 or later and `@kiorly/platform` at the release that carries the `recordsMetadata` handle.
2. Convert the six call sites to the four methods; the lab site drops its decrypt-and-match step in favour of `labReports`.
3. Fixture tests: owner denied (503), record of another account (404), no payload field reachable.
4. Human clinical and privacy review (G-07, G-08) precedes the change; the owner side should audit vault-metadata reads (clinical review decides the detail).
