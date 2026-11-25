# Access Lens — Resume Notes

**Last updated:** November 23, 2026 (America/Chicago). The original pause was November 19; the user has resumed development.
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

## November 23 resumption

The user resumed work; the workspace was clean. The new-confirmation choice is resolved. Updated collaboration, evidence contract, README and workplace NVDA follow-up documentation. Resumed the full 325-test browser verification and will build/check whitespace afterward. Next independent investigation is the outstanding bounded negative NVDA regression; do not relabel browser-only evidence as real speech. No reader has been started during this continuation.

## November 23 verification completed; negative NVDA prepared

All **325 browser tests passed** after resuming the interrupted run. The extension build and whitespace checks passed. Collaboration, evidence contract, README and development-plan documentation now reflect the approved new-confirmation workflow. Native NVDA dialog verification is explicitly in WORK-FOLLOW-UPS.md.

Prepared a fourth opt-in NVDA test: announced/unannounced/announced status sequence, true capture around external native Playwright keyboard input, five-second sampled windows, twenty-second capture deadline, pre/post native title/focus/speech probes and positive health controls. Inspected the installed Guidepup 0.40.0 capture implementation: idle spoken-log polling cannot establish continuous silence. New helper emits only matching synthetic snippets and metrics; raw unrelated speech is not retained.

Eight helper-model tests passed. Node syntax validation and the NVDA --list command succeeded (four native tests listed); neither starts NVDA. The browser suite now contains 333 tests, but only the prior complete 325-test run plus eight focused helper tests is claimed. The real reader has not been started; rate 30 and the prepared negative case are still unverified. Next question is desktop availability to start NVDA and use keyboard focus, or defer actual reader execution.

## November 23 approved NVDA execution: manual focus needed

The user approved real NVDA execution. Ran the negative-status regression at rate 30; startup/readiness attempts failed before any status observation. Do not claim speech absence or slower-rate fixture verification. Boolean diagnostics showed document.hasFocus=true but native foreground did not match. A targeted helper identified exactly one matching window for the launched browser PID/title; Windows denied AppActivate/SetForegroundWindow activation.

Added foreground-window.ps1/.js under screen-reader-tests/support. The helpers return only booleans and do not export desktop titles. The JS bridge invokes the audited script inline without altering machine execution policy. PID comes from SystemInfo.getProcessInfo on the launched browser CDP session. Native and NVDA spoken title checks remain mandatory; the old broad Alt+Escape cycling was removed. Failed artifacts were copied to ignored test-results/nvda-*.json, including nvda-native-foreground-denied-2026-11-23.json.

Prepared ACCESS_LENS_NVDA_MANUAL_FOCUS=1: after four targeted attempts, wait up to sixty seconds for the user to focus the test Chrome window, then require both native identity and actual NVDA title speech. Successful observations will mark manualFocusUsed. This handoff mode is not yet exercised. Syntax validation and --list pass. NVDA process/relay are stopped after the failed run. Next question: is the computer unlocked and can the user click the laboratory Chrome window when the next run opens? Do not keep blindly retrying or weaken focus/capture requirements.

## November 23 real NVDA success — focus question resolved

The user confirmed the computer was available and agreed to click the test Chrome window. Ran with ACCESS_LENS_NVDA_MANUAL_FOCUS=1. The real negative-status test passed in 48.4 seconds: both announced controls spoke Task completed and the negative fixture did not during its recorded 5,006.9 ms observation / 6,288.3 ms capture call, with 21 focus samples and native/NVDA post-probes. All three observations reported manualFocusUsed=false (the bounded fallback wait was not entered); the user was asked to focus Chrome, so do not claim unattended setup.

Then reran the three existing pilots with the repaired helper at rate 30: all three passed in 38.1 seconds (heading, status via native NVDA activation, managed dialog/native close/return focus/bounded Escape). Four native tests passed across two runs, not one combined run. Verified NVDA and relay listener counts are both zero after final cleanup. The user has been told desktop input is available again.

