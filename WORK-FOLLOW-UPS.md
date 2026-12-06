# Work Follow-ups — Accessibility Scanner

**December 5, 2026 expanded-scan handoff:** The full local browser suite passed all 794 tests in 11.7 minutes. A separate four-test smoke run passed using the new CI configuration. `.github/workflows/scans.yml` prepares Windows/Chrome pull-request checks and a manually selected full-suite run; remote execution remains pending until the workflow is committed and pushed. These engineering checks do not complete the workplace verification below.

The installed-extension integration was then extended and all four tests in that spec passed. It saves an expanded scan through a real browser-managed filesystem directory, opens a separate extension settings page, recovers the persisted directory handle and validates the saved report and automatic-stage summaries. It also clicks **Stop automatic checks**, verifies the scan control becomes available within five seconds and confirms viewport/debugger cleanup. This uses Chrome's origin-private storage and a local fixture, not the workplace folder picker or an authenticated application. The synthetic performance rerun is recorded in [Performance baseline](PERFORMANCE-BASELINE.md).

## Expanded Scan Verification — At Work

- [ ] On an approved representative application, run **Scan page** before login, after login, with a dynamic dialog open and through a complete representative process. Record the page/state scope and incomplete or unavailable scan stages.
- [ ] Confirm that zoom, orientation emulation, text spacing and focus recover after completion and after **Stop**. Compare the reflow observations with actual zoom and physical orientation on the approved device matrix.
- [ ] Save to the actual selected folder, reopen the report and verify the automatic-stage summaries, reflow observations and process checkpoints. Record save failures and timings without copying credentials, entered values or application content into this repository.
- [ ] Use NVDA with the approved browser to assess dialog names/focus, keyboard recovery, status announcements and tooltip behavior. Record actual human observations separately from DOM checks and automated screen-reader assertions.

**December 2, 2026 usability completion:** Local engineering from [Usability follow-ups](USABILITY-FOLLOW-UPS.md) is implemented in 1.16.0. The owner confirmed representative-application access, the approved browser/device matrix and human-review evidence are **work only**. Application/save-latency measurement, actual user evaluations, physical orientation/zoom and remaining laboratory human reviews stay unperformed here. New Wizard NVDA and native Chrome extension checks are scoped automation, not completion of those human tasks.

**November 30, 2026 release update:** Version 1.15.0 adds clearer review cards, in-place decisions, automatic scan reuse and more testing assistance. Remaining product upgrades are tracked in [Usability follow-ups](USABILITY-FOLLOW-UPS.md). The dated handoff and verification counts below are historical, not a current release inventory.

**Answer worksheet:** [Remaining questions and recommended answers](REMAINING-QUESTIONS-AND-RECOMMENDATIONS.md) groups the outstanding decisions into 20 questions with recommendations, suggested owners and a copy/paste reply template. All Q01–Q20 recommendations were accepted on November 24; missing workplace facts, required organizational approvals and actual verification remain outstanding.

**Current handoff — November 24, 2026:** Laboratory fixture version 25 has 151 scenarios, 41 scoped automated comparisons and 123 unperformed human-review entries. All 55 criteria are represented by scoped cases/worksheets, not verified as compliant. Earlier version/count references below are historical. The user requested that questions be held while independent development continues; unresolved decisions are recorded here rather than blocking that work.

**Updated:** November 19, 2026  
**Purpose:** Track information and decisions to resolve at work. Extension implementation progress stays in [DEVELOPMENT-PLAN.md](DEVELOPMENT-PLAN.md).

## 1. Records Retention and Archival Policy

**Status:** Unresolved — applicable policy is not yet known.

- [ ] Ask the organization's records management authority which Texas agency records schedule/classification applies to accessibility audit evidence.
- [ ] Confirm whether scan evidence, compliance reports, technical diagnostics, and working files have different requirements.
- [ ] Confirm any preservation holds or other restrictions that affect archival and deletion.
- [ ] Identify who approves the retention, archival, and deletion policy.
- [ ] Obtain the approved policy or a reference to its authoritative location.
- [ ] Record the decision below and bring the relevant requirements back to the extension plan.

**Current development decision:** Do not add automatic evidence cleanup while policy approval is outstanding. No fixed retention period or number of retained scans is assumed. Existing user-operated deletion controls are not an approved compliance retention policy.

