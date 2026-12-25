// Records metadata reads (contracts 2.20.0, additive; provider handle-reads wave 5). The Marketplace OWNS the patient vault (SharedRecord); the Provider must not read that table.
//   records.metadata.v1  four versioned reads: `describe` (file metadata of one record), `labReports` (the patient's lab-result records that belong to given orders),
//                        `releasedDocuments` (active documents a clinic released in a window), `resolveLabResult` (record id of one lab report)
// VAULT METADATA ONLY: never the encrypted payload, storage key, patient or clinic reference, revocation reason or verification reference. Every read is scoped by the patient account (`sub`, input only);
// a record of another account answers exactly like a missing one. Served over the signed `service-handle-marketplace` port (handle key `recordsMetadata`), fail closed (typed 503).
// Wire shapes: openapi/kiorly-records-metadata.v1.openapi.json. Narrative and consumer steps: docs/RECORDS_METADATA.md.

export const RECORDS_METADATA_CONTRACT = { id: "records.metadata.v1", version: "1.0.0", since: "2.20.0" } as const;

/** The owner-side handle the four read methods are exposed on (signed Marketplace service-handle port). */
export const RECORDS_METADATA_HANDLE = { port: "service-handle-marketplace", key: "recordsMetadata", read: ["describe", "labReports", "releasedDocuments", "resolveLabResult"] } as const;

export const RECORDS_VAULT_KINDS = ["VISIT_SUMMARY", "PRESCRIPTION", "LAB_RESULT", "UPLOAD"] as const;
export type RecordsVaultKind = (typeof RECORDS_VAULT_KINDS)[number];
/** Kinds a clinic can release (a patient UPLOAD is never a clinic release). */
export const RECORDS_RELEASED_KINDS = ["VISIT_SUMMARY", "PRESCRIPTION", "LAB_RESULT"] as const;
export type RecordsReleasedKind = (typeof RECORDS_RELEASED_KINDS)[number];
/** Diagnostic wallet states: VERIFIED (released by a lab), UNVERIFIED (patient upload, never proof), WITHDRAWN (the lab revoked that report version). */
export const RECORDS_VERIFY_STATUSES = ["VERIFIED", "UNVERIFIED", "WITHDRAWN"] as const;
export type RecordsVerifyStatus = (typeof RECORDS_VERIFY_STATUSES)[number];
export const RECORDS_METADATA_LIMITS = { orderRefsMax: 50, labReportsMax: 100, releasedMax: 20 } as const;
/** Owner error code for "no such active record for this account" (missing, another account, revoked or another kind all answer the same). */
export const RECORDS_NOT_FOUND_CODE = "RECORD_NOT_FOUND" as const;

export interface RecordsDescribeInput { sub: string; recordId: string; kind?: RecordsVaultKind }
export interface RecordDescription { recordId: string; kind: RecordsVaultKind; title: string | null; fileName: string | null; mimeType: string | null; sizeBytes: number | null; sha256: string | null }

export interface RecordsLabReportsInput { sub: string; orderRefs: string[] }
export interface RecordsLabReportItem { recordId: string; orderRef: string; sourceRef: string | null; reportVersion: number | null; verifyStatus: RecordsVerifyStatus | null; status: "ACTIVE" | "REVOKED"; signedAt: string | null }
export interface RecordsLabReportsAnswer { items: RecordsLabReportItem[]; asOf: string }

export interface RecordsReleasedDocumentsInput { sub: string; clinicId: string; kinds: RecordsReleasedKind[]; from: string; to: string; limit?: number }
export interface RecordsReleasedDocumentItem { recordId: string; kind: RecordsReleasedKind; title: string | null; signedAt: string | null }
export interface RecordsReleasedDocumentsAnswer { items: RecordsReleasedDocumentItem[]; asOf: string }

export interface RecordsResolveLabResultInput { sub: string; reportId: string }
export interface RecordsLabResultRef { recordId: string | null; asOf: string }