Saved sanitized historical results to screen-reader-tests/evidence/2026-11-23-nvda.json, including safe snippets, observations, environment, manual setup context and source-report hashes. Original successful runner JSON copies are ignored test-results/nvda-status-success-2026-11-23.json and nvda-pilots-success-2026-11-23.json; generated files can be replaced by later testing. Prior readiness failures are not erased or relabelled. NVDA-SETUP.md and Phase 0A.7 now reflect verified bounded negative coverage. Human manual records, Edge compatibility, workplace checks, new conflict-dialog NVDA usability and physical devices remain unperformed. No product/focus question is pending.

## November 23 conflict-aware read continuation

Found that save-side conflict protection did not prevent history/site report readers from selecting equal-time statuses by merge order. Added workflow.readReviewEvidence derived projection; latest contradictory criterion/element/finding/keyboard decisions are withheld and disclosed with bounded original status/time/actor metadata. Source records are not mutated. Newer explicit subject confirmations resolve the current projection. Current scan IDs scope element conflicts; prior-scan element conflicts are not current failures.

History responses expose reviewConflicts and the inspector warns rather than restoring disputed queued approval. The separate latest-keyboard recovery path strips a disputed assessment or omits ambiguous tied runs. Site JSON/HTML includes conflicts and counts, blocks recorded-review-complete, and preserves automatic Fail precedence. Details cap at 100 subjects / ten decisions with explicit total/truncation flags. No new canonical scan-export root is added.

Eight focused read-conflict tests and 46 existing report/history/resolution tests passed; a ninth regression covers keyboard recovery. Full 342-test run in progress. No NVDA was started in this continuation. A newly found workflow decision remains: different keyboard run IDs at the exact same latest start time are currently withheld; require a new traversal (recommended) or allow explicit choice of an existing transcript followed by a new assessment? Original run records remain preserved.

Final read-conflict verification: the first 342-test run exposed one storage-only compatibility regression (341 passed). Fixed legacy single-source retrieval without reintroducing ambiguous multi-source merges; added explicit fallback/bounded-notice regressions. The full **344-test browser suite passed**. After final notice refresh-on-render changes, **24 targeted read/inspector/cancellation/workflow checks passed**. Build and whitespace checks passed. Current stage includes eleven read-conflict tests. No native reader or physical device was started during this task.

The notice now remains explicit when details are bounded, including omitted conflicts; collapsed Scan & save details shows Review conflicts. New current decisions and newer keyboard runs refresh the attention state, and cancellation restores the correct context. Source snapshots and prior actors/timestamps are unchanged. Native notice/report usability remains a workplace follow-up.

Different keyboard run IDs with identical latest start timestamps require a fresh traversal: a new run ID, an actual later start, and a completed bounded traversal. Selecting an earlier transcript or recording another assessment cannot resolve the ambiguity. Interrupted replacements remain incomplete. The new run stays Not reviewed until an explicit human assessment; criterion reviews remain separate. Original transcripts are preserved.


## November 23 fresh-traversal decision implemented

User answered Fresh. Distinct keyboard run IDs tied at the latest start time now require a newly identified, actually later, completed bounded traversal. An interrupted replacement cannot be assessed to clear ambiguity. Worker sessions issue the fresh ID and validate checkpoints; prior transcripts are preserved. Optional freshTraversalAfter context survives normalization, saved choices and compact bundles. Derived keyboardRunConflict remains available independently of capped conflict details; inspector warnings disable assessment until completion. A completed replacement remains Not reviewed until a separate human assessment.

Validation: full 347-test browser suite passed; after adding the final inspector regression, all 32 focused keyboard/read-conflict/compact checks passed. Build and whitespace checks passed. No NVDA was started.

Next decision: legacy/imported JSON validation. A read-only synthetic reproduction showed summary.unexpectedDiagnostic is retained by normalizeEvidence. Known raw fields and unknown roots are rejected, but arbitrary unknown nested fields are not generally validated. No real audit files were read or changed for this reproduction. Resolved: the user chose rejection of the whole report, with originals untouched. Do not mark general input/privacy verification complete.