**Decision / policy reference:** Pending.

**Contact / owner:** To identify at work.

## 2. Work-Application GitLab and AI Remediation Integration

**Status:** Future integration dependency — this workflow belongs to the work application, not the extension repository.

- [ ] Locate the work application's GitLab/AI remediation instructions and identify their owner.
- [ ] Identify which exported JSON fields the existing remediation workflow consumes.
- [ ] Confirm compatibility with schema 2.1, which omits verbatim image alternative text while retaining structural technical evidence.
- [ ] Confirm developer review and approval requirements for AI-proposed source and audit-record changes.
- [ ] Identify where the work-app workflow should record accessibility impact assessments and proposed **Needs Review** updates.
- [ ] Confirm that AI has no application-login or database-execution access.
- [ ] Share an approved workflow summary or sanitized field requirements for the extension's future integration work.

**Current development decision:** Continue extension-local assessment, fixtures, and tests independently. Do not invent work-app integration requirements or add application source metadata to browser exports.

**Workflow location / field dependencies:** Pending.

**Contact / owner:** To identify at work.

## 3. Future Secured Reporting Module

**Status:** Later-phase coordination — begin implementation after the evidence contract stabilizes.

- [ ] Identify the application owner responsible for authorizing the PHP reporting module.
- [ ] Confirm which existing authorization controls should protect imports, reports, and PDF exports.
- [ ] Confirm the approved application-side import process and who may execute database scripts.
- [ ] Confirm how audit records will remain logically separated from operational application data.
- [ ] Confirm requirements for date-specific reports, scan-run reports, historical evidence, and auditor attribution.

**Current development decision:** Keep database integration optional and outside the standalone extension. AI may propose database scripts but must not execute work-application database operations.

**Decisions / references:** Pending.

## Confirmed Decisions — No Follow-up Needed

- Full URL paths are allowed in evidence; query strings, fragments, and embedded credentials are excluded.
- The regression laboratory uses synthetic content and remains independent of the secured application.
- Auditor names are self-declared attribution, not authenticated identity; future authenticated-user mapping belongs to later integration work.
- Missing auditor names do not block scans. Unknown scan/review attribution remains unknown after a later profile is entered. Names are an explicitly disclosed personal-information exception in evidence.
- Auditors use separate browser profiles or computers. One local auditor profile is sufficient; no shared-auditor picker is planned. IDs identify local profiles, not authenticated people across computers.
- Auditor IDs remain installation-specific when moving computers/profiles. Any later mapping of those IDs to the same person belongs to the secured work application; no profile export/import is required.
- Applicability suggestions require auditor confirmation. An observed absence of native media is only a bounded hint; script-driven content, hidden states and complete-process requirements still require review.

## Representative Application Performance — When Available

- [ ] Compare small, medium and large application pages with the [synthetic performance baseline](PERFORMANCE-BASELINE.md).
- [ ] Include an image/gradient contrast case, a modal/tab state and an actual selected-folder save.
- [ ] Record only sizes, timings, scope and sanitized diagnostic outcomes; do not copy application content or credentials into this repository.

**Current development decision:** Synthetic performance measurement does not require access to the secured application. Application-specific timings remain a workplace validation task.

## NVDA Manual Laboratory Verification — At Work

**Status:** Not performed. User selected NVDA with Chrome or Edge and will perform the human checks at work.

- [ ] Review the four multimedia cases introduced in fixture version 6: listen to the synthetic audio, assess caption accuracy and timing, interpret the subtitles example, and confirm the silent clip's criterion-specific non-applicability. Caption-track presence alone does not complete these reviews.
- [ ] Review the four keyboard-focus cases introduced in fixture version 7: Tab from the start button, visually compare suppressed/visible indicators and covered/uncovered controls, then verify forward/reverse navigation to recovery controls. Record actual visual observations; NVDA speech alone cannot establish them.
- [ ] Review timing examples: start explicitly, assess the immediate warning and ten available extensions, observe expiry, and reset. Fake-clock tests do not establish human warning perception.
- [ ] Complete both two-page synthetic processes and assess repeated entry versus auto-population. No essential, security or invalid-data exception is claimed in these examples.
- [ ] Read the opt-in keyboard-trap warning before activating it. Use only a few navigation steps, then recover through browser Reload (Ctrl+R) or pointer Reset. Compare with the normally escapable group. The version 9 blank template contains 28 unperformed review entries across all categories.

