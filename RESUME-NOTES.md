# Access Lens — Resume Notes

**Last updated:** November 22, 2026 (America/Chicago). The original pause was November 19; the user has resumed development.
**Workspace:** `C:\Development\wcag-analyzer`

**November 20 update:** Local NVDA integration passed three real-NVDA tests in two consecutive complete runs. The user then selected eSpeak rate 30; that slower rate has not yet been tested. See `NVDA-SETUP.md`. The user subsequently resumed the main plan, and cooperative Cancel scan is implemented. Browser verification is recorded in the main development log.

## November 21 continuation

Implemented bounded keyboard-interaction discovery as an eighth supplemental check. It retains structural targets and boolean discovery/state flags for five keyboard/focus criteria, including pointer-cursor custom controls and open shadow roots. It does not evaluate operation or establish a pass. Twenty-two targeted tests and the build passed. The user selected optional individual-element decisions with criterion approval still required. Implemented scan-scoped element Pass/Fail/Not Tested controls, attribution, timestamps, stable IDs, independent merges, preserved history events, and saved-report/sitemap failure propagation. Element Pass does not approve a criterion; current-scan Fail blocks it; explicitly resetting a recorded review to Not Tested reopens review. Legacy storage-only history reloads remain supported. All 221 browser tests and the extension build passed. Plan, contract and README document the new decisions. Subsequently added native-media discovery as the ninth supplemental check, including captioned, silent, hidden and open-shadow audio/video with content-free flags. Seventy-seven laboratory/check/applicability tests passed. Twenty-seven history/browsing tests and the build also passed. Five Phase 3.2 history preservation items are now reconciled with implementation; an obsolete-locator reload regression was added. The user required explicit confirmation of each specific historical finding. Implemented Changes confirmation/withdrawal controls, stable source-scoped finding IDs, source/current scan references, independent attribution, immutable verification events, merge/restore support and saved JSON/readable reporting. Criterion approvals remain independent; recurrence is not cleared. Legacy comparisons without source scan IDs cannot be confirmed. All 229 browser tests and the extension build passed; no question is pending. Historical selection is now implemented beyond the latest comparison, using bounded local snapshots and on-demand hash-verified selected-folder archives. All 233 browser tests and the extension build passed. The user confirmed separate local Git checkouts. Added and passed an isolated two-clone Git merge regression; the tested templates/evidence.gitattributes prevents automatic JSON merges. Twenty-four Git/history tests and the build passed. The user clarified that the end user chooses the evidence location. Settings now offers a portable Git merge-rules download and setup instructions without modifying a repository. Seven Settings/Git tests and the build passed. No location question remains pending. See EVIDENCE-COLLABORATION.md. Work-app integration and retention remain external follow-ups. The previous full browser run (before this new check) passed all 213 tests. NVDA was not started.

## Latest continuation

Criterion cards now include lazy, expandable recorded-element lists with locator actions and explicit unresolved/manual-candidate labels. Exported evidence is unchanged. Unresolved nodes now show trusted reason codes and measurement-attempt status; legacy missing reasons are explicit. Coverage now propagates spacing sampling/evaluation limits and override candidates; unrelated criteria no longer inherit supplemental caps. Known mapped limits now keep reviewed criteria Scope Limited until full-page scope review is current relative to the latest mapped evidence; zero-candidate interrupted runs need review. Scope-limited cards now focus the full-page review/revalidation control, and saving decisions refreshes all criterion evidence/actions immediately. Historical coverage round-trip regression now proves separate blocked/approved snapshots survive reload without losing limits, structural targets or review events. All 213 browser tests and the build passed. Complete relevant-element enumeration remains open; continue Phase 2.4 from that gap. NVDA was not started.

## Exact stopping point

The resumed task was **Cancel scan / long-scan responsiveness**. It is implemented with seven focused regressions. No partial scan is saved. Inventory-local reuse is also implemented, with fresh-snapshot and distinct-shadow-sibling regression coverage. Initial media-only applicability suggestions require human confirmation and preserve structured provenance. The manual view now hides fresh confirmed Not Applicable criteria in Needs Attention, while retaining stale/failing/scope-limited decisions and all exported evidence. Broader applicability/element enumeration and remaining laboratory fixtures stay open.

The user selected this behavior:

> Keep the last completed scan; record an interrupted attempt only. Do not preserve partial findings as a separate report.

Resolved constraint: `runAxe()` hides the inspector to avoid contrast contamination. A second browser-toolbar click now requests cancellation while a scan is active; when idle it still closes the inspector. Cancel scan is also available whenever the panel is visible. Tests reproduce the full production toolbar script reinjection, including axe, while the inspector is genuinely hidden. No extra page overlay is introduced.