## November 23 unsupported nested fields — rejection implemented

User chose reject. Added a context-specific field/container schema in recovery.js and validation before normalization, coverage recomputation, snapshot/queue processing and archive/export generation. Saved-review readers, folder reporting and overwrite guards use the same field check. Unsupported reports remain untouched; new downloads are not authorized, pending/staged transactions abort without rewriting originals, and folder reporting discloses invalid/partial inputs. Unknown review keys are restricted to the 55 supported criteria plus existing general/scope reviews. Existing supported legacy alternatives/URL normalization remains intact.

The first full run exposed omitted supported completeness fields (durationMs and browsing DOM stability flags); these are now included. All 32 focused compatibility/rejection checks passed after correction. The corrected full browser suite passed all 353 tests. After strengthening the compact test to build a completely hash-consistent legacy bundle under the old field policy, all five field-boundary tests passed. Build and whitespace checks passed. No real audit files were rewritten and no NVDA was started. The decision is resolved; no question is pending for this change. Broader scalar/source authenticity, human laboratory verification and complete relevant-element enumeration remain separate open work.


## November 23 page-title / bypass continuation and approved fragment review

Added nine laboratory scenarios: five page-title cases (missing/descriptive/misleading and updated/stale view titles) and four two-page bypass cases (missing mechanisms, working skip, broken destination, headings/landmarks without skip). Native keyboard tests verify focus destination and next Tab, repeated navigation on both pages, explicit view activation/reset, and the misleading-title automation gap. W3C primary guidance was checked; no expected criterion conformance is inferred from an engine rule pass. Version-17 laboratory suite passed all 108 tests.

The broken skip link exposed axe bypass accepting fragment-link presence without target validation. The user approved a separate Needs Manual Review finding. Implemented passive fragment-navigation candidates for 2.4.1: current-document literal and percent/UTF-8 decoded IDs or named anchors, base-URL-aware matching, explicit exclusions and existing bounded sampling. Only structural targets and three booleans persist. No links are activated; script behavior, future targets, actual focus movement and alternative bypass mechanisms remain human review. Strict schema, compact bundles and reduced reporting retain candidates. Additional checks explains why these are not automatic failures; the criterion view lists their elements. Thirteen passive checks plus optional listener discovery now exist.

Fixture version 18: 81 cases, 37 automated comparisons, 44 dedicated manual cases, 55 unperformed human entries, 29 linked criteria and 26 without dedicated fixtures. The broken-link case now measures the approved supplemental candidate. Earlier native reader results remain historical at their recorded fixture version; no NVDA was started. Workplace title/bypass checks are in WORK-FOLLOW-UPS.md.

Validation: seventeen focused title/bypass checks, then thirteen focused fragment/check/laboratory checks; all five final fragment semantic/privacy/preservation/inspector tests passed. The 373-test full run passed 372; its only failure was the browsing test's obsolete twelve-check count. Corrected to thirteen, then all six browsing tests passed in 18.1 seconds. This is verification across runs, not a claimed single green 373-test run. Build and whitespace checks passed. No further code changes after that validation.

Next user question: frame coverage direction. Current iframes=false, parent scope gaps, shadow-only locator hops and keyboard frame-boundary stops are confirmed. Recommend separate frame audits first, keeping the parent's scope warning and manual embedding review. Alternative: same-origin child scanning within parent audits, requiring versioned frame identities/parent context, locators and reporting/capture/keyboard scope work. Cross-origin and unopenable/srcdoc content remain explicit gaps. Concrete alternatives are recorded in DEVELOPMENT-PLAN.md. No frame scanning or automatic navigation has been enabled.


## November 23 separate frame decision implemented