- [ ] Start the local laboratory with `npm run lab`; open http://127.0.0.1:4178/laboratory/.
- [ ] Read the [NVDA manual protocol](laboratory/manual-nvda.html) and copy [the blank review template](laboratory/manual-record-template.json) into a new results file.
- [ ] Record actual Windows, NVDA, browser and scanner versions, keyboard layout, relevant NVDA settings, fixture version, review time and reviewer attribution. Record Chrome and Edge trials separately when testing both.
- [ ] Test unannounced and announced status updates. Record actual speech and whether focus stays on the trigger; do not infer spoken output from the DOM alone.
- [ ] Test the managed dialog: initial field focus, announced name/role, forward and reverse navigation, Escape/Close, and return focus.
- [ ] Test the missing-focus dialog and record the observed failure. Close or reload to reset; do not create a keyboard trap.
- [ ] Test the native button with Enter and Space, and the pointer-only negative example with sequential keyboard navigation.
- [ ] Fill only observations from performed checks; leave other statuses not-tested. Record unexpected behavior and uncertainty rather than changing expected outcomes to match.
- [ ] Bring back the sanitized manual results. Do not mark an automated laboratory run as a completed NVDA review.

**Current development decision:** Browser-only tests verify fixture DOM, focus, actions and measured candidates. Human evaluations remain unperformed. The dashboard does not yet import or certify manual-review records; retain the completed copy separately.

**Current fixture version:** Version 5 has ten dedicated human-evaluation cases and four additional automated review-candidate cases in the blank review template. Use the latest template, recording the actual fixture version; do not relabel a previously performed review as a new-version review.

- [ ] Review the fixed-width and wrapping reflow examples at their declared 320 CSS-pixel width. Record any lost text/functionality and two-dimensional scrolling, not just an overflow count.
- [ ] Keep actual browser zoom/page-state testing and applicable layout exceptions explicit. A 320-pixel geometry assertion is not a blanket reflow certification.
- [ ] Review both form-validation examples: error identification, correction guidance, field/error association and actual NVDA announcement behavior when testing resumes.
- [ ] Review text-spacing, generic image-description and gradient candidates visually/contextually. A matched scanner candidate count does not complete human evaluation.
- [ ] Review the version 10 graphical-control contrast pair and image buttons. Check functional alternatives, meaningful visual cues and relevant control states separately. The two named graphical buttons deliberately differ in visual contrast; passing a name rule does not complete that review. The blank template now contains 30 unperformed records.

### Real NVDA Automation Pilot