## Cancellation implementation and verification scope

- `content.js` retains/restores completed report/export/state/decisions/baseline/identity on cancellation. It labels the old report with its original path/time. Cancellation stops being offered before completed-evidence persistence begins.
- `features.js` strips AbortSignal from axe options and checks cancellation before/after the first pass and second-pass handlers. Cleanup restores overlays and warning interception. It does not pretend axe itself can be preempted.
- `contrast.js` propagates cancellation through capture/viewport boundaries while retaining text/style/bitmap/scroll cleanup.
- The existing sitemap mechanism records `interrupted`; prior completed states/timestamps remain unchanged. A failed attempt write is visible without discarding completed evidence.
- Seven tests cover initial/rescan/state-switch cancellation, lock ownership, pending history restoration, interruption-write failure and offscreen contrast cleanup. Existing exports remain byte-for-byte equivalent as JSON data after cancellation.

## Latest completed and verified work

- Optional auditor names and locally generated UUIDs, with independent scan and review attribution. Unknown legacy actors remain unknown; names entered later do not relabel earlier evidence.
- Default **Needs Attention / Show All** filtering, including ARIA inventory, while keeping complete exported evidence and manual review controls.
- Export-local caches preserve evidence while reducing repeated DOM/metadata work. See `PERFORMANCE-BASELINE.md`.
- Criterion `elementCoverage` summaries distinguish rule-element checks, unique targets, missing locators, unavailable node lists and candidate-enumeration limits. They explicitly do not establish complete relevant-element enumeration or automatic criterion-wide non-applicability.
- `AUTOMATION-ASSESSMENT.md` maps all 55 criteria: 70 selected axe rules provide partial evidence for 23 criteria; supplementary checks extend evidence to 25.
- Laboratory fixture version **10**: **48 cases**, **26 matched scanner expectations**, **22 dedicated manual evaluations outstanding**, plus **8 matched review candidates** needing interpretation. The blank template has **30 unperformed reviews**. Twenty-one criteria have fixture links; 34 still need dedicated fixtures.
- Most recent runtime change: numeric RGB keys in the contrast pixel cache. Hex strings are allocated once per distinct color; every pixel and diagnostic remains included. Added a single failing interior-pixel regression and `scripts/benchmark-contrast.js`.

## Last verification

**Latest focused verification:** Ten contrast tests passed after adding exact image/charcoal overlay cases at DPR 1/2 and static-gradient pass/fail/mixed/unsupported boundaries. No production contrast algorithm changed. Phase 2.3 verification scope is documented in `CONTRAST-VERIFICATION.md`; broader criterion/element coverage remains open.

- `npm test`: **204 passed** after confirmed Not Applicable filtering; all exported evidence and unresolved-review visibility checks passed.
- `npm run test:lab:stress`: **2 passed**.
- `npm run build`: succeeded.
- `git diff --check`: no whitespace errors; Git printed line-ending notices.
- Original/current contrast comparison: identical complete contrast diagnostics and outcome buckets, **156,981 sampled pixels** and **3,479 below-threshold pixels** in every sample. Two original end-to-end observations: **192.5–248.0 ms**; optimized: **177.1–182.0 ms**. These are synthetic measurements, not production guarantees.

The development progress log retains earlier milestones and the latest 202-test verification. Generated test output is disposable and can be replaced by later test runs.

## Confirmed decisions to preserve

- Continue in JavaScript; track TypeScript migration separately.
- Evidence may retain full page paths and structural DOM locators. Exclude query strings, fragments, credentials and application source/build metadata.
- Auditor names are optional, self-declared attribution, not authenticated identity. Scans without names are allowed and record unknown attribution.
- Auditors use separate browser profiles/computers. Keep installation-specific IDs; map people later in the secured work application. No shared-auditor picker or profile-transfer feature is needed.
- Name corrections retain the current local UUID. Clearing/switching the profile creates a new UUID on the next named save. Earlier evidence is unchanged.
- Retention policy remains unresolved. Automatic cleanup stays disabled; workplace dependencies are in `WORK-FOLLOW-UPS.md`.
- GitLab/AI remediation and future PHP/database reporting belong to the work application, not this extension repository.

## NVDA integration resumed and verified locally

The user resumed this work on November 20. `npm run test:nvda` now passes real heading, announced-status and managed-dialog tests with NVDA 2026.3 / Chrome 157. The dedicated profile's loopback relay, exact native foreground checks, bounded navigation and cleanup are verified. The running binary version and matching synthetic speech snippets are retained in separate Playwright evidence. See `NVDA-SETUP.md` for the pinned startup-timeout shim and operating instructions. Edge, negative announcement regressions and workplace human reviews remain open. Default browser-only results and blank human templates have not been relabelled as NVDA verification.