User answered Separate. Added excluded-frame guidance to the inspector with count, separate standalone audit instructions, embedded-context limitations, srcdoc/inaccessible uncertainty, and a Review full-page scope action that focuses the existing manual control without recording a decision. Parent iframes=false, locator semantics and identity remain unchanged. The parent scope warning persists after manual scope approval. No frame source URL extraction, automatic opening, nested scans, child content or new report fields are introduced.

Eleven focused frame/scope/coverage checks passed, including exact JSON equality before/after viewing guidance, excluded child findings/content, stable parent identity and retained original limited scope after manual review. Initial test fixture accidentally retained the server page’s own unnamed button; isolated the synthetic parent to test the intended child exclusion. No scanner behavior was changed to satisfy that assertion. Frame-free scans omit the workflow. The frame question is resolved. Broader element enumeration, remaining laboratory criteria and workplace human reviews remain open.


## November 23 hover/focus laboratory continuation

Added five isolated 1.4.13 cases: dismissible/hoverable/persistent help, an obscuring popup that ignores Escape, a popup that disappears on pointer transfer, a 2.5-second expiry while focus/hover remains, and static always-visible help with contextual non-applicability. All are manual expected outcomes; none automatically approves a criterion or records a human result. Reset is laboratory instrumentation. W3C primary guidance was checked before implementation.

Four independent browser tests verify native pointer transfer and keyboard focus, Escape without moving focus, geometry overlap with meaningful content, expiry/reset/reload, and static help remaining visible. Timing checks install and pause a controlled clock before activating the component; they do not fabricate real scan or speech evidence. Nine focused checks passed, followed by the full **384-test browser suite** in 2.2 minutes. Build and whitespace checks passed. This full green run includes the prior separate-frame and fragment-navigation work. No NVDA was started and no real audit files were modified.

Fixture version 19: 86 cases, 37 automated comparisons, 49 dedicated manual cases, 60 unperformed human records, 30 linked criteria, 25 criteria lacking dedicated fixtures. Updated README, coverage index, blank template, NVDA protocol and WORK-FOLLOW-UPS.md. Previous native pilot evidence remains historical at its actual fixture version.

Next user decision: extension-side 1.4.13 scope. Recommend passive candidate discovery for declared tooltips and their associated triggers, including known hidden states, with structural/boolean evidence. This cannot evaluate dismissal, hoverability or persistence; native title tooltips are a user-agent exception. Alternative: design a separately opt-in test that actually hovers/focuses selected controls, with state restoration/cancellation and explicit application-handler effects. No tooltip discovery or active interaction probe has yet been added. Concrete alternatives are recorded in DEVELOPMENT-PLAN.md.


## November 23 both tooltip modes implemented

User requested passive and active, then reiterated continuing until a question. Implemented both rather than choosing one. Passive tooltip-content is the fourteenth normal supplemental check: bounded declared roles and description-trigger references, including hidden tooltips, structural paths and four booleans. Native title/static descriptions do not become candidates. Reference truncation is disclosed; ambiguous/limited associations are not active-selectable.

Added tooltip-background.js and its build/message integration. Active mode selects one rendered trigger with one declared tooltip, preserves the source before attachment, then requires a native Begin step. It uses native CDP pointer moves, DOM focus and Escape; no clicks, typing or arbitrary commands. It records seven phase endpoints around two 3-second waits, not continuous visibility or a criterion verdict. Trigger and popup paths are separately recorded. Hidden/zero-opacity boxes, obstruction, changed associations/locators, lost context, navigation, cancellation and debugger ownership are handled conservatively. Preparation is bounded to 90 seconds and the active run to 20. Inspector preparation has a named dialog and described Begin control. Stop and the browser-toolbar close action cancel; focus/scroll restoration cannot undo application handlers.

