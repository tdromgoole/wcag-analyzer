# Phase 0 — Synthetic Performance Baseline

## December 5, 2026 verification

Recorded samples: [2026-12-05-scan.json](benchmark-results/2026-12-05-scan.json). Ran `node scripts/benchmark-scan.js` serially after the browser tests, using Chrome 158.0.8127.108, axe-core 4.14.0 and 71 selected rules at 1280 × 800.

| Fixture | Elements | Scan/export/local preservation, two samples | Node disk write, two samples |
| --- | ---: | --- | --- |
| Small | 95 | 73–131 ms | 1.7–1.8 ms |
| Medium | 615 | 304–341 ms | 5.6–9.8 ms |
| Large | 2,415 | 1,161–1,580 ms | 18–21 ms |

These are synthetic observations with two samples per size. They exclude active keyboard/tooltip/zoom stages and selected-folder durability, and do not establish application performance or a production percentile. The earlier measurements below remain historical baselines.

**Date:** November 19, 2026  
**Command:** `node scripts/benchmark-scan.js`  
**Environment:** Headless Chrome 157.0.8103.80; axe-core 4.14.0; 70 selected rules; viewport 1280 × 800; two sequential measurements per size.

All content is synthetic and served on loopback. No secured application, scan archive, or application credentials are used.

## Measured ranges

| Stage | Small: 95 elements | Medium: 615 elements | Large: 2,415 elements |
|---|---:|---:|---:|
| Engine and available second-pass processing | 19.8–52.2 ms | 70.0–78.2 ms | 235.8–243.5 ms |
| Informational inventory | 4.1–4.3 ms | 8.6–9.3 ms | 66.9–67.1 ms |
| Export construction, including supplementary snapshot | 3.8–6.1 ms | 47.4–49.7 ms | 533.9–538.5 ms |
| Formatted JSON serialization | 1.4–1.7 ms | 9.0–9.4 ms | 33.5 ms |
| Local preservation: normalization, hash and IndexedDB | 10.3–13.0 ms | 51.0–62.8 ms | 191.3–205.6 ms |
| Browser-side measured pipeline total | 39.7–77.4 ms | 187.1–209.0 ms | 1,069.4–1,080.9 ms |
| Separate Node filesystem write | 1.6–1.7 ms | 5.2–7.3 ms | 15.1–16.8 ms |
| Formatted report size | 470,639 bytes | 2,734,365 bytes | 10,575,167 bytes |

The large case spends roughly half its measured time constructing export evidence. Source inspection identifies repeated DOM selection, positional ancestry construction, sibling enumeration and computed-style/geometry reads as candidates for profiling. Measurements do not yet isolate each of those operations, so no individual operation is claimed as the proven bottleneck.

## Practical interpretation

Keep JSON and existing IndexedDB storage. These measurements do not justify introducing another storage engine or deleting passing-check evidence. Capture this baseline before changing export traversal or adding caches. Any optimization must preserve structural targets, evaluation scope, diagnostics and review/history semantics.

This does not replace the earlier report's recorded 16,438 ms scan or the unverified approximately 2–10 second application baseline. Simple synthetic pages exercise neither production complexity nor all interaction/media conditions.

## Limitations and remaining measurements

- Two measurements per size are a preliminary baseline, not production percentiles or a statistically controlled benchmark.
- Screenshot-backed/image/gradient contrast capture, viewport sweeps and real keyboard traversal are excluded. Their latency and correctness remain separate measurements.
- Supplementary snapshot collection is included in export time, rather than isolated.
- Node file-writing latency is not browser File System Access API latency or a durability guarantee.
- These timings include local preservation but not real browser permission prompts, selected-folder archival, or application login/navigation.
- The scratch files are synthetic, written under a newly created `test-results` subdirectory, then removed individually. The utility never deletes audit evidence.

Run again after relevant changes; compare equivalent environments and report all scope differences. Do not apply a hard timing pass/fail threshold based on this small baseline alone.

## Phase 1 — Export-local caching

On November 19, 2026, repeated the same benchmark immediately before and after adding caches scoped to one synchronous export. Sibling indexes, structural paths and sanitized per-element evidence are reused within that call. Each later export starts with empty caches, so rescans and subsequent exports observe changed geometry, relationships, attributes and DOM ancestry.

| Stage | Small before / after | Medium before / after | Large before / after |
|---|---:|---:|---:|
| Export construction | 4.4–6.6 / 2.0–5.4 ms | 51.3–52.7 / 13.6–16.5 ms | 574.8–588.4 / 113.3–123.1 ms |
| Browser-side pipeline | 40.4–79.9 / 40.3–80.0 ms | 201.8–222.6 / 171.3–172.8 ms | 1,191.6–1,196.7 / 738.7–741.3 ms |