## Workspace and tracking

The workspace was clean at the start of the November 22 continuation, confirming the prior work was committed by the user. Changes made during the November 22 continuation remain uncommitted. Do not reset, clean or overwrite user work. The extension build is under ignored `dist/access-lens`; browser tests do not prove native permission prompts, independent filesystem writers or application integration.

Primary tracker: `DEVELOPMENT-PLAN.md`. Evidence details: `EVIDENCE-CONTRACT.md`. Workplace dependencies: `WORK-FOLLOW-UPS.md`. Laboratory guide: `laboratory/README.md`.

The user has resumed the broader plan. Preserve the separate NVDA lane and remaining workplace dependencies while continuing the next open tracker items.

## Visual-content continuation

Added visual-content as a tenth supplemental check, with structural/boolean discovery of rendered images, image inputs, graphics, declared image roles and CSS backgrounds for 1.1.1/1.4.5/1.4.11. Decorative and named examples stay manual. Seventy-six laboratory/check tests and twenty-six focused supplemental/element-navigation tests passed; build passed. The user approved explicit element-level Not Applicable; implemented a separate confirmation button, constrained reason, validation and preserved reason events, without changing criterion applicability or clearing automatic failures. Added passive form-review discovery as the eleventh supplemental check. All 243 browser tests and the extension build passed. User approved self-contained compact bundles. Implemented compact-evidence.js with versioned creation/expansion, exact reconstruction, hashes and event checks; Settings download/verified archival, legacy-aware historical search and Git bundle rules are integrated. Thirty-seven compact/history/Settings tests and eleven compact/Git checks passed. The actual compact format measured 2,146,358 bytes versus 16,874,200 bytes for ten full synthetic report states, with exact reconstruction. All 253 browser tests and the extension build passed; no question is pending. Compact bundles are additional user-triggered export/archive options; existing normal scan exports and legacy archives remain supported. Local staging limits and retention policy are unchanged. See COMPACT-EVIDENCE-CONTRACT.md.

## Read-only inspection and reporting continuation

User confirmed compact bundle opening must be read-only. Added Settings file inspection with integrity validation and snapshot preview; no restoration or current-state changes. Seventeen compact/Settings tests and the build passed. Drafted REPORTING-DATA-MODEL.md for PHP/SQL import: stable IDs, payload reuse, immutable review evidence, scan variants, duplicate ingestion and separate source/preservation/import times. User clarified that the extension does not need work-side details. Database engine/version, application authorization and SQL implementation belong exclusively to work follow-ups and do not block extension development. No SQL has been executed. No database question is pending; continue the extension-only plan.

## Extension-only table/grid continuation

Added table-relationships as the twelfth supplemental check for 1.3.1/1.3.2, using rendered native/declared tables and grids, structural targets and boolean presence flags only. Header/caption/reference presence never implies correct associations. Open-shadow, hidden, content-free and paired laboratory tests passed. Twenty-seven focused tests and the build passed; all six browsing-scan tests also passed. No work-side information is needed or pending for extension development.

## Element freshness continuation

Implemented derived element review freshness: Pass/Not Applicable can need revalidation after newer mapped evidence or age; earlier scans remain historical and failures remain failures. Stale decisions have explicit revalidation/reconfirmation controls that retain review IDs and criterion approval metadata. Thirty-two focused checks and nine final review/navigation tests passed, followed by twenty-one filter/coverage/bundle checks; build passed. User approved hiding fresh confirmed element Not Applicable rows. Implemented with stale/earlier and matching-failure exceptions, a hidden-row disclosure, unchanged exports and focus recovery to the Results filter. Show All restores all rows. Thirteen focused tests passed and ten final filter/review checks passed after batched indexed rendering was added; build passed. No question is pending.

## Laboratory version 11 continuation

Added six language/input-purpose fixtures and two contextual boundary tests. Updated manifest, reciprocal coverage and blank manual template to fixture version 11: 54 scenarios, 30 automated comparisons, 24 dedicated manual cases, nine additional automated review candidates, 33 unperformed manual records, and 33 criteria without fixtures. All 268 browser tests and the extension build passed. Older recorded fixture runs are not relabelled. The user selected Spanish; that question is resolved. No work-side configuration is required.

## Spanish language-of-parts continuation