Strict accessLensTooltipInteraction validates source IDs, actors, timestamps, phases, flags, attempted actions and completion. Original scan time/actor remain separate from the active run actor/time. Compact IDB checkpoints reference the already-preserved source snapshot, avoiding repeated full payload copies per phase. Final attempts become immutable report snapshots/events. Worker restart recovery uses the original local or verified archived source before another run can overwrite a checkpoint; unavailable source or failed preservation blocks replacement without deleting the checkpoint. Same-scan merges preserve later active evidence and previous run history. Normal browsing scans never initiate active input; other debugger workflows are mutually exclusive. Frames remain separate.

Validation: native Chrome probes passed against complete/non-dismissible/non-hoverable/expiring fixtures, including open-shadow trigger/popup identity. Tests cover no-input preparation, cancellation, late attachment, attachment failure without detaching another owner, association changes, restart/missing-source recovery, failed final preservation, stale concurrent saves, compact round trips, strict rejection and the actual inspector/toolbar-close workflow. Full **398-test browser run passed** before the final hardening additions. Then **61 focused checks passed**, followed by **three final UI/keyboard checks** after the last guard/accessibility changes. These are separate verification runs, not a claimed single green run with the newly expanded count. Build and whitespace checks passed. A VM-promise matcher issue in the preservation-failure test was corrected with explicit await/catch; the implementation's recovery path passed. No real audit data was changed and no NVDA was started.

Fixture version 20: 86 cases, 39 automated comparisons, 47 dedicated manual cases, 60 unperformed human records, 30 linked criteria and 25 without dedicated fixtures. Passive comparisons were added to complete/static help while manual applicability and conformance remain unapproved. Updated contract, assessment, Settings help, README, laboratory guide and work follow-ups. Actual NVDA/Edge/magnification checks remain unperformed; prior native-reader evidence remains historical.

Resolved: user selected per-trigger current reporting. See the implementation and verification entry below. All original runs remain immutable.


## November 23 per-trigger tooltip reporting completed

User selected Per trigger. Current reports, same-scan queue/folder merges, inspector save reconciliation and saved JSON/HTML retain the latest result independently for up to 100 structural trigger targets. Retesting replaces only that trigger in the current projection; all original attempts remain immutable snapshots/events, including older-ranked submissions. New source scans start separate sets. Duplicate subjects/reused run IDs/over-capacity reports are rejected. Capacity and clock checks run before native input. Equal finish/start times with different evidence are withheld on read and block writes until a fresh later run; no UUID/file-order winner is inferred and no criterion is approved.

Verification: full 410-test browser run passed. Following final folder-response/inspector reconciliation changes, all 19 focused per-trigger/site-report checks passed. The new inspector test initially generated different same-time run IDs on every mocked save, correctly triggering conflict protection; the mock now returns stable stored runs. Build, JavaScript syntax and whitespace checks passed. No NVDA or actual Edge verification was performed; the checklist is in WORK-FOLLOW-UPS.md. Existing historical evidence remains unchanged.

Resolved: user selected Explicit. See the custom-pair implementation entry below.


## November 23 explicit custom tooltip pairs completed

User selected Explicit. Added Choose custom trigger and popup in Additional checks. A named modal lists structural paths from up to 5,000 document/open-shadow elements, with rendered trigger choices and hidden popup choices. Each selector shows at most 200 matches with a filter/limit notice. Separate elements and explicit confirmation are required; edits reset confirmation. Selecting does not activate page elements. Cancel/Escape restores focus. Changed/disconnected DOM objects invalidate selection; new scans clear the draft. Prepare and Begin remain separate, with a disclosure that pairing is auditor-selected rather than inferred.

The native worker accepts confirmed structural pairs independently from passive ARIA associations, binds both actual DOM objects, rejects document containers/frame/inspector endpoints and stops on identity/path changes. Both selected paths survive interrupted preparation. New active runs/events record selectionSource declared-association or auditor-selected-pair; legacy provenance stays absent. Snapshot/compact preservation and per-trigger site JSON/HTML retain it. The new field is restricted to typed active evidence; unsupported values or passive placement reject intake with fixed errors. No application text, IDs/classes or handler source is exported. All criterion decisions remain manual.

