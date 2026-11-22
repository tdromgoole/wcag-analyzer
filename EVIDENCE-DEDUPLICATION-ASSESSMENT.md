# Historical Evidence Duplication Assessment

**Date:** November 21, 2026
**Status:** User approved self-contained bundles. Implemented as an additional versioned archive/export representation; legacy archives and normal scan exports remain supported.

## Measured case

Run `node scripts/assess-evidence-duplication.js` to generate one local synthetic page, scan it through the production engine/export pipeline, and compare ten different manual-review states. The script does not read application pages, selected folders or existing audit files. Results are written under ignored `test-results/`.

| Measure | Compact JSON bytes |
|---|---:|
| Synthetic page elements | 712 |
| One technical payload | 1,637,976 |
| Ten self-contained report snapshots | 16,874,200 |
| One shared technical payload plus ten review/coverage projections | 2,133,216 |

Canonical reconstruction reproduced every field of all ten report states. This demonstrates potential reduction for repeated reviews of unchanged technical evidence, not a production archive format or general storage guarantee.

The comparison retains derived criterion coverage in each review projection so historical calculated statuses remain available rather than being silently replaced by today's recalculation. Changed technical findings require another payload even when a continuation reuses a scan ID.

## Format decision

Two representations can reuse technical payloads:

| Representation | Benefit | Requirement |
|---|---|---|
| Self-contained compact bundle | A bundle carries the payloads and review history needed to interpret it; convenient for moving and exporting | Deduplicate within each bundle; preserve original snapshot identities and support reconstruction/import |
| Shared payload files plus referencing event files | Payloads can be reused across multiple archive operations | Every referenced payload must be retained, copied and validated; exports/imports must resolve the references |

Approved direction: self-contained compact bundles. See COMPACT-EVIDENCE-CONTRACT.md. Existing current-page JSON and existing immutable archives must remain supported. A new representation needs explicit versioning, reconstruction and integrity checks before replacing any storage behavior.

## Boundaries

- Byte totals exclude archive envelopes, filesystem overhead, compression and transfer costs.
- Only one synthetic scan and ten review states were measured.
- No production archive was rewritten, compacted or deleted.
- Existing preservation capacities and automatic-cleanup behavior are unchanged.
- Compact representation does not define a retention period or authorize deletion of required evidence.
- Cross-bundle deduplication, legacy normalization and independently edited evidence need separate validation if implemented.

## Implemented format measurement

The assessment script now also builds and expands the production compact bundle. The same ten review states produced one technical payload and a 2,146,358-byte bundle, compared with 16,874,200 bytes of full report JSON. Exact report reconstruction passed. The implemented figure includes bundle envelopes and event tables; the earlier 2,133,216-byte projection estimate did not. The harness now counts 715 DOM elements because it loads three additional archive-support scripts; the synthetic application content is unchanged. These are synthetic byte measurements, not a promise for other datasets.