Added five fixture-version-12 cases: es-marked Spanish passage, missing change, wrong en value, invalid token, and contextual proper-name exception. Default page mismatch now uses es. NVDA protocol covers English/Spanish reading with actual settings/observations and independent markup inspection; no speech results were invented. Updated manifest, reciprocal coverage and blank template: 59 scenarios, 31 automated comparisons, 28 dedicated manual cases, 37 unperformed human records, 23 linked criteria, 32 criteria without fixtures. All 75 laboratory tests and the extension build passed. No question is pending and no work-side details are needed.

## November 22 input-purpose applicability continuation

The workspace was clean before this continuation. Added an explicit-confirmation-only input-absence hint for 1.3.5 with conservative native/declared/editable field and opaque-scope guards. Generalized trusted hint instructions and source-specific provenance validation, including criterion pairing in normalization and restored choices. New hints never set Not Applicable automatically or clear failures. Tests cover open-shadow fields, sampling limits, unknown sources, confirmation, compact/event preservation and rescanning with a newly added field. Eleven focused checks and thirty-eight applicability/compact/history tests passed; build passed. All 276 browser tests passed before the final source-scan freshness adjustment. Twenty-five focused freshness/coverage/report/filter checks and twenty-six final applicability/report/compact checks passed afterward; build passed. Source-bound confirmations from older scans require revalidation regardless of timestamp, and saved reports preserve the source identity when recalculating status. Malformed optional hint objects/scopes are ignored. No user question is pending; the extension remains independent of all work-side details.

## November 22 observed element coverage continuation

Added uniqueCandidateTargets, uniqueObservedTargets and unlocatedCandidateChecks while retaining uniqueLocatedTargets as the existing rule-only count. The Manual view distinguishes rule and candidate targets and their deduplicated observed union. Saved projections retain validated structural locators only, mark unsupported ones unavailable and flag list clipping. Saved JSON/readable reports expose derived coverage; original snapshots/archives and criterion status rules are unchanged. All 280 browser tests and the extension build passed. Complete relevant-element enumeration remains explicitly unresolved. No user question is pending; continue extension-only work.

## November 22 dragging laboratory continuation

Added fixture-version-13 drag-only, equivalent Move-button, and keyboard-only alternatives for 2.5.7. Actual browser drag/drop, button and keyboard movement, reset and reload passed focused checks; the positive example was visually inspected. The laboratory now has 62 cases: 31 automated comparisons, 31 dedicated manual cases, nine additional review-candidate cases, and 40 unperformed manual records. Twenty-four criteria have fixture links; 31 still need dedicated examples. Keyboard movement alone does not establish a single-pointer alternative. Physical touch and human evaluation remain unperformed. Before implementing touch-gesture and motion cases, the pending user choice is desktop simulations first versus including physical-device testing now.

Final verification for this continuation: all **284 browser tests passed**, including **79 laboratory tests**. The extension build and whitespace checks passed. No NVDA or physical-device tests ran. The touch/motion environment question remains pending.

## November 22 desktop simulation continuation

The user selected desktop simulations first, resolving the touch/motion environment question. Added four 2.5.1 gesture fixtures and three 2.5.4 motion fixtures: path/multipoint alternatives, equivalent motion control and disabling responses. Synthetic events do not establish real device compatibility; motion ignores trusted sensor events and requests no sensor permission. Instrumentation is explicitly outside the evaluated example. Fixture version 14 has 69 cases, 31 automated comparisons, 38 dedicated manual cases, nine additional review candidates, 47 unperformed human records and 26 linked criteria (29 without fixtures). Five focused tests passed; positive examples were visually inspected. Physical testing is deferred in WORK-FOLLOW-UPS.md. Complete laboratory verification is in progress; no question is pending.

## November 22 pointer cancellation continuation

Version 14 passed all 89 laboratory tests and the extension build. Continued with three 2.5.2 cancellation cases; six focused tests passed. Version 15 has 72 cases, 31 automated comparisons, 41 dedicated manual cases, nine additional review candidates, 50 unperformed human records, 27 linked criteria and 28 without fixtures. Press-state, outside release, preview reversal/cancel/blur, native keyboard activation and reload are verified by browser tests; no physical touch or human review ran. Final expanded laboratory verification pending.

Final verification: all **93 version-15 laboratory tests passed**; build and whitespace checks passed. Earlier full browser suite passed 284 tests before these laboratory-only additions; it was not rerun as a full suite afterward. No NVDA or physical-device tests ran. The generated laboratory-run.json contains 72 cases (31 matched comparisons and 41 manual-outstanding cases). Human records remain unperformed.

