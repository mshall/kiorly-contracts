# Release dry-run plan (D-F, W48)

Nothing below has been run. No tag exists or is created by the PR that adds this file.

1. After review, merge the release PR. Dispatch `release` from main with `version=2.0.2`, `dry_run=true` (the default). Expected: lint, tests, `repro-check` (two builds equal), artifact `contracts-2.0.2-dry-run` with tarball, `.sha256` and CycloneDX SBOM, a step summary naming the built commit and "would create tag v2.0.2". No tag, release or attestation is created.
2. Review: sha256 equals the `repro-check` output; the SBOM lists ajv 8.20.0 and ajv-formats 3.0.1 only; the tarball file list equals 2.0.1's plus the changed `package.json`.
3. Back-fill dry runs (also `dry_run=true`): `version=2.0.0 source_ref=c2a96638bae339a1db05c0a52ca07f34b824d884 expect_sha256=3bb5d623745c433b2deb7a30378d59bb01599156a21fbb31a379f97dfe712ec6`, and `version=2.0.1 source_ref=43b86104<full sha> expect_sha256=d4e3165456ca9b829e6d545ddda2df560fe0db52585b55151d8d6153027ae0cf`. Each must reproduce the vendored tarball byte for byte or fail. (Measured by W48 off-CI: both do.)
4. Only after the coordinator accepts the evidence: repeat with `dry_run=false`, oldest first (2.0.0, 2.0.1, then 2.0.2). Each creates its tag at the built commit, attests and publishes. A re-run fails because the tag exists; a wrong release is corrected by a new version, never by moving a tag.
5. Consumers are not touched. Moving a consumer from 2.0.0 or 2.0.1 to 2.0.2 is a normal pin PR in that repo (version, sha256 and the `vendored` digest).

Note (W316, after merging 2.1.0): the version this plan names as 2.0.2 is superseded by the line on `main` (2.1.0 and later). The pins and workflow are unchanged; dispatch with the version `package.json` carries at the commit you release, and the back-fill of 2.0.0 and 2.0.1 tags is unaffected.
