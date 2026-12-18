# Agents

<!-- kiorex-handoff:begin -->
## Kiorly marketplace and Kiorly products: read the workspace handoff first
- Start with `_docs/LLM_HANDOFF.md` in the workspace repo `mshall/kiorly-workspace` (canonical handoff), then its `AGENT_ONBOARDING_PROMPT.md`, and the engine, event and flow registries in `platform/traceability/`.
- This repo: Contracts: events, schemas, flags, OpenAPI. Additive only; preserve wire names and aliases. `npm test` (vitest), `npm run build`. Do not publish without the founder.
- Rules: no deploy, no real credentials or PHI, providers stay mock, never touch Dr Ahmed's live data, additive migrations, evidence labels only (BUILT, FIXTURE_TESTED, DEPLOYED, UNVERIFIED...), fetch and rebase before pushing, never force-push.
<!-- kiorex-handoff:end -->