Verification: 51 focused tooltip/per-trigger/site-report/schema checks passed, followed by two final chooser checks and 15 final provenance/intake/reporting checks after the last changes. These are separate runs with overlap, not a new full-suite total. The chooser test initially exposed inherited pointer-events:none; the modal now explicitly accepts pointer input. Native Chrome tests cover unmarked pairs, original path/provenance history, replaced-popup interruption, hidden popup selection and cross-open-shadow binding. Build, syntax and whitespace checks passed. Actual NVDA/Edge usability remains unperformed in WORK-FOLLOW-UPS.md. Fixture version 20 and all manifest/human-review counts remain unchanged. No NVDA was started.

Resolved: user selected suggestions requiring fresh confirmation. See the later-scan suggestions entry below.


## November 23 historical custom-pair suggestions

User selected suggestions requiring fresh confirmation. Added exact filename/pagePath/pageState.key/pageIdentity.pageKey projection from earlier scans with auditor-selected pairs and recorded observations. Identical structural pairs deduplicate to a recent historical example; different popup paths stay separate choices even at tied times. Up to 100 recent pairs are returned with limit disclosure. Local reads hash-verify copied snapshots directly without migrating staging; original unsupported evidence remains untouched on failure. Selected-folder snapshot/compact archives are searched only by an explicit chooser action, with missing-folder, invalid/unreadable-file and scope-limit disclosures.

The chooser loads local suggestions without selecting one. A chosen suggestion fills structural fields only, checks current connected/rendered endpoints, resets confirmation and still requires Use selected pair, Prepare and Begin. Missing paths are disabled; a path match is not semantic identity. Manual edits reset confirmation, and late closed/replaced-dialog responses are ignored. Changing away from a custom pair removes the stale option/draft disclosure. No earlier observations, reviews, scan IDs or statuses are copied into the new scan, and suggestion reads do not recover a checkpoint or attach the debugger. Current draft pairs still clear on a new scan. The persisted report schema remains unchanged by suggestion projection.

Validation: all 433 browser tests passed (4.6 minutes), followed by one final chooser cleanup/reconfirmation regression after the last option-removal change. Build, JavaScript syntax and whitespace checks passed. Initial focused tests corrected three harness assumptions (default empty-key preferences, a claimed malformed bundle, and synchronous worker normalization). No NVDA or actual Edge testing has been performed; manual checks remain in WORK-FOLLOW-UPS.md. Fixture version 20 and manifest counts are unchanged.


Resolved: user selected laboratory coverage. Dynamic-popup capture/rebinding stays deferred; see the laboratory expansion entry below.


## November 23 laboratory expansion: fixture versions 21 and 22

User chose broader laboratory coverage. Added seventeen isolated scenarios across six previously unlinked criteria: Meaningful Sequence (1.3.2), Sensory Characteristics (1.3.3), Orientation (1.3.4), Use of Color (1.4.1), On Focus (3.2.1) and On Input (3.2.2). Known conditions remain separate from actual scanner output, with all seventeen expected outcomes manual. Scoped non-applicability examples do not mark a whole page/criterion N/A. The warned input-context case demonstrates that prior advice can permit the modeled behavior; the ARIA-only color case demonstrates why spoken status does not supply a visible alternative.

Version 21 added ten sensory/orientation/context cases: 96 cases, 39 automated comparisons, 57 dedicated manual cases, 70 blank human records and 34 linked criteria. Independent browser behavior checks passed, followed by all 127 laboratory checks. Version 22 adds seven sequence/color cases and brings current counts to 103 cases, 39 comparisons, 64 dedicated manual cases, 77 blank human records, 36 linked criteria and 19 without dedicated fixtures. Coverage indexes, manual protocol/template and work follow-ups are updated. All 55 criterion dispositions remain honest partial/manual/not-yet-covered records.

