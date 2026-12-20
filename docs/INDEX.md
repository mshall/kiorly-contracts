# Docs index (kiorly-contracts)

| Document | What it covers |
|---|---|
| [../README.md](../README.md) | Landing page: what, why, quick start, diagrams |
| [USAGE.md](USAGE.md) | Import examples, pinning and versions, consuming via `file:` tarball, releasing |
| [EVENTS.md](EVENTS.md) | Every event type: producer, aggregate, status, aliases, schema link |
| [FLAGS.md](FLAGS.md) | The 57-flag catalogue (KX-08 section 09) with dependencies and launch locks |
| [I18N.md](I18N.md) | The shared four-language contract (`@kiorly/contracts/i18n`): languages, BCP 47, Accept-Language, resolution order, fallback and review policy, bundles, money formatting, pseudo-localisation, L01 coverage |
| [NOTIFICATION_LAYER.md](NOTIFICATION_LAYER.md) | The shared notification layer (`@kiorly/contracts/notify`): intents, templates, routing and fallback, consent gate, status model, adoption and migration order |
| `openapi/kiorly-communications.v1.openapi.json` | Single communication layer (ADR-101, 1.28.0): the hub ingress every product calls instead of its own SMS/WhatsApp/e-mail/push sender; purpose catalogue and codes in `src/communications.ts` |
| [USAGE.md](USAGE.md) | Toolchain/dependency versions, pinned items and verification |
| [../CHANGELOG.md](../CHANGELOG.md) | Version history and where Kiorly's code differs from KX-09 (the code wins) |
| [../TEST_DATA.md](../TEST_DATA.md) | Synthetic QA fixtures (DEV ONLY) |
| [../openapi/](../openapi) | Six OpenAPI 3 files (marketplace, control plane, webhooks, pharmacy, lab, partner intake) |
| [../events/](../events) | JSON Schema 2020-12 per event + `examples/` |
| [../flags/](../flags) | `catalogue.json`, `safety-never-flags.json` (ADR-025) |
| [../consumer/](../consumer) | Kiorly marketplace consumer-driven contract of the Clinic API |

Back to the [README](../README.md)
- 1.14.0 `openapi/kiorly-reference-catalogue.v1.openapi.json` and `src/reference-catalogue.ts`: the signed reference catalogue feed (ADR-063).