- [ ] Identify the Windows workstation or runner where Guidepup/NVDA automation may run with a visible interactive browser.
- [ ] Confirm the actual NVDA and Chrome/Edge versions to exercise; keep each environment's evidence separate.
- [ ] Follow the [official Guidepup machine setup](https://www.guidepup.dev/docs/guides/machine-setup) for machine configuration and compatible screen-reader assets after project dependencies are installed.
- [ ] Run the future opt-in NVDA pilot and retain actual speech-output evidence and setup/runtime failures.
- [ ] Reclassify individual outstanding checks only after the real screen-reader assertions succeed. Keep contextual human assessments separate.

**Status:** Workplace pilot remains planned. The local development computer now passes three real-NVDA Chrome tests; the default browser-only results still do not include NVDA. Workplace setup and human observations remain unperformed.

**Local-computer update — November 20:** User resumed testing. Three real-NVDA tests passed twice: heading navigation, live-status announcement and managed-dialog speech/focus/native closing. The relay was verified loopback-only and stopped after testing. NVDA 2026.3 and Chrome 157 are verified locally; Edge and negative announcement cases remain open. See [NVDA-SETUP.md](NVDA-SETUP.md). This does not complete workplace setup or human review.

## Resolution Log

When an item is resolved, record the date, decision, approved reference, and affected plan section. Avoid copying credentials, sensitive application data, or confidential source material into this file.

| Date | Item | Decision / approved reference | Plan update needed |
|---|---|---|---|
| November 19, 2026 | Initial handoff | Work-app workflow is external; retention policy is unknown. | Keep these dependencies open; continue independent extension work. |

## Audit Evidence Git Repository

**November 21 decision:** Developers use separate local Git checkouts and merge through Git.

- [ ] Each user chooses the repository/directory where their audit JSON and `access-lens-history` archives will be tracked; no fixed location is required by the extension.
- [ ] Use Settings → Git collaboration setup → Download Git merge rules, then apply the rules in the chosen evidence directory before concurrent evidence changes, preserving existing .gitattributes rules.
- [ ] Confirm the work application's merge review/ownership policy and follow the archival/conflict-resolution steps in `EVIDENCE-COLLABORATION.md`.

The extension repository currently ignores `scans/`; that policy has not been changed. Synthetic Git merge tests preserve both developers' immutable evidence and require explicit resolution of current-report conflicts.

## Reporting Database Platform

- [ ] Confirm the database engine/version used by the secured PHP application before drafting engine-specific migrations/import SQL.
- [ ] Review REPORTING-DATA-MODEL.md against the application schema and existing authorization/module entry points.

The extension's compact bundle inspection is read-only. Database imports and SQL execution are not performed by that feature. Proposed scripts remain subject to developer review; no work database has been changed.

**Scope clarification — November 21:** Database engine/version, SQL implementation, application authorization and integration details are work-side tasks only. The extension must remain database-independent; these questions must not block extension development or require end-user database configuration.

## Physical gesture and motion verification

**November 22 decision:** Build desktop simulations first; physical-device verification is deferred. No device or sensor behavior is verified by the browser simulation lane.

- [ ] Select actual touch-capable hardware and browser versions when physical testing is scheduled; record each environment separately.
- [ ] Evaluate pointer-gesture examples with actual touch input, alternatives, cancellation and relevant exceptions.
- [ ] Define and test a real sensor adapter and permission flow before evaluating motion actuation on hardware. The current laboratory intentionally ignores real sensor events and only injects synthetic events.
- [ ] Verify equivalent controls and disabling responses on actual devices, retaining uncertainty and unperformed checks. Keep simulator instrumentation distinct from the evaluated UI.

## Optional control discovery: native browser checks

- [ ] Reload the packaged extension and refresh an approved test page in Chrome; start Additional checks → Discover additional controls and observe the native debugging banner. Repeat separately in Edge.
- [ ] Verify canceling from the browser banner, closing the inspector, navigating and having DevTools already attached produce clear interrupted/unavailable behavior.
- [ ] Confirm no overlap with an active keyboard test, normal scans stay passive, and exported findings contain structural locators/boolean hints without handler/source metadata.

Automated Chrome CDP tests exercise discovery and the inspector through a mocked extension API boundary. They do not certify native banner/permission UI or Edge compatibility.

## Review-conflict dialog with NVDA

- [ ] Verify the new-confirmation dialog in NVDA with Chrome and Edge separately: announced title/subject, both source decisions, labelled status choice and applicability checkbox, keyboard traversal, Escape cancellation and return focus.
- [ ] Observe success, changed-context and failed-preservation messages; keep unperformed trials not-tested.

Browser DOM/keyboard/focus tests and a rendered screenshot cover the synthetic dialog. They are not actual NVDA speech or human usability evidence.

## Conflict-aware restored-review notices

- [ ] With NVDA and Chrome/Edge, check the collapsed Review conflicts summary, expanded prior-status notice and read-only site report disclosure. Confirm that newer decisions/runs clear only the applicable warning, while omitted/truncated conflicts stay explicit.

The browser-only regressions verify rendering, focus/recovery behavior and source preservation. The four earlier real-NVDA fixture checks do not certify this new inspector notice or report usability.


## Page-title and bypass laboratory checks (fixture version 17)

- [ ] With NVDA in Chrome and Edge separately, report titles for missing, descriptive and misleading examples. Compare each with the rendered task; do not treat nonempty title metadata as contextual correctness.
- [ ] Compare titles before/after the explicit booking-view switch in updated and stale examples; Reset and repeat. Record actual speech and title behavior, not inferred output.
- [ ] On both working-skip pages, verify the first focused link, visible focus, activation destination and next tab stop. Compare the broken destination and missing-mechanism cases; record the bundled engine's misleading bypass pass separately from human findings.
- [ ] On the headings/landmarks pair, verify supported NVDA bypass navigation without a skip link. These observations are unperformed. Use the version-17 blank manual template; older native pilot results remain historical.

- [ ] On fixture version 18, verify the new fragment-navigation review candidate for the broken skip link. Review actual keyboard/NVDA behavior and alternative mechanisms separately; a missing target in the sampled state is not an automatic WCAG failure. No fragment strings or link labels belong in exported technical evidence.


## Separate embedded-frame audits

- [ ] Where an embedded document can be opened independently, audit its relevant states separately. Check embedded layout, focus, keyboard entry/exit and parent interactions in context as well; standalone results do not verify these conditions.
- [ ] Identify manual scope gaps for srcdoc, sandboxed, inaccessible and otherwise unopenable frames. Record uncertainty rather than treating excluded content as verified. The parent warning remains even after an explicit full-page scope decision.


## Hover/focus help (fixture version 19)

- [ ] With NVDA in Chrome and Edge separately, compare tooltip descriptions, dismissal without focus/pointer movement, pointer transfer and continued visibility. Include magnification/large-pointer review where applicable.
- [ ] Confirm the deliberately non-dismissible popup actually obscures meaningful route instructions and does not qualify for the input-error/non-obscuring exceptions. Treat Reset as laboratory instrumentation.
- [ ] Observe expiry while focus/hover stays active, and independently determine applicability of static help. All five human records remain unperformed; clock-controlled browser checks are not speech or human evaluation evidence.


## Passive and active tooltip review (fixture version 20)

- [ ] Verify declared tooltip/trigger candidates and native Begin/Stop/banner behavior in Chrome and Edge. Confirm no active input occurs during passive scans or preparation.
- [ ] With actual NVDA, assess tooltip descriptions and control announcements, endpoint interpretation and the inspector workflow. Check real magnification/large-pointer conditions separately. The native Chrome regressions do not verify speech or whole-criterion conformance.
- [ ] Review script-driven effects in an approved test state. Focus/scroll restoration cannot undo application handlers; choose a single expected trigger and keep other input out of the run. Preserve incomplete-run uncertainty and restore evidence access if checkpoint recovery is blocked.


### Per-trigger tooltip verification — unperformed

- [ ] In Chrome and Edge, test two declared tooltip triggers in the same scan, then retest one; verify both current cards, independent timestamps and the original attempts in history.
- [ ] Save/reopen the evidence folder and exported JSON/HTML; verify the same per-trigger results without importing an older scan into the current scan.
- [ ] Verify selection, preparation, Begin/Stop and multi-trigger result announcements with NVDA; automated browser checks do not substitute for this review.


### Explicit custom-pair usability — unperformed

- [ ] With NVDA and Chrome/Edge, choose/filter trigger and hidden popup paths, verify confirmation, Escape/cancel focus return, and Prepare/Begin/Stop instructions.
- [ ] Verify paths-only identification is usable on representative pages, including the 200-match filter notice and 5,000-element traversal limit.
- [ ] Confirm exported historical/site reports identify auditor-selected pairs without suggesting inferred relationships or WCAG approval.
- [ ] Test custom popovers whose nodes are created or replaced during interaction manually; they remain outside the current stable-node probe.


### Historical pair suggestions — unperformed usability checks

- [ ] With NVDA/Chrome and NVDA/Edge, verify historical suggestion labels, unavailable choices and scope notices. Confirm loading a suggestion leaves confirmation unchecked and Prepare/Begin separate.
- [ ] Verify path-only suggestions remain understandable after DOM/application changes; a matching path can refer to different content.
- [ ] Verify local-only and explicit selected-folder archive searches, including missing permissions/folders and partial archive results. Confirm current scan observations and reviews remain unchanged until a new test/review is performed.


## Laboratory version 21: sensory, orientation and context changes

All ten version-21 human evaluations remain not-tested; they are included in the current version-22, 77-entry manual template.

- [ ] With NVDA/Chrome and NVDA/Edge, compare shape-only instructions with named controls and actual route actions; assess non-applicability only inside the passive specimen.
- [ ] Verify focus-only versus requested dialog opening, actual speech, Escape/Close return, and Reset/reload recovery.
- [ ] Compare unadvised checkbox context changes, explicit Apply and advance advice. Evaluate the warning before use and record actual focus/context; programmatic linkage alone is not a verdict.
- [ ] Record the approved physical mobile device/browser matrix for orientation testing; it is not yet standardized. Test portrait/landscape operation and retained task state on those devices, distinguishing author restrictions from user/system orientation settings. Desktop CSS viewport checks are simulations only.


## Laboratory version 22: meaningful sequence and use of color

- [ ] Compare actual NVDA browse reading with visual/source order in the dependent instruction pair. Verify independent cards permit more than one meaningful relative order.
- [ ] Review color-only route statuses and visible status alternatives without relying on hue. Treat the ARIA-only example as a separate visual gap; spoken status does not supply a visible alternative.
- [ ] Scope non-applicability only to the independent-card relationship or decorative borders; all seven new manual records remain not-tested.


## Consolidated remaining human/workplace work — November 24

- [ ] Perform and record actual NVDA/Chrome and NVDA/Edge human reviews in the version-25 manual template; 123 entries remain not-tested. Four automated real-NVDA assertions passed in Chrome and four in Edge on November 24, but do not complete human evaluation.
- [ ] Confirm the physical device/browser matrix for orientation/reflow, real 200% browser resizing, magnification, voice-input and actual password-manager checks. Keep the device matrix unresolved until an approved target is supplied.
- [ ] Review full media meaning, speech/visual description/caption synchronization, actual audibility and browser autoplay policy, and real live caption-service behavior. Generated local streams are controlled simulations.
- [ ] Obtain qualified analysis of actual rendered flashing media when needed. Existing worksheets render no flashing stimulus and implement no general/red-flash classifier.
- [ ] Review licensing/public-distribution requirements for optional synthetic voice/media assets before any publication; the extension build excludes the laboratory.
- [ ] Resolve the existing agency records classification, approved archival/deletion policy, authorized application workflow/JSON field requirements, reporting owner, database platform and authorization integration. Those details remain external to this standalone extension.
- [ ] Measure representative secured-application scans and actual selected-folder permission/save latency at work. Synthetic pipeline and pixel benchmarks have been refreshed; no production speed guarantee is inferred.

No automatic retention cleanup, application database execution, source-change AI integration or public deployment was enabled. Original audit evidence and earlier human/automated records remain separate.


## Public release owner decisions — held for later

- [ ] Review the allowlisted ZIP and checksum from `npm run package`; approve the supported/tested scope and plain-language privacy/permission disclosure.
- [ ] Supply the publisher/store destination and approve listing text, screenshots/icons and applicable license/publication requirements. No upload, signing, deployment or store submission has occurred.
- [ ] Keep real application and human-review claims limited to actual evidence. The four-per-browser automated NVDA runs do not complete the 123 human records.


## Recommendation acceptance — November 24, 2026

The user accepted all Q01–Q20 recommendations in [the decision worksheet](REMAINING-QUESTIONS-AND-RECOMMENDATIONS.md). Treat the recommended approaches as selected preferences; do not repeat those design questions. Continue independent work where prerequisites are available. Missing organizational facts, policy approvals, named owners, environments and actual human verification remain outstanding; acceptance does not authorize external messaging, publication, application access or database execution. Automatic retention cleanup remains disabled, and unperformed reviews remain not-tested.


## Closeout progress — November 24, 2026

Added the read-only human-review validator and [its guide](MANUAL-REVIEW-VALIDATION.md): four focused tests passed; blank template validation reports 123 not-tested, zero passes and no verified human results. Manifest validation still reports 151 cases/55 criteria. No human evidence was fabricated or rewritten. Reconciled seven completed/scoped tracker entries (manual retention, implemented scanner regression validation, compact payload deduplication and four extension-side reporting contract requirements); external deployment and complete enumeration remain open. See [the closeout checklist](PLAN-CLOSEOUT.md) for actual human/environment requirements, workplace dependencies and deliberately bounded engineering scope. The previous 533-test combined run remains separate from these four new tests; no new full-suite total is claimed. Recommendations are accepted; missing facts and organizational authorization remain required for dependent work.