Validation: all 148 laboratory/scenario checks passed together in 52.5 seconds, including every manifest case through the actual scan/export/strict-normalization pipeline, independent keyboard/context/viewport/DOM/accessibility-tree/color checks, dashboard accessibility and the updated manual protocol. The generated version-22 run has all 103 cases and 64 manual-outstanding outcomes. Representative sensory/color screenshots were visually inspected. Build, JavaScript syntax, manifest validation and whitespace checks passed. No full-suite total is claimed for this change; the preceding production-code run remains the earlier 433-test result. No actual NVDA or physical-device testing was performed, and prior screen-reader evidence remains historical.

Open user question: which physical device/browser combinations should the work checklist target for manual orientation/reflow testing (Android/Chrome, iPhone/iPad/Safari, both, or unresolved)? The current tests explicitly simulate CSS viewport orientation at 390×844 and 844×390; they do not verify physical rotation, OS orientation settings or mobile assistive technology. This matrix is pending clarification and is tracked in WORK-FOLLOW-UPS.md. Existing desktop NVDA/Chrome/Edge instructions remain applicable to their stated scope.


## November 24 — independent work completed before further questions

User requested completing as much of the plan as possible and holding questions until no independent work remains. The previously pending physical-device matrix was recorded as unresolved; development continued without guessing it.

### Current laboratory

Fixture version 25 has 151 isolated manifest cases, 41 scoped automated comparisons, 110 dedicated manual cases and 123 blank human reviews. All 55 criteria are linked (15 partial, 40 manual-only); this is not exhaustive coverage or WCAG certification. Versions 23–25 added 48 cases across the remaining 19 previously unlinked criteria: resizing, images of text/logotype, shortcuts, updating information, navigation/identification/help sets, headings/labels, label-in-name, instructions, synthetic stored-record deletion, mock authentication, audio/video alternatives, spoken description, synthetic live streams, policy-dependent audio control and non-rendering flash-event worksheets. Flashing worksheets never render a strobe or classify general/red-flash thresholds.

The first expanded full run passed 526/527: the only failed expectation incorrectly labeled an already-detected label-content-name-mismatch as manual. The manifest now asserts one scoped violation and one scoped pass for that rule. Only two unperformed blank review entries were removed; no human/earlier evidence was rewritten. Corrected full run passed all 527 tests in 4.2 minutes. The normal test:lab command now includes all laboratory-prefixed behavior files. Default headless audio output is muted; the media observation profile also enables autoplay with output muted, without claiming audibility or author compliance from that containment.

### Real NVDA and measurements

All four existing actual-NVDA assertions passed in Chrome 157.0.8103.80 (89.3 s) and separately in Edge 158.0.4370.33 (87.5 s), using NVDA 2026.3, Guidepup 0.40.0 and eSpeak/en rate 30. Neither run requested manual focus; exact process/title/spoken-title guards passed. Both cleanups left zero NVDA processes/relay listeners. Separate sanitized records under screen-reader-tests/evidence/2026-11-24-nvda*.json preserve source hashes and allowed evidence. The November 23 record is untouched. Human reviews remain unperformed. Chrome remains the default explicit project; test:nvda:edge selects the new opt-in Edge project.

Serial synthetic scan and rendered-pixel benchmarks were refreshed outside other test runs, with raw safe observations in benchmark-results/2026-11-24-*.json. Benchmark v2 separates supplemental snapshot cost from other export construction and restores its wrapper. On 2,415 elements the measured engine and preservation stages dominate; pipeline total was 636.5–646.6 ms. Pixel runs retained identical diagnostics and 156,981 samples. No application timing or before/after speed guarantee is inferred.

### New independent tools and packaging

Read-only validate:evidence accepts explicit supported JSON reports/snapshots/compact bundles through the existing validators in a trusted-code VM. It checks hashes/derived events, reports supported legacy normalization without rewriting, and outputs ordinal/count results without paths/prose/names. Five additional browser-to-Node CLI tests passed. EVIDENCE-VALIDATION.md documents bounds, trust limits and use. There is no database, application connection or import/restore.