Formatted report sizes were identical in each equivalent profile: 470,639 / 2,734,365 / 10,575,167 bytes. A separate controlled comparison of the original and optimized functions found identical serialized evidence, excluding newly generated scan IDs, both before and after style, relationship, sibling and shadow-root mutations. The committed freshness regression checks that later exports update their evidence while leaving the earlier report unchanged.

These are two observations per size, with the same synthetic scope and limitations as above. They demonstrate an improvement on these fixtures, not a guaranteed production speedup. No passing-check evidence, scan rules, diagnostic payloads or pixel samples were removed. Screenshot-backed scanning and long-running interaction work remain separate.

## Phase 1 — Repeated pixel-color allocations

The rendered-background loop already cached contrast ratios by color. It now keys that cache by the exact 24-bit RGB integer and creates a hex string only on the first occurrence of a color. Every original pixel, threshold comparison, edge/interior classification and histogram count remains included; this does not introduce sparse sampling, rounding or color quantization.

Run `node scripts/benchmark-contrast.js` for the current synthetic image-backed text profile. An optional path to an earlier `contrast.js` copy compares both implementations in the same browser and rejects differing complete contrast diagnostics. The November 19 comparison retained exactly 156,981 sampled pixels and 3,479 below-threshold pixels in every run, with identical diagnostics and outcome buckets.

| Implementation | End-to-end engine/capture/pixel time, two observations |
|---|---:|
| Original string-key loop | 192.5–248.0 ms |
| Numeric color-key loop | 177.1–182.0 ms |

This uses real headless screenshots through the production crop/measurement path with mocked extension tab messaging. These small measurements do not isolate loop time or establish production percentiles; screenshot overhead and first-run effects remain included. A new regression retains a single failing interior pixel among repeated dark pixels, including exact histogram counts and zero edge-band misclassification.

## Phase 1 — Inventory-local DOM reuse

The informational inventory now computes sibling positions, element locators and display metadata once per synchronous snapshot. Elements appearing in several categories reuse those DOM reads, while returned node records remain independent. Each later inventory starts with fresh caches.

| Inventory stage | Before | After |
|---|---:|---:|
| Small, 95 elements | 4.3–4.4 ms | 4.1–4.6 ms |
| Medium, 615 elements | 8.6–9.5 ms | 5.0–5.4 ms |
| Large, 2,415 elements | 66.0–67.8 ms | 8.9–9.8 ms |

The same two-observation synthetic profile retained identical formatted report sizes within each before/after pair. Controlled ordinary-DOM inventories also serialized identically before and after attribute/sibling changes. These are preliminary measurements, not production guarantees.

Source inspection additionally found a locator bug: direct same-tag siblings under an open shadow root previously shared a selector because sibling counting used parentElement. Counting parentNode children now gives them distinct nth-of-type paths. A regression verifies raw and sanitized locators resolve to the correct elements and that later snapshots refresh their metadata without modifying earlier evidence. This correctness change intentionally differs from the old ambiguous shadow locators; historical reports are not rewritten.


## November 24 stage refresh

Saved synthetic observations are in benchmark-results/2026-11-24-scan.json and benchmark-results/2026-11-24-contrast.json. Scan benchmark v2 times the synchronous supplemental snapshot inside export and separately reports export construction excluding that call. The wrapper is restored in a finally block and is benchmark-only. Both utilities ran serially, outside browser/NVDA test runs, with Chrome 157.0.8103.80 and the existing 70-rule pipeline.

| Stage | Small (95 elements) | Medium (615) | Large (2,415) |
|---|---:|---:|---:|
| Engine/available second pass | 18.9–52.4 ms | 70.8–75.9 ms | 243.2–250.2 ms |
| Inventory | 4.5–4.7 ms | 6.0–6.1 ms | 9.2–10.1 ms |
| Export including supplemental | 2.4–6.2 ms | 17.2–18.1 ms | 111.6–125.6 ms |
| Supplemental snapshot inside export | 0.8–2.5 ms | 6.7–7.0 ms | 26.2–26.6 ms |
| Export excluding supplemental | 1.6–3.7 ms | 10.5–11.1 ms | 85.4–99.0 ms |
| Preservation | 13.8–18.4 ms | 58.3–68.7 ms | 227.9–239.6 ms |
| Pipeline total | 41.8–83.7 ms | 167.8–172.1 ms | 636.5–646.6 ms |

On this large profile, engine and preservation dominate; repeated supplementary collection is a smaller measured cost. This identifies stages for deeper profiling, not individual hot functions or application percentiles. Current report sizes are 527,530 / 2,833,605 / 10,674,412 formatted bytes; expanded evidence differs from the November 19 workload, so these numbers are not a controlled before/after optimization claim.

Rendered image-backed contrast took 166.7–219.5 ms in two runs with identical complete diagnostics and 156,981 sampled pixels per run. No samples, diagnostic detail or historical evidence were removed. Native folder prompts, application routes, device latency and human workflows remain outside this profile.