Next decision: CONTROL-DISCOVERY-PROPOSAL.md describes an optional user-started debugger-based listener inspection action versus retaining passive discovery. A local synthetic Chrome CDP check found direct click listeners, but document delegation did not identify its intended target. No handlers were called and no source metadata persisted. Proposed output is structural targets and constrained interaction hints only. User choice is pending; the extension feature and schema are unchanged. Normal scans would remain passive under either option.

## November 22 optional discovery continuation

The user approved the optional deeper-discovery action. Implemented control-discovery-background.js and Additional checks start/cancel controls. Worker preserves initial/result variants, strips protocol data to structural targets and four boolean listener hints, validates source scan/fields and records compact history events. Limits: 500 rendered elements, 5,000 visited, 100 candidates, 15-second inspection window. No handlers/input are invoked. Normal scans stay passive; delegation/frames/closed roots/hidden states remain unresolved. Keyboard cleanup now reserves ownership through detach and failed attachment does not detach another owner. Seventeen focused tests passed before final event-ledger assertions were added; full browser verification in progress. No product question remains pending.

Final optional-discovery verification: the complete browser suite passed **309 tests**. After final ledger, early-navigation and cleanup refinements, **52 targeted discovery/history/compact/keyboard tests passed** independently. The expanded suite now contains 310 tests; no 310-test full run is claimed. A first overlapping follow-up lost the server when the main suite finished; its independent rerun passed. Build and whitespace checks passed. No NVDA or physical-device checks ran. Native Chrome/Edge debugging-banner behavior remains in WORK-FOLLOW-UPS.md. No question is pending.

## November 22 same-scan concurrency continuation

Fixed loss of independent same-scan decisions/optional evidence when the queue coalesced overlapping submissions or an older panel saved over a newer optional result. The helper preserves actor snapshots, criterion/element decisions, finding confirmations and later keyboard/text-spacing/listener results. It is restricted to matching scan UUID/page/state/original timestamp and respects configured staleness; separate scans are not combined. Original reports are staged before merge. Equal-time contradictory statuses now fail visibly with REVIEW_CONFLICT and preserve the old queue/file plus incoming evidence.

Initial 44 tests and 25 focused concurrency/discovery/verification/restoration tests passed. A new held-write regression verifies only one active writer and combined final evidence. The full 316-test browser suite is in progress. No NVDA/physical-device checks ran. Pending user choice after verification: resolve conflicts by a new explicit auditor confirmation (recommended) or by selecting an existing decision with its original actor/time. No resolution UI has been implemented.

Final concurrency verification: **all 316 browser tests passed**, including six new concurrency regressions. Build and whitespace checks passed. The plan and EVIDENCE-COLLABORATION.md describe the implemented local safeguard and its limits. The conflict-resolution question has been submitted and remains pending: new explicit auditor confirmation with its own actor/time (recommended) versus selecting an existing decision with its original attribution/time. Until resolved, equal-time contradictions stop visibly; both sources remain preserved and no automatic winner is selected.

## Stopped for the night — November 22, 2026

User explicitly requested stopping. The user selected **new auditor confirmation** for review conflicts. Implemented Resolve review conflict / native confirmation dialog, no default decision, explicit Not Applicable checkbox, current auditor attribution and a fresh timestamp. Original scan attribution/time and both prior decisions stay unchanged. Criterion, element, finding-verification and keyboard-assessment conflicts are supported. Recurring failures cannot be verified fixed through this action. A new manual applicability confirmation drops old machine-hint provenance rather than relabelling it as fresh.

The worker rechecks pending/current file decisions and preserves originals before confirming. Atomic queue and file-reread guards prevent an unseen changed decision from being overwritten; changed records can be presented for another explicit confirmation, including unequal timestamps. Retry guards are internal queue metadata, counted toward capacity, and are not added to exported scan JSON. Existing review events and compact snapshots preserve the new confirmation. Future clock, stale context, unsupported metadata and failed preservation do not silently approve a decision.

**Verified:** all 15 focused review-resolution/concurrency tests passed before the final small applicability-provenance adjustment. The dialog screenshot was inspected. A full **325-test** browser run was started after that adjustment and interrupted/stopped at the user request; do not claim a complete pass. The last fully verified prior baseline was 316 tests. No final build was run for the confirmation feature. No NVDA or physical-device checks ran.

**Next session:** inspect the saved test output/state, finish the 325-test full run, build and whitespace checks; reconcile EVIDENCE-COLLABORATION.md (still says resolution choice pending), EVIDENCE-CONTRACT.md, README.md and DEVELOPMENT-PLAN.md with the implemented new-confirmation workflow. Add/verify the native NVDA/modal follow-up without claiming speech results. Review the final diff, particularly guarded retries and source-changed context handling. No additional user product question is pending. Do not resume until the user asks.