The new package command builds a strict fresh-stage ZIP and SHA-256 under dist using a shared 25-file runtime allowlist. Windows ZIP backslash entries were caught by the integrity test and corrected to explicit forward-slash entries; missing .NET assembly loading was also corrected. The final package check passed, including every file hash, root manifest, entry points and exclusion/preservation of a stale synthetic private file. Build target/link guards and staging cleanup stay inside the workspace. EXTENSION-README.md supplies the self-contained packaged guide; developer/lab/source evidence is excluded. No publication occurred. RELEASE-PREPARATION.md describes owner decisions still needed.

Five CLI checks and the package check passed together after these additions; the package check also passed again after final build/documentation hardening. Two optional 10/100-group stress checks passed. These are additional runs, not an invented expanded single-suite total. Build, manifest, syntax and whitespace checks were verified. Phase 0 supplement and selected primary checkboxes now reflect implemented/validated work with explicit bounds; no external integration is marked deployed.

### Remaining dependencies

Use WORK-FOLLOW-UPS.md for the consolidated work handoff: actual human/device/media/voice-input/password-manager review; qualified rendered-flash analysis; approved agency retention/deletion rules; representative secured-application/folder timings; authorized work-app repository/workflow/JSON requirements; PHP/database platform/auth integration; and publisher/listing/imagery/license/publication decisions. TypeScript remains separate by user direction. No automatic cleanup, AI/source/database access, SQL execution, public deployment or authenticated auditor identity was introduced. Questions remain held in the checklist rather than blocking independent work or repeating already-unknown policy questions.


### Final combined verification — November 24

After all additions, `npm test` passed all 533 tests together in 4.2 minutes, including offline CLI and release ZIP checks. Two optional stress checks and the separate four-per-browser actual NVDA runs also passed. The complete 151-case synthetic run is preserved at laboratory/evidence/2026-11-24-run.json (41 matched automatic comparisons, 110 manual-outstanding cases), not just in replaceable test-results. It remains historical, unauthenticated test evidence; dashboard freshness and human-review rules still apply.

The local release artifact is dist/access-lens-1.12.0.zip with its SHA-256 sidecar. Public publication remains unperformed. Packaging uses the self-contained EXTENSION-README.md rather than broken links into developer-only files, a strict shared runtime file list, fresh staging, forward-slash ZIP entries, workspace/link guards and temporary-archive replacement. Build/manifest/syntax/whitespace checks passed. No commit or external deployment was made. Resume from the consolidated work follow-ups when the human/environment/records/application/publication prerequisites are available; do not silently treat those items as implemented or verified.


## Recommendation acceptance — November 24, 2026

The user accepted all Q01–Q20 recommendations in [the decision worksheet](REMAINING-QUESTIONS-AND-RECOMMENDATIONS.md). Treat the recommended approaches as selected preferences; do not repeat those design questions. Continue independent work where prerequisites are available. Missing organizational facts, policy approvals, named owners, environments and actual human verification remain outstanding; acceptance does not authorize external messaging, publication, application access or database execution. Automatic retention cleanup remains disabled, and unperformed reviews remain not-tested.


## Closeout progress — November 24, 2026

Added the read-only human-review validator and [its guide](MANUAL-REVIEW-VALIDATION.md): four focused tests passed; blank template validation reports 123 not-tested, zero passes and no verified human results. Manifest validation still reports 151 cases/55 criteria. No human evidence was fabricated or rewritten. Reconciled seven completed/scoped tracker entries (manual retention, implemented scanner regression validation, compact payload deduplication and four extension-side reporting contract requirements); external deployment and complete enumeration remain open. See [the closeout checklist](PLAN-CLOSEOUT.md) for actual human/environment requirements, workplace dependencies and deliberately bounded engineering scope. The previous 533-test combined run remains separate from these four new tests; no new full-suite total is claimed. Recommendations are accepted; missing facts and organizational authorization remain required for dependent work.
