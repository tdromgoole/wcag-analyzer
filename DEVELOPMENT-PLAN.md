# Accessibility Scanner — Development Plan

**Target:** WCAG 2.2 Level AA (55 applicable success criteria to account for)  
**Scope:** Browser extension, AI remediation integration, audit evidence, and future compliance reporting  
**Approach:** Preserve existing functionality, improve automation, and architect for long-term reporting.

## Progress Tracking

**Recorded:** November 19, 2026  
**Status:** In progress; checked items have supporting implementation or verification evidence in the progress log.

This file is the primary progress tracker for Phases 0–5, including Phase 0A, the regression test laboratory immediately after Phase 0. Check an item only after implementation and relevant validation are complete. Record evidence, decisions, and blockers in the progress log.

The [Phase 0 architecture and compliance evidence supplement](PHASE-0-PLAN.md) retains the additional shared-contract, privacy, retention, and reporting requirements. Its implementation sections map to the phases here; they do not require all later-phase work to be completed during initial discovery. Establish the shared data contract before evidence-format changes, and stabilize it before building the database importer and PHP reporting module.

**Foundational requirement:** Evaluate every extension change for compatibility with immediate accessibility scanning and future historical compliance reporting.

**Workplace dependencies:** Track records-policy questions and work-application integration decisions in [WORK-FOLLOW-UPS.md](WORK-FOLLOW-UPS.md). Resolve those at work and record approved outcomes here when they affect implementation.

## Current checkpoint — November 24, 2026

- Laboratory: 151 scenarios, all 55 criteria linked to scoped cases/worksheets, 41 automatic comparisons and 123 unperformed human entries. This is representation, not exhaustive coverage or certification.
- Verification: the final combined 533-test browser/CLI/package run passed. Optional 10/100-group stress checks also passed separately.
- Real NVDA: four synthetic assertions passed in Chrome and four in Edge, in separate recorded runs at rate 30. Human evaluations remain unchanged.
- Architecture/evidence: shared contract, history/compact preservation, auditor attribution, read-only Node preflight and strict release packaging are implemented; synthetic pipeline/pixel benchmarks are refreshed.
- Remaining dependencies: work-app/AI/PHP/database authorization and field agreement, agency retention policy, actual application measurements, human/device/media-quality review and publication decisions. Questions are held in WORK-FOLLOW-UPS.md; unavailable external-system details have not been guessed.

## Core Architectural Requirements

1. The extension remains a standalone JavaScript scanner with no embedded AI. TypeScript migration is tracked separately and does not block the current plan (user decision, November 19, 2026).
2. No user content, application data, or sensitive information may be collected or exported.
3. JSON exports contain only approved technical accessibility findings, element identifiers, structural paths, and diagnostic evidence.
4. AI may inspect authorized application source code and sanitized JSON, but cannot log into the application, access its database, or execute database scripts.
5. Developers must review and approve AI-generated changes before execution.
6. Existing JSON exports remain compatible with AI remediation.
7. The extension and future database-backed reporting system must be architected together, even though they will be implemented separately.
8. Every applicable WCAG criterion must have an explicit evaluation outcome. An absence of detected violations does not establish compliance.

---

## Phase 0 — Existing Functionality and Architecture Verification

**Goal:** Understand and verify the current implementation before changing it.

### 0.1 JSON Storage and History

- [x] Inspect existing JSON exports and measure actual file sizes.
- [x] Determine whether scan history is already preserved.
- [x] Verify original failures remain available after rescanning. **Folder and browser-download workflows verified:** the previous disk snapshot is retained before replacement, and download-mode history survives later scans and reloads. Failed preservation blocks replacement/download authorization. Independent-writer guarantees remain outside this verification.
- [x] Verify saved manual-review decisions are restored correctly.
- [x] Preserve historical results if the existing implementation overwrites them. **Implemented:** scan/review snapshots in folder and browser-download modes, original disk failures, merged reviews, stable scan/event IDs, portable evidence-event ledger, reload restoration, and verified explicit archival. Preservation failures block saves/download authorization visibly. Later-phase auditor/source-change/remediation events remain separate tasks; no prior overwritten history can be reconstructed.
- [x] Identify duplicated or unnecessary diagnostic information. **Measured:** formatting and repeated targets; no evidence removed. See [storage assessment](EVIDENCE-STORAGE-DESIGN.md).
- [x] Distinguish AI remediation data, diagnostic data, and compliance evidence. See the storage assessment's evidence responsibilities.
- [x] Evaluate whether separate detailed JSON and lightweight per-page history files would improve storage efficiency. **Direction:** immutable technical payloads plus compact events; current snapshot retained for compatibility.
- [x] Keep JSON unless measurements justify another storage approach. **Decision:** retain JSON; current measurements do not justify migration.

### 0.2 Sitemap Integrity

- [x] Verify the sitemap updates automatically after scans and manual reviews.
- [x] Confirm pages cannot receive Pass while applicable failures or outstanding evaluations remain.
- [x] Verify rescans correctly update the current page status. Existing UI tests and the new older-completion regression passed.
- [x] Confirm historical evidence remains available after status changes. Mutable summaries retain historical dates; original scan/review snapshots are preserved separately.
- [x] Verify sitemap data can be reconstructed from underlying scan records where practical. [Assessment](SITEMAP-EVIDENCE-ASSESSMENT.md) distinguishes reconstructible scan-derived status from unavailable discovery/attempt history; no rebuild command claimed.
- [x] Preserve existing status names and behavior unless defects are identified. No status names or behaviors changed during this assessment.

### 0.3 Security and Privacy

- [ ] Verify that DOM scanning never captures page text, form values, or user-generated content.
  **Clarification:** analysis necessarily reads content transiently. [Privacy assessment](PRIVACY-ASSESSMENT.md) verifies the supported persisted/exported boundary and implemented legacy normalization. The literal no-transient-read wording cannot be claimed; imported prose/identity claims are not authenticated.
- [x] Inspect identifiers, classes, attributes, DOM paths, and logs for potential sensitive-data exposure. New evidence tested with private sentinels; raw worker exception logging removed. Legacy input gap documented.
- [x] Confirm exported JSON contains only approved technical information. Supported generated exports and normalized legacy copies pass allowlist/sentinel tests, including offline preflight; original hostile/unsupported evidence is rejected and remains unchanged. This is not authentication of imported prose.
- [x] Verify that no scan data is transmitted to external services. First-party source inspection and controlled network regressions found no scan upload/AI/telemetry endpoint. Host-page network activity and deliberate user navigation are outside this statement.
- [x] Confirm temporary storage and debugging mechanisms follow the same privacy requirements. Supported queue/staging/compact recovery and constrained debugger records passed privacy/sender/cancellation tests. Necessary transient DOM/pixel processing stays local; this is not certification of unrelated browser/application diagnostics.
- [x] Preserve the extension's no-AI architecture. No AI service or telemetry upload endpoint found in first-party scanner paths.
- [x] Preserve the developer-controlled AI remediation workflow. Extension code proposes technical guidance; work-app source/database remediation remains external and developer controlled.

### 0.4 AI Remediation Compatibility

- [ ] Identify every JSON field used by the existing AI remediation process.
- [x] Preserve file paths, selectors, element ancestry, rule identifiers, and actionable findings. User clarified page URL paths and structural DOM locators only; application source filenames stay outside extension evidence.
- [x] Verify nested elements without IDs or classes can be reliably located. Fixed nested axe shadow-target traversal; identifier-free ancestry and real inspector selection regression passed.
- [x] Confirm that historical selectors are treated as snapshots rather than permanent identifiers. DOM-move regression verifies changed current locators and preserved old snapshots.
- [x] Version the JSON schema before introducing breaking changes. Schema 2.1 and legacy-reader/normalization behavior documented in the shared contract.
- [x] Ensure storage optimization does not remove information required for AI remediation. Full supported technical snapshots remain; no diagnostic compaction performed. Intentional alternative-text privacy removal is versioned separately.

### 0.5 Performance Baseline

- [x] Measure scan duration across small, medium, and large pages. [Synthetic baseline](PERFORMANCE-BASELINE.md) covers 95/615/2,415 elements; screenshot/media and application timings remain separate.
- [x] Identify bottlenecks in the contrast engine and other scanners. Controlled November 24 stage measurements identify engine and normalization/hash/IndexedDB preservation as the dominant large-page stages; supplemental export cost is isolated. Rendered-pixel runs retain identical diagnostics. Production profiles and selected-folder permission latency remain separate work follow-ups.
- [x] Measure JSON serialization and file-writing overhead. Synthetic serialization/local preservation and Node disk-write timings recorded; browser File System Access API latency remains unmeasured.
- [x] Establish a baseline before optimizing. No scan-performance optimization applied; synthetic scope and limitations documented.
- [x] Avoid introducing IndexedDB or SQLite without demonstrated benefit. Existing IndexedDB retained; no new storage engine introduced.

---

## Phase 0A — WCAG 2.2 AA Regression Test Laboratory

**Goal:** Build a standalone, controlled test site with known expected outcomes before expanding scanner automation. Keep it independent of the secured application and its data. Phase 0A follows Phase 0; existing phase numbers remain stable.

### 0A.1 Structure and Existing Test Inventory

- [x] Inventory existing Playwright tests and synthetic fixtures; reuse proven scenarios rather than duplicating them. [Inventory](LABORATORY-INVENTORY.md) informed the first image/contrast/ARIA/form fixtures.
- [x] Measure the current automated rule/check coverage; do not assume the quoted estimate of roughly nine rules describes the implementation. **Baseline:** 70 selected axe rules, 55 catalogued criteria; see [laboratory inventory](LABORATORY-INVENTORY.md). Complete per-scenario coverage remains open.
- [x] Create a local index page linking to isolated test pages by category. See [laboratory guide](laboratory/README.md).
- [x] Organize scenarios around all 55 catalogued WCAG 2.2 A/AA criteria, documenting unsupported and manual-only coverage explicitly. Coverage index now links all 55 criteria as partial/manual-only (fixture version 25), including explicit simulations and non-rendering flashing worksheets; no complete criterion coverage is claimed.
- [x] Keep individual scenarios isolated so intentional failures do not contaminate unrelated expectations. Each manifest scenario has a separate route or process and target-scoped assertions.
- [x] Add an optional combined stress-test page separately from deterministic regression fixtures. Local generator and separate 10/100-group test lane are implemented; no additional criterion coverage is claimed.
- [x] Use synthetic content and local assets only; require no secured-application login, database, application source, or sensitive data.

### 0A.2 Scenario Categories

| Category | Deliberate failures and review scenarios |
|---|---|
| Contrast | Low-contrast text, gradients, image buttons, antialiased text, and white text over a charcoal image overlay |
| Images | Missing alternatives and incorrect decorative-image handling; contextual alternative quality requires human judgment |
| Forms | Missing labels, incorrect error associations, and missing instructions |
| ARIA | Invalid roles, missing names, and incorrect relationships |
| Keyboard | Inaccessible controls, keyboard traps, and incorrect tab order |
| Focus | Hidden indicators, obscured focus, and focus-order problems |
| Navigation | Missing or inappropriate headings, broken landmarks, and ambiguous links |
| Tables | Missing headers and incorrect header associations |
| Modals | Inaccessible dialogs and missing entry/return focus management |
| Dynamic content | Status updates without appropriate announcements |
| Multimedia | Missing captions, transcripts, and audio descriptions where required |
| Responsive | Text clipping, reflow failures, and insufficient pointer target sizes |

### 0A.3 Expected Outcomes and Machine-Readable Manifest

- [ ] Provide Fail, Pass, and Not Applicable scenarios wherever each is meaningful; include Needs Manual Review cases for human judgment and unsupported measurements. **Representative foundation implemented:** 151 cases link all 55 criteria. Real flashing analysis, actual live caption quality, physical-device behavior and full combinations/exceptions remain open; simulations/worksheets are not rendered failures or exhaustive coverage.
- [x] Separate the scenario's known accessibility condition from the expected scanner response. A known failure may require manual review when automation cannot establish it.
- [x] Define a versioned manifest with stable test ID, category, criterion IDs, fixture URL/state, expected condition, expected scanner outcome, relevant rule/check IDs, expected finding counts, and evaluation method.
- [x] Scope counts to the intended rule and target; account explicitly for unrelated baseline findings rather than assuming one total violation per scenario.
- [x] Include interaction steps, viewport, timing conditions, applicable exceptions, and manual instructions where needed. Implemented cases have scoped manifest/manual instructions and independent browser behavior checks. Actual human environment selections remain in work follow-ups.
- [x] Record reasons for Not Applicable expectations. Absence of findings must not be interpreted as non-applicability or a whole-criterion pass.
- [x] Identify unsupported scenarios and coverage gaps explicitly; prevent silent skips from appearing as passes.
- [ ] Review fixture correctness independently of scanner output; do not change expectations merely to match current behavior. **Partial:** independent DOM, accessibility-tree, keyboard, state, geometry, decoded-media and source checks cover the implemented fixtures. Human semantic/perceptual/speech/media-quality review remains unperformed.

### 0A.4 Interactive Dashboard

- [x] Display cases with filters for All, Fail, Pass, Needs Manual Review, and Not Applicable.
- [x] Show each case's description, criteria, expected outcome, and expected findings.
- [x] Display actual results only after a recorded test run; label illustrative or unrun cases clearly.
- [x] Compare expected and actual results, highlighting missed failures, false positives, and unexpected review outcomes. Imported comparisons are recomputed against current scoped expectations.
- [x] Associate actual results with run time, scanner version, and evaluated state so stale results are visible. Version mismatches are flagged; matching versions still do not establish freshness.
- [x] Make the dashboard itself keyboard accessible and keep deliberate failures on their fixture pages. Automated A/AA scan and desktop/mobile layout checks passed; no screen-reader usability certification implied.

### 0A.5 Interaction and Manual Scenarios

- [x] Add JavaScript-driven states for dialogs, dynamic updates, form errors, and focus management. Positive/negative fixtures and independent DOM/focus/action checks are implemented; human verification remains separate.
- [x] Add timing, multimedia, responsive, and multi-page/process scenarios where static HTML is insufficient. Initial pairs are implemented; broader criterion coverage remains open.
- [x] Provide human evaluation instructions and expected evidence for screen-reader, contextual, and other manual checks. Per-case instructions, blank records and a shared protocol cover existing scenarios; evaluations remain unperformed.
- [x] Make deliberate keyboard traps and disruptive scenarios opt-in, isolated, and resettable, with a clear recovery path. Trap activation is explicit; browser Reload/pointer Reset recover it. Auto-updating information begins when its isolated fixture is opened. Autoplay specimens are bounded to one quiet 4.2-second tone and headless output is muted; browser policy/audibility and missing author controls remain explicit manual conditions.
- [x] Preserve unsupported gradients as manual review unless the scanner can reliably evaluate the specific scenario. No-capture, mixed and unsupported effects retain review; bounded screenshot-enabled static cases are separately verified.

### 0A.6 Playwright Regression Integration

- [x] Validate manifest structure, unique IDs, criterion references, and fixture availability.
- [x] Connect the manifest to the existing Playwright suite and run the real scanner/export pipeline against controlled fixtures.
- [x] Assert expected failures, passing element checks, manual-review outcomes, and reliable non-applicability separately.
- [x] Verify fixture exports comply with the shared evidence/privacy contract. Generated exports pass the current normalization boundary; this is not arbitrary-import schema certification.
- [x] Produce machine-readable run results for dashboard comparison and future GitLab integration. Reporter writes test-results/laboratory-run.json.
- [x] Establish a repeatable laboratory baseline before expanding automation in Phase 2. Initial 13-case baseline has 12 matched scanner expectations and one manual-outstanding evaluation.
- [x] Require representative laboratory regression checks for scanner accuracy or performance changes. Documented in laboratory guide and included in npm test.

### 0A.7 Real NVDA Automation with Guidepup

**Direction:** Use real NVDA automation to expand observable screen-reader regression coverage. Separate local Chrome/Edge projects now verify four scoped real-NVDA assertions per browser; the default browser-only suite stays independent. Human review records remain unperformed, and untested environments/cases remain open.

- [x] Add optional development dependencies for `@guidepup/guidepup` and `@guidepup/playwright`, retaining JavaScript. Pinned versions and setup state are recorded in [NVDA-SETUP.md](NVDA-SETUP.md).
- [x] Create a separate opt-in Windows test configuration using Guidepup's headed, serial Playwright configuration; keep the existing headless suite available independently.
- [x] Verify the installed Guidepup release's NVDA assets and browser support before selecting the exact Chrome/Edge test matrix. Local NVDA 2026.3 / Chrome 157 and Edge 158 each passed four scoped real-reader assertions on November 24. Human review and broader browser/device coverage remain separate.
- [x] Configure the selected Windows test machine and install its supported NVDA assets using the official Guidepup setup workflow. Dedicated local portable profile and loopback relay verified; workplace setup stays separate.
- [x] Pilot a positive announced-status fixture, navigation/control naming, and dialog entry/return behavior using actual NVDA control and spoken-output observations. Three tests passed in two consecutive complete runs on November 20.
- [x] Add negative regressions with bounded observation windows; an absence-of-announcement assertion must distinguish missing speech from failed capture, focus or NVDA startup. **Verified November 23:** actual NVDA announced/unannounced/announced sequence passed with speaking positive controls, full post-activation capture windows, native PID/title and spoken-title checks, sampled focus and post-capture speech probes. Scope is the recorded synthetic window; human review remains separate.
- [x] Use bounded navigation and explicit readiness checks rather than unbounded loops or guessed delays. Exact spoken window title, loopback/binary checks and bounded heading/Escape navigation are enforced.
- [x] Retain speech output, assertions, browser/NVDA/Guidepup versions, fixture state, run timestamps and failure diagnostics as clearly labeled automated screen-reader evidence. Only matching synthetic speech snippets are retained; desktop speech is excluded.
- [x] Separate browser DOM/focus results, real-NVDA automated results, and human review in reports. NVDA Playwright JSON/attachments remain separate from laboratory-run imports and human templates.
- [x] Leave existing evaluations outstanding until actual NVDA runs succeed; do not relabel prepared tests, skipped runs or virtual-screen-reader results as real NVDA verification. Only the three executed assertions are verified; earlier failed runs and human review records are unchanged.
- [x] Retain human review for contextual meaning, usability and behaviors not covered by the automated assertions. Workplace checklist and blank records remain open.

**References:** [Guidepup NVDA testing](https://www.guidepup.dev/docs/screen-reader-testing/testing-nvda), [Playwright integration](https://github.com/guidepup/guidepup-playwright), [machine setup](https://www.guidepup.dev/docs/guides/machine-setup).

**Acceptance criteria:** Isolated fixtures and a validated manifest provide reproducible expected-versus-actual checks. Existing tests continue to pass. Every criterion has a documented coverage disposition, including manual-only or unsupported cases; the laboratory does not claim exhaustive WCAG coverage or certify conformance.

---

## Phase 1 — User Interface and Scan Performance

**Goal:** Make the extension faster and show developers only what requires attention.

### 1.1 Results Filtering

- [x] Add a **Needs Attention / Show All** toggle.
- [x] Default to Needs Attention.
- [x] Hide informational findings that require no action. Informational inventories and passing checks are hidden; detected issues, incomplete results and explicit review candidates remain available.
- [x] Apply consistent filtering across all tabs, including ARIA. Findings categories and their Details/Reference/Order/Structure views share the filter. Task, checklist, history and reporting views retain their necessary context.
- [x] Keep all findings available through Show All. Totals remain unfiltered; filtered keyboard order retains original sequence numbers.
- [x] Ensure filtering never deletes or changes underlying evidence. Exact exported JSON equality is verified before/after filter changes; all criterion, general and scope review controls remain available.

### 1.2 Performance Improvements

- [x] Optimize repeated DOM traversal. Export-local sibling/ancestry caches reduce repeated traversal; further pipeline work remains possible.
- [x] Investigate caching reusable scan calculations. Per-element technical evidence is reused within one synchronous export and discarded before the next. [Before/after measurements](PERFORMANCE-BASELINE.md) and freshness tests cover the initial optimization.
- [x] Reduce unnecessary pixel analysis where safe. Exact numeric color keys avoid repeated per-pixel string allocations while retaining all sampled pixels, thresholds, edge/interior counts and histogram diagnostics. Equivalent rendered evidence and a single-failing-pixel regression verify the change.
- [x] Avoid redundant checks of the same elements. Inventory snapshots reuse per-element metadata/locators and per-parent sibling positions; export snapshots also reuse technical evidence. Distinct WCAG rule evaluations remain intact. Fresh-snapshot and shadow-sibling correctness regressions cover the reuse boundary.
- [x] Improve responsiveness during long-running scans. Cooperative cancellation is reachable through the browser toolbar while measurement hides the panel, and through Cancel scan while visible. It retains completed evidence, records only an interrupted attempt, and restores page/lock state at safe boundaries; the current axe operation is not forcibly terminated.
- [x] Preserve scan accuracy when optimizing. Current export optimization retains equivalent complete evidence and passes all 181 browser regressions; future optimizations require the same checks.

**Current baseline:** Approximately 2–10 seconds per scan, depending on page size.

---

## Phase 2 — WCAG Automation and Applicability

**Goal:** Reduce unnecessary manual checks while maintaining defensible results.

### 2.1 Automatic Applicability Detection

**Confirmed direction:** Offer clearly labeled suggestions requiring auditor confirmation when non-applicability cannot be proven. Bounded media-absence hints cover 1.2.1–1.2.5, and a conservative input-absence hint covers 1.3.5; they do not automatically change criterion status. Confirmed decisions retain actor, time, supporting scan and structured reason. Full automatic applicability remains open below.

- [ ] Evaluate which of the 55 WCAG 2.2 AA criteria apply to the current page.
- [ ] Automatically mark criteria Not Applicable only when non-applicability can be established reliably.
- [ ] Record the reason for every automatic Not Applicable determination.
- [x] Hide non-applicable criteria from the default results view. The manual view hides only fresh, confirmed Not Applicable criteria in Needs Attention; Show All restores them. Stale, failing and scope-limited reviews stay visible, and exports remain unchanged.
- [x] Preserve applicability decisions in exported JSON. Explicit media/input-purpose confirmations retain source, constrained reason, supporting scan and actor/time in report snapshots, events and compact bundles; no automatic criterion-wide decisions are claimed.
- [x] Reevaluate implemented applicability suggestions whenever a new scan occurs. Current sampled evidence regenerates hints; restored decisions retain their original provenance and can require revalidation. Broader criterion applicability remains open.
- [x] Keep Not Applicable, Not Tested and Needs Manual Review distinct. Hints never set a decision; explicit confirmation is required and failures/revalidation remain separate states.

For example, video-related criteria may be marked Not Applicable when the page and evaluated state contain no relevant video content, provided the scanner can reliably establish that condition.

### 2.2 Expand Automated Testing

- [x] Review the existing manual-check list. [Criterion assessment](AUTOMATION-ASSESSMENT.md) maps all 55 criteria and retains human instructions.
- [x] Identify criteria that can be fully or partially automated. Current selected rules provide partial evidence for 23 criteria, with supplementary evidence extending to 25. This does not establish complete criterion automation or automatic applicability.
- [ ] Build additional scanners where technically feasible.
- [x] Retain manual evaluation where automation cannot establish compliance. The 55-criterion assessment, unperformed human worksheets and scoped automated results retain manual requirements; the read-only worksheet validator checks record completeness without filling in results.
- [ ] Identify relevant elements even when the automated engine cannot evaluate them.
- [x] Validate implemented new scanners against known passing and failing examples. Manifest-scoped comparison pairs and independent fixture tests cover implemented checks; future scanners need their own regressions. This does not complete human verification or every possible scanner.

### 2.3 Contrast Engine Improvements

- [x] Preserve the existing image-based contrast scanner. Real rendered image-overlay measurements and cleanup passed at DPR 1 and 2; no production algorithm changed in this verification.
- [x] Verify handling of antialiasing and partially blended edge pixels. CSS foreground colors, fully contained fractional bounds and retained edge/rare-pixel diagnostics are covered; no edge band is silently discarded.
- [x] Preserve successful testing of white text over a charcoal overlay on an image. Exact translucent-charcoal/local-image pair passes at standard/high DPI; the pale-overlay negative control fails.
- [x] Add regression tests for image buttons and other graphical controls. Naming pairs and separate graphical-arrow contrast examples are in fixture version 10; non-text conformance remains a human assessment.
- [x] Investigate gradient-aware contrast analysis. Existing screenshot analysis resolves fully passing/failing static samples; mixed samples retain review. See [verified scope](CONTRAST-VERIFICATION.md).
- [x] Keep unsupported gradients marked for manual review until reliable automation exists. The mixed-background and opacity-unsupported cases remain incomplete; no-capture laboratory behavior is unchanged.
- [x] Verify contrast calculations against applicable WCAG requirements. Focused tests cover linearized sRGB, normal/large-text and bold-size thresholds, bounds and unrounded comparisons. Exceptions and whole-criterion review remain manual.

### 2.4 Criterion and Element Coverage

**Mandatory requirement:** Every applicable criterion must distinguish between criterion-level evaluation and element-level coverage.

- [ ] Identify all relevant elements within the evaluated page state. **Partial:** bounded keyboard-interaction discovery records rendered native/declared controls, tab stops, editable regions, detectable click handlers and pointer cues, including open shadow roots. Optional deeper discovery now adds direct registered-listener candidates on request. Complete enumeration remains unresolved for delegated targets, frames, closed roots, hidden states and inspection limits.
- [x] Record observed automated rule-element checks. Reports retain per-rule result buckets and node locators, second-pass attempts/reasons and scoped coverage counts; supplemental candidates remain separately identified. Complete enumeration of every relevant element is a separate open requirement.
- [ ] Record which elements require manual evaluation. **Partial:** expandable criterion evidence lists expose recorded incomplete checks, supplemental candidates and text-spacing override problems with structural locator actions. Complete relevant-element enumeration remains open.
- [ ] Record which elements could not be evaluated and why. **Partial:** criterion element lists display known structured second-pass reason codes, trusted explanations and whether additional measurement was attempted. Legacy incomplete records without reasons explicitly say the reason was not recorded. Full relevant-element enumeration remains open.
- [ ] Prevent a criterion from passing when relevant elements remain untested. **Partial:** known mapped enumeration/evaluation limits require a fresh criterion decision and full-page scope review at or after the latest evidence; interrupted zero-candidate runs retain Needs Review. Complete relevant-element enumeration remains open.
- [ ] Preserve coverage evidence in JSON and reporting data. **Partial:** verified download-mode snapshots retain derived criterion coverage, structural override targets, limits and separate later scope approvals across reload; historical records remain unchanged. Database reporting and complete relevant-element enumeration remain open.

---

## Phase 3 — Auditor Identity and Historical Evidence

**Goal:** Establish a reliable audit trail that supports multiple developers and future reporting.

### 3.1 Auditor Information

- [x] Confirm whether a missing auditor name should block scanning or produce explicitly unknown attribution. User selected allowing scans with unknown attribution.
- [x] Add first-name and last-name fields to extension settings.
- [x] Save the auditor's entered information locally for convenience.
- [x] Include auditor attribution with scan and manual-review events. Includes keyboard assessments; preserved/restored decisions retain their own actor, while unknown legacy actors remain unknown.
- [x] Consider a stable locally generated auditor identifier. UUID v4 persists across corrections; clear/switch creates a new identity on the next named save.
- [x] Clearly distinguish self-declared identity from authenticated identity. Settings disclosure and structured identityType/authenticated fields make the boundary explicit.
- [x] Do not retrieve identity from the secured application's login session. Only the explicitly entered local profile is used.
- [x] Design for future mapping to authenticated application users. Stable local IDs and immutable attribution snapshots are documented in the contract; authenticated mapping remains future work.
- [x] Confirm local-profile scope. Auditors use separate browser profiles/computers; no shared-auditor picker is required.
- [x] Confirm ID portability. User selected installation-specific IDs; mapping the same person across computers belongs to the later work application. No profile-transfer feature is required.

Auditor names are personal information and must be handled as an explicitly disclosed exception to the extension's otherwise content-free technical exports.

### 3.2 Historical Scan Records

- [x] Preserve the original scan date and result. Immutable snapshots retain original scan IDs, timestamps and results in folder and download workflows.
- [x] Preserve subsequent rescans and status transitions. Distinct completed scan/review snapshots and derived events survive reload; coalescing the latest save does not remove historical evidence.
- [ ] Record when failures become verified passes. **Partial:** an auditor can explicitly confirm a specific located violation that is no longer detected after rescanning, with source/current scan IDs, stable source-scoped finding ID, actor/time and reversible confirmation history. Criterion Pass never bulk-verifies old findings. Historical violations can now be selected beyond the latest comparison from bounded local snapshots and hash-verified selected-folder archives. Automatic matching of moved elements, unsupported legacy sources and complete historical enumeration remain open.
- [x] Track changes to manual-review decisions. Criterion, keyboard and optional element decisions are retained in snapshots with dated evidence events.
- [x] Preserve the auditor associated with each review event. Independent actor snapshots preserve named/unknown review attribution without relabeling older evidence.
- [x] Retain historical findings even when their original DOM paths become obsolete. A reload regression verifies obsolete structural finding locators remain unchanged while the latest queue uses a newer scan/locator.
- [x] Avoid duplicating large diagnostic payloads unnecessarily. **Implemented for compact bundles:** synthetic review-state assessment demonstrates exact reconstruction with one technical payload plus review/coverage projections; see EVIDENCE-DEDUPLICATION-ASSESSMENT.md. User approved self-contained compact bundles. An additional versioned export/archive format now deduplicates technical payloads within each bundle and reconstructs every original snapshot exactly; current scan exports and legacy archives remain supported.

### 3.3 Multi-Developer Integrity

- [ ] Preserve the existing repository-based JSON workflow.
- [ ] Verify scan histories are not lost during Git merges. **Partial:** an isolated two-checkout Git regression verifies both developers' immutable archives survive, current-report conflicts are explicit, canonical hashes remain valid and repeat merges are idempotent. The tested .gitattributes template is available through Settings for users to apply in their chosen evidence folder; no fixed repository path or automatic installation is required.
- [ ] Keep the sitemap synchronized with the underlying evidence.
- [ ] Continue coordinating module ownership between developers.
- [x] Investigate collision-resistant scan identifiers. New scans use UUID v4; immutable snapshots and source-scoped finding references use SHA-256 identities. Existing IDs remain preserved rather than regenerated on imports.
- [ ] Ensure simultaneous scans cannot silently overwrite one another. **Partial:** same-worker writes serialize per filename; overlapping submissions for the same scan combine independent dated decisions and retain newer optional evidence. Contradictory equal-time statuses stop with a visible conflict and preserved source histories. Separate scans remain distinct; cross-installation filesystem transactions remain outside the selected separate-checkout Git workflow.

### 3.4 Retention

- [ ] Confirm the applicable records-retention requirements with the organization's records management authority.
- [ ] Determine whether scan evidence, compliance reports, and working files have different retention classifications.
- [ ] Establish an approved retention and archival policy.
- [ ] Avoid storing full diagnostic payloads indefinitely without a demonstrated need.
- [ ] Ensure historical evidence required for compliance remains recoverable.

No fixed retention period will be assumed until the applicable policy is confirmed.

---

## Phase 4 — AI-Assisted Change Detection and Re-verification

**Goal:** Identify pages requiring another accessibility review without rescanning all 800+ views after every source change.

### 4.1 Source-Change Review

- [ ] Define a rule for the authorized AI development workflow to evaluate accessibility impact when source files change.
- [ ] Allow AI to propose updates to scan-folder JSON records.
- [ ] Require developer approval before applying those updates.
- [ ] Mark potentially affected pages as **Needs Review**.
- [ ] Keep Needs Review separate from WCAG Pass and Fail.
- [ ] Preserve previous scan evidence.
- [ ] Create the next review record when the extension performs a new scan.

### 4.2 Impact-Based Re-verification

- [ ] For isolated page changes, flag the affected page.
- [ ] For shared components, identify known consuming pages.
- [ ] For CSS changes, analyze selectors, classes, and relevant existing scan metadata.
- [ ] Determine which WCAG checks may be affected by the change.
- [ ] Investigate representative regression testing for shared functionality.
- [ ] Avoid unnecessarily flagging every page for minor CSS changes when impact can be bounded.
- [ ] Record uncertainty when the full impact cannot be established.

Representative testing must not be treated as proof that every untested page remains compliant.

### 4.3 Security Requirements

- [ ] Do not expose application build numbers, commit hashes, or version metadata to browser users.
- [ ] Do not introduce application comments or hidden metadata that violate existing security requirements.
- [ ] Do not grant the extension source-code or database access.
- [ ] Do not grant AI application-login or database access.
- [ ] Keep source-change analysis inside the authorized development workflow.

---

## Phase 5 — Database-Backed Compliance Reporting

**Goal:** Allow authorized client users to generate historical accessibility compliance reports directly from the secured PHP application.

### 5.1 Reporting Data Architecture

- [x] Design the extension's JSON schema for future database imports. **Extension contract complete:** Schema 2.1, the shared evidence contract, engine-independent reporting model and read-only preflight are implemented; application-side importing remains separate.
- [x] Establish stable identifiers for pages, scans, criteria, findings, and review events. **Extension contract complete:** The evidence contract defines scoped page/state, scan, criterion, finding and event identities; moved elements and legacy unknowns are not falsely equated.
- [x] Separate current evaluation status from historical records. **Extension contract complete:** Current reports remain distinct from immutable snapshots, event histories and read-only compact archives.
- [x] Preserve reviewer attribution and verification timestamps. **Extension contract complete:** Independent scan/review actor snapshots and original observation times are preserved; self-declared attribution is not authentication.
- [ ] Support importing sanitized JSON through an approved application-side process.
- [ ] Store compliance records in dedicated, access-controlled tables.
- [ ] Preserve original evidence or approved archival copies.
- [ ] Ensure AI generates proposed database scripts but never executes them.

### 5.2 PHP Reporting Module

- [ ] Build reporting into the existing secured application.
- [ ] Use the application's existing authentication and authorization controls.
- [ ] Allow authorized users to view current compliance status.
- [ ] Provide historical reports as of a selected date.
- [ ] Show initial findings, subsequent reviews, and verified passing results.
- [ ] Include auditor attribution and outstanding manual reviews.
- [ ] Show evaluation coverage and unresolved findings.
- [ ] Provide PDF export for compliance requests.
- [ ] Distinguish automated findings from manually verified results.

### 5.3 Report Accuracy

- [ ] Account for all 55 WCAG 2.2 AA criteria.
- [ ] Clearly distinguish Pass, Fail, Not Applicable, and incomplete evaluations.
- [ ] Preserve reasons for non-applicability.
- [ ] Report coverage gaps and outstanding reviews.
- [ ] Distinguish historical passing evidence from current verification status.
- [ ] Avoid claiming complete compliance based solely on automated testing.
- [ ] Keep exception handling outside the initial architecture unless a real requirement arises.

### 5.4 Long-Term Public Release

**Prepared locally, not published:** standalone runtime, documented supported evidence/privacy boundary, read-only preflight and an allowlisted ZIP/checksum are implemented and tested. Source inspection and regression checks cover the first-party no-telemetry/no-AI boundary; host-application network effects and authenticated imported prose are outside that claim. Store listing/imagery, owner approvals, public publication and human conformance review remain external follow-ups. See RELEASE-PREPARATION.md.

- [x] Preserve a standalone extension that can be used without the secured application.
- [x] Keep database integration optional and external to the extension.
- [x] Document exactly what information the extension collects and exports.
- [x] Ensure no hidden telemetry, AI integration, or external data transmission.
- [x] Maintain a portable, documented JSON format.
- [x] Prepare documentation and packaging for a future browser extension store release.

---

## Implementation Order

**First:** Verify existing JSON, sitemap, security, and scan behavior.

**Immediately after Phase 0:** Build the Phase 0A test laboratory and establish expected results before expanding automation. Reuse the existing Playwright suite and keep application data out of the laboratory.

**Next:** Improve the interface, applicability detection, and automated testing.

**Then:** Strengthen audit history, auditor attribution, and change-based re-verification.

**Finally:** Build the secured application's database-backed reporting module using the evidence format established throughout development.

## Separate Future Engineering Work

- [ ] Evaluate and plan a TypeScript migration separately after current feature priorities. Preserve the JavaScript implementation for this plan; do not introduce migration churn into unrelated scanner changes.

## Definition of Done

The project is complete when:

- All 55 WCAG 2.2 AA criteria are accounted for.
- Applicable criteria are evaluated automatically or through documented manual review.
- Untested elements cannot silently produce passing results.
- Developers can use sanitized JSON for AI-assisted remediation.
- Every scan and review preserves defensible historical evidence.
- Source changes can trigger appropriately scoped re-verification.
- Multiple developers can safely contribute audit records.
- Authorized client users can generate historical compliance reports.
- The extension continues operating without access to sensitive application data.
- Existing working functionality has been preserved wherever possible.
- The independent test laboratory provides repeatable expected-versus-actual regression evidence and explicitly documents manual-only and unsupported coverage.

**Guiding principle:** Verify what exists, improve what is necessary, and preserve the evidence required to demonstrate accessibility compliance without compromising application security.
## Progress Log

| Date | Phase / item | Update and supporting evidence | Blockers / next action |
|---|---|---|---|
| November 19, 2026 | Planning | Full supplied development plan saved as the primary tracker; earlier architecture supplement linked. No implementation items marked complete. | Begin Phase 0 verification against the repository. |
| November 19, 2026 | Phase 0 initial verification | [Assessment and evidence](PHASE-0-FINDINGS.md): measured saved JSON, inspected history and exports, and passed 21 focused regression tests. Verified discovery items checked above. | Define the shared data contract; resolve alternative-text export conflict and durable-history gap. Remaining privacy and performance checks stay open. |
| November 19, 2026 | Evidence contract and privacy | [Contract](EVIDENCE-CONTRACT.md) documents scan schema 2.1, legacy compatibility, and planned history identities/import guarantees. New scans omit alternative text; readers accept 2.0 and 2.1. All 99 existing regression tests passed. | User selected sensitive-path redaction with approved route structure. Await route templates or confirmation to configure later in Settings. History design is not yet implemented. |
| November 19, 2026 | Laboratory planning | Added Phase 0A immediately after Phase 0: isolated synthetic fixtures, expected-outcome manifest, interactive dashboard, manual/interactive scenarios, and integration with existing Playwright tests. Existing phase numbers and progress preserved. | Inventory existing fixtures and establish the manifest before expanding automation. Laboratory implementation items remain open. |
| November 19, 2026 | Path policy clarified | User approved full URL paths without query strings, superseding the earlier sensitive-segment redaction direction. Fragments and credentials remain excluded. Updated the evidence contract. | No route templates are required; verify the approved boundary across exports and persistence. |
| November 19, 2026 | Path verification and laboratory inventory | Added a passing cross-boundary privacy regression covering export, queued recovery, retry, folder save, and JSON/HTML reporting. Existing sitemap regression verifies query/fragment exclusion. [Inventory](LABORATORY-INVENTORY.md) maps reusable tests and measures 70 configured axe rules. | Verify the external GitLab/AI workflow and field dependencies; complete criterion-level fixture dispositions before laboratory expansion. |
| November 19, 2026 | Dependencies clarified and checks complete | User clarified GitLab/AI workflow belongs to the work application, so it does not block extension-local development. Applicable retention policy is unknown; no automatic cleanup added. All 23 focused privacy/persistence/reporting tests passed. | Continue extension-local Phase 0 assessment and laboratory preparation. Keep retention approval and future work-app integration dependencies open. |
| November 19, 2026 | Storage assessment | Added a read-only size/count analyzer and [history storage design](EVIDENCE-STORAGE-DESIGN.md). Measured formatting, passing-check volume and repeated targets. Retained JSON and all existing evidence. | Implement schema/identity helpers and durable event queue before claiming historical preservation. Performance baseline remains open. |
| November 19, 2026 | Local preservation foundation | Added a separate durable snapshot store before recovery-queue coalescing, canonical retry deduplication, and visible capacity failures without eviction. Focused tests passed for intermediate scans/reviews, reload, pending deletion and full-store failure. No historical-preservation completion boxes checked. | Complete folder archival, portable export, legacy/disk-merged review capture, and event identities before releasing history preservation. |
| November 19, 2026 | Preservation validation and export | Full suite passed 102 tests after snapshot retention. Added Settings portable evidence export without deletion; all 14 affected history/Settings/recovery tests then passed, including the new download regression. | Complete folder archival and capacity recovery, then capture legacy and disk-merged reviews. Full historical preservation remains open. |
| November 19, 2026 | Verified folder archival | Added explicit Settings archival into a dedicated history directory with content-addressed snapshots, read-back verification, retry reuse, conflict protection and release of verified local staging copies. All 32 affected tests passed, including full-capacity recovery; extension build succeeded. No archive files are automatically deleted. | Preexisting disk evidence and disk-merged reviews still need preservation before the original-failures gap can close. Native folder permissions require a manual browser check. |
| November 19, 2026 | Original disk failures and merged reviews | Folder saves now retain incoming, validated previous disk, and final merged snapshots before replacement. Preservation failures leave the old report intact and attempted recoverable save queued. All 112 regression tests passed. Marked original-failure verification complete for the tested folder-save workflow. | Complete browser-download-only history and event-ledger coverage; independent-writer/native-permission checks remain outside automated guarantees. |
| November 19, 2026 | Historical-results preservation complete | All installed-extension scan/review submissions now preserve history in both folder and download modes, including disabled disk auto-save. Added stable scan IDs, portable scan/manual/keyboard evidence-event ledger, restored download-mode reviews after reload, and fail-closed download authorization. All 115 regression tests passed. Marked the Phase 0 historical-results preservation item complete. | Auditor attribution and source-change/remediation action events remain in their own later phases. Export/archive staging before clearing extension data; independent writers and native prompts remain manual validation boundaries. |
| November 19, 2026 | Sitemap integrity assessment complete | [Assessment](SITEMAP-EVIDENCE-ASSESSMENT.md) records current-status, historical-date and reconstruction boundaries. Added older-completion/failed-attempt regression; all 30 related tests passed. Checked remaining Phase 0 sitemap verification items. | Continue Phase 0 privacy and performance assessment; a future rebuild must not invent missing discovery/attempt history. |
| November 19, 2026 | Privacy boundary assessment | [Assessment](PRIVACY-ASSESSMENT.md): new scan/IndexedDB/history exports omit seeded content and source metadata; controlled scan made no HTTP requests. Replaced raw worker error logs with fixed diagnostics. All 25 affected tests passed. | Normalize or reject content-bearing legacy evidence before general export/storage privacy checks can close. Keep transient analysis distinct from persistence. |
| November 19, 2026 | Legacy compatibility and performance baseline | Supported legacy staging/queue copies normalize alternative text and URL secrets while retaining findings/reviews, with prior-ID linkage. Unsupported raw fields fail visibly without modifying originals. Added [synthetic benchmark](PERFORMANCE-BASELINE.md), identifying export construction as the largest measured large-page stage. | Full regression verification underway. Await decision on JavaScript versus a separate TypeScript migration; real screenshot/browser-file timings and comprehensive untrusted-input schema validation remain open. |
| November 19, 2026 | Legacy normalization verified | All 122 regression tests passed; build succeeded. Read-only normalization of the actual saved schema 2.0 sample retained its violation-rule count and removed all alternativeText fields without modifying its original file. | Await JavaScript/TypeScript sequencing decision. Continue scoped privacy/schema and screenshot-performance work; workplace application timing checks are recorded separately. |
| November 19, 2026 | Language and structural compatibility | User confirmed keeping JavaScript and tracking TypeScript migration separately. [Compatibility assessment](REMEDIATION-COMPATIBILITY.md) records a discovered/fixed nested axe shadow-target bug across export, inspector, link and contrast traversal. Identifier-free ancestry, historical-locator preservation and actual shadow-node selection tests passed. | Full regression validation underway. Clarify whether “file paths” includes app source filenames; work-app consumer inventory remains a workplace dependency. |
| November 19, 2026 | Path scope clarified | User confirmed page URL paths and structural DOM locators only; application source filenames remain outside extension evidence. Updated the shared contract and compatibility assessment. | Continue the local laboratory; external work-app field consumers remain tracked at work. |
| November 19, 2026 | Laboratory foundation | Built local dashboard, 13 isolated synthetic fixtures, a validated manifest and all-55-criterion disposition index, real scanner/export comparisons, portable run reporter, result import, stale/mismatch handling and desktop/mobile QA. All 139 regression tests passed; initial laboratory results contain 12 matched expectations and one manual-outstanding evaluation. | Expand keyboard/focus/dialog/media/responsive cases and optional stress page. Confirm target manual screen-reader/browser environment. Fifty criteria still lack dedicated laboratory fixtures; partial examples do not establish conformance. |
| November 19, 2026 | NVDA interaction scenarios | User selected NVDA with Chrome or Edge and will perform human verification at work. Added five positive/negative status, dialog and keyboard fixtures, version 2 manifest, accessible manual protocol, blank review template and DOM/focus/action regressions. All 23 laboratory tests passed. | Work follow-ups track six unperformed manual evaluations. Current scope: 18 fixtures, 12 matched automated expectations, eight linked criteria and 47 criteria awaiting dedicated fixtures. |
| November 19, 2026 | Real screen-reader automation direction | Verified official Guidepup support for real Windows NVDA control, speech-output assertions and Playwright integration. Added a separate opt-in NVDA automation lane to Phase 0A. | Select/configure the workplace Windows runner and pilot actual NVDA tests. No Guidepup packages/assets installed, machine settings changed, or real NVDA verification claimed by this update. |
| November 19, 2026 | Local NVDA installed; testing deferred | Installed pinned Guidepup development dependencies and portable NVDA 2026.3 assets. Initial interactive smoke tests did not verify the fixture heading. User requested testing later; the queued follow-up was blocked and did not run. [Setup state](NVDA-SETUP.md) distinguishes installed assets from unverified profile/test drafts. | Leave NVDA preparation and execution deferred. Continue browser-only development; no real NVDA accessibility checks are marked verified. |
| November 19, 2026 | Table and navigation regression pairs | Added passing/failing table-header and link-name fixtures, fixture version 3 and a reusable coverage-index generator. Confirmed the table rule reports at table level and corrected target scoping without changing accessibility expectations. All 27 browser-only laboratory tests passed. | Current scope: 22 cases, 16 matched scanner expectations, six manual-outstanding evaluations, nine linked criteria and 46 awaiting dedicated fixtures. NVDA testing remains deferred. |
| November 19, 2026 | Responsive regression pairs | Added crowded/sized pointer targets and narrow-viewport fixed/wrapping text, fixture version 4, per-case viewport validation/recording, and independent size/gap/overflow assertions. All 32 laboratory tests passed. Reflow evaluations remain manual-outstanding; imported results from a different viewport cannot appear matched. | Current scope: 26 cases, 18 matched scanner expectations, eight manual-outstanding evaluations, 11 linked criteria and 44 awaiting dedicated fixtures. NVDA testing remains deferred. |
| November 19, 2026 | Validation and spacing regression pairs | Added form error association pairs and real text-spacing stress fixtures, version 5. Checks verify visible/linked error feedback, scoped clipping candidates, exact style restoration and incomplete criterion status. All 37 laboratory tests passed; blank review template now includes every manual-outcome case. | Current scope: 30 cases, 20 matched scanner expectations, ten manual-outstanding evaluations, 14 linked criteria and 41 awaiting dedicated fixtures. Four matched review-candidate cases also need human interpretation. NVDA testing remains deferred. |
| November 19, 2026 | Multimedia regression scenarios | Added four isolated media cases, locally generated synthetic WebM assets, caption/subtitle tracks and fixture version 6. Browser tests verify decoding, audio-track presence/absence, loaded caption cues and supplemental review candidates. All 165 browser regression tests passed, including 42 laboratory tests. | Current scope: 34 cases, 24 matched scanner expectations, ten manual-outstanding evaluations, 15 linked criteria and 40 awaiting dedicated fixtures. Eight matched review candidates also need human interpretation; workplace checklist and blank template updated. NVDA testing remains deferred. |
| November 19, 2026 | Keyboard focus regression pairs | Added suppressed/visible focus-indicator and covered/uncovered focused-control fixtures, version 7. Manifest supports bounded keyboard steps. Independent checks verify keyboard focus, styling, opaque cover geometry/stacking and forward/reverse recovery; inspected focused-state screenshots. All 47 browser-only laboratory tests passed. | Current scope: 38 cases, 24 matched scanner expectations, 14 manual-outstanding evaluations, 17 linked criteria and 38 awaiting dedicated fixtures. Blank template contains 22 unperformed reviews, including eight matched review candidates. Workplace checklist updated; NVDA testing remains deferred. |
| November 19, 2026 | Timing, process and opt-in scenarios | Added explicit-start timing pairs, ten keyboard-operable extensions, a real two-page redundant-entry process and opt-in keyboard-cycle pairs. Bounded browser assertions verify expiry/reset, navigation, synthetic state transfer and recovery. Added a separate optional 10/100-group stress profile; both stress tests passed. | Current scope: 44 manifest cases, 24 matched scanner expectations, 20 manual-outstanding evaluations, 20 linked criteria and 35 awaiting fixtures. The version 9 template has 28 unperformed reviews. NVDA stays deferred. Final combined browser verification follows dashboard state-guard changes. |
| November 19, 2026 | Filtering and export performance verified | Implemented default Needs Attention / Show All across findings inventories, including ARIA, with original order numbers, unfiltered totals, retained manual controls and exact export equality. Fixed Reference rendering for inventory nodes without axe check arrays. Export-local caches reduced the large synthetic export stage from 574.8–588.4 ms to 113.3–123.1 ms without reducing report bytes; original/optimized evidence comparisons and freshness regressions passed. All 181 browser tests, both optional stress profiles and the extension build passed. | Await the auditor policy answer: allow unknown attribution or require first/last name before scanning. Remaining performance work, broader laboratory coverage and later phases remain open. NVDA stays deferred. |
| November 19, 2026 | Optional auditor attribution verified | User approved unnamed scans. Added local first/last-name settings and stable UUIDs, explicit self-declared identity disclosure, scan-start attribution and independent manual/keyboard decision attribution. Restoration and preserved events retain original actors; entering/correcting/clearing a profile never relabels earlier evidence. Strict attribution fields reject unknown metadata and authenticated claims. All 185 browser tests passed, the final four attribution tests passed, and the extension build succeeded. | Clarify whether auditors share a browser profile before adding a saved-auditor picker. Current single-profile corrections retain the ID; clearing/switching creates a new ID on the next named save. NVDA remains deferred. |
| November 19, 2026 | Criterion and control coverage | Added functional image-input naming pairs and graphical-arrow contrast pairs, fixture version 10. Both graphical examples pass naming while differing in visual contrast; human non-text review remains outstanding. Added observed element-check/unique-target/missing-locator/limit summaries without changing criterion status. The all-55 criterion assessment maps 70 selected rules to partial evidence for 23 criteria, extended to 25 by supplementary checks. All 191 browser tests, both stress profiles and the extension build passed. | Current laboratory: 48 cases, 26 matched scanner expectations, 22 dedicated manual evaluations outstanding, 21 linked criteria and 34 awaiting fixtures. Thirty blank human review records remain unperformed; automatic criterion-wide non-applicability is not claimed. |
| November 19, 2026 | Contrast optimization verified; paused | Exact numeric color keys retain all pixels and identical contrast diagnostics while avoiding repeated string allocations. The rare interior-pixel regression passed. All 192 browser tests, both optional stress profiles and the extension build passed. User confirmed installation-specific auditor IDs and cancellation that retains the completed scan with only an interrupted-attempt record. | Paused at user request. Resume from RESUME-NOTES.md: Cancel scan investigation only; no cancellation code exists yet. The inspector is hidden during measurement, so cancellation reachability must be resolved without contaminating contrast. NVDA remains deferred. |
| November 20, 2026 | Real NVDA integration repaired | User resumed testing. Fixed startup allowance with a pinned test-only timeout shim, exact spoken-title native focus recovery and deterministic reading position. Verified the dedicated profile relay binds only to loopback. Three real NVDA 2026.3 / Chrome 157 tests passed in two consecutive complete runs: heading speech, native-activation live-status announcement and dialog naming/focus/native Close plus bounded Escape. Evidence includes matched synthetic speech and actual binary/asset/browser versions. Cleanup left zero NVDA processes and no relay listener. | Edge, negative announcement regressions and workplace human checks remain open. Browser-only results/manual records are unchanged. The original Cancel scan task is still unimplemented; see RESUME-NOTES.md. |
| November 20, 2026 | Cancellation, inventory and confirmed applicability | Implemented cooperative cancellation through the toolbar while the inspector is hidden and Cancel scan while visible. Completed reports/decisions/state/identity are restored without partial saves; only interrupted attempts are recorded, with visible write failure. Seven regressions cover scan stages and cleanup. Inventory-local caches reduced the large synthetic stage from 66.0–67.8 ms to 8.9–9.8 ms; ordinary snapshots/report sizes stayed equivalent, and direct shadow-sibling locator collisions were corrected without rewriting history. User approved applicability suggestions requiring confirmation: initial 1.2.1–1.2.5 media hints never change status automatically; explicit decisions preserve actor/time/supporting scan and structured reason. All 202 browser tests, final targeted suggestion checks, both stress profiles and the build passed. | Phase 1 initial improvements complete. Broader applicability, complete relevant-element enumeration, remaining laboratory criteria and later integration phases remain open. NVDA was not started in this work; its selected slower rate remains untested. See RESUME-NOTES.md. |
| November 20, 2026 | Confirmed Not Applicable filtering | Needs Attention now hides only criterion records whose calculated status is fresh, confirmed Not Applicable. Show All restores all review controls. Stale, failing and scope-limited decisions remain visible, scope controls remain available, summaries retain all criteria and exported JSON is unchanged. Explicit suggestion confirmation restores keyboard focus to the Results filter when its row disappears. All 204 browser tests and the extension build passed. | Broader applicability detection, candidate enumeration and remaining laboratory criteria stay open. NVDA was not started. |
| November 20, 2026 | Contrast verification complete for stated scope | Added exact white-text/translucent-charcoal/local-image regressions at DPR 1 and 2, with a pale-overlay negative control. Added static-gradient cases proving fully passing/failing samples resolve while mixed and unsupported-opacity samples retain review. Ten focused contrast tests passed, including existing threshold, fractional-bound and rare/edge-pixel checks. No production contrast algorithm changed. Verification limits and W3C references are in CONTRAST-VERIFICATION.md. | Build passed. Native permission prompts, contextual exceptions and complete criterion coverage remain outside these element measurements. Broader Phase 2.4 coverage remains open. |

| November 20, 2026 | Criterion element evidence navigation | Manual criterion cards now offer on-demand element lists with structural locator actions for recorded rule results, unresolved checks, supplemental candidates and spacing override problems. Missing locators/node lists and capped candidate lists are explicit. Passing checks never claim complete criterion coverage; no report schema or stored evidence changed. | Nine focused coverage/filter/navigation tests passed; build passed. Complete relevant-element enumeration remains open. |

| November 20, 2026 | Unresolved element reasons | Criterion element lists now display trusted second-pass reason codes and whether additional automatic measurement was attempted. Legacy incomplete records explicitly disclose missing reasons instead of inferring an unsupported case. A real gradient fixture verifies module-unavailable attribution, continued Needs Review status and content-free export. | Ten focused coverage/filter/navigation tests and the build passed. Complete relevant-element enumeration remains open. |

| November 20, 2026 | Coverage limit propagation | Criterion coverage now includes text-spacing sampling limits, limited/interrupted runs and override problems in the existing derived coverage fields. Supplemental scan caps affect only criteria with mapped checks. Criterion cards explain limited evaluation, including interrupted spacing tests. | Eleven focused coverage/filter/navigation tests passed; existing supplemental checks and build also passed. Complete relevant-element enumeration remains open. |

| November 20, 2026 | Limited-evidence completion guard | Known mapped candidate limits now prevent criterion Pass/Not Applicable completion without a current full-page scope review. Scope review must follow the latest mapped evidence, including spacing tests; zero-candidate interrupted runs remain Needs Review. Fresh human approval does not erase recorded limits. Failure and stale-review precedence are preserved. | Twenty targeted tests and the build passed. Full relevant-element enumeration remains open. |

| November 20, 2026 | Actionable scope review | Scope-limited criterion cards explain the completion requirement and offer a button that focuses Full pages and states review/revalidation. Existing scope decisions can be revalidated when mapped evidence is limited. Saving any manual decision refreshes all criterion evidence and scope actions immediately, preserving focus and recorded limits. | Fifteen targeted tests passed; the three criterion navigation tests were rerun after the final adjustment and passed. Build passed. Complete element enumeration remains open. |

| November 20, 2026 | Historical coverage round trip | Added reload regression proving download-mode preservation retains the original Scope Limited snapshot and later scope approval separately, including structural override targets, candidate counts, limit flags and manual review events. Recalculated coverage agrees with both stored snapshots. No storage implementation change was needed. | All 213 browser tests and the build passed. NVDA was not started. Database reporting and complete element enumeration remain open. |

| November 21, 2026 | Keyboard element candidate discovery | Added a supplemental keyboard-interaction review inventory for five keyboard/focus criteria using structural locators and boolean flags only. Both native-button and pointer-only laboratory examples are discovered without inferred pass/fail; disabled/inert controls retain state flags, inspector content is excluded, open-shadow targets resolve and observation caps retain limited coverage. | Twenty-two targeted tests and the build passed. The broader laboratory run had 71 passing tests and one obsolete check-count assertion, which was corrected and passed in the targeted rerun. Full enumeration and individual-element review policy remain open. |

| November 21, 2026 | Optional element review policy and implementation | User selected optional element decisions with criterion approval required. Added scan-scoped Pass/Fail/Not Tested controls, stable review IDs, structural targets, independently captured attribution and timestamps, strict content-free validation, independent date-based merges and preserved element-review events. Current element failures block completion; resetting a recorded review to Not Tested reopens review. Earlier scan decisions remain historical. Saved reporting now preserves scan identity and spacing/supplemental limits. | All 221 browser tests and the extension build passed. Historical snapshots, site reporting, queue conflicts, named/unknown attribution, optional review status and legacy storage-only reload compatibility are covered. Complete enumeration remains open. |

| November 21, 2026 | Native media discovery and history audit | Added bounded native audio/video review candidates across media criteria, including non-rendered audio and open-shadow media. Captioned and silent laboratory examples remain manual; presence of tracks never establishes correctness. Added obsolete-locator history reload regression and reconciled five Phase 3.2 preservation items with tested implementation. | Seventy-seven laboratory/check/applicability tests passed. Twenty-seven history/browsing tests and the build also passed. Verified-remediation linking policy remains unresolved. |

| November 21, 2026 | Specific historical finding verification | User required explicit confirmation of each historical finding. Changes now records auditor confirmation/withdrawal for a located, no-longer-detected violation with source/current scan IDs and a stable source-scoped finding ID. Confirmations survive merges and snapshots, are restored independently of criterion decisions, and appear in saved JSON/readable reports. Matching recurring failures remain failures. Stale address/session actions and unsafe records are rejected. | All 229 browser tests and the extension build passed. Broader historical matching and source-less legacy findings remain explicit limits. |

| November 21, 2026 | Historical source selection and read-only archive recovery | Changes can load older source findings beyond the most recent comparison and confirm them individually. Added same-page/state isolation, deduplication, current-failure blocking, unsupported-source disclosure, bounded archive reads with canonical hash verification and explicit partial-result counts. Archive files remain unchanged. Documented existing writer boundaries in EVIDENCE-COLLABORATION.md. | All 233 browser tests and the extension build passed. The independent-writer workflow decision is pending: separate local Git checkouts versus simultaneous shared/network-folder writers. |

| November 21, 2026 | Separate-checkout Git integrity | User confirmed separate local Git checkouts. Added a synthetic two-clone Git regression using production-derived snapshot hashes: both developers' archives survive, concurrent current-report edits require explicit resolution, hashes stay valid and repeat merges are idempotent. Prepared templates/evidence.gitattributes and documented archival/resolution steps; this workspace's branches, commits and scans ignore policy were not changed. | Twenty-four Git/history tests and the build passed. User-directed Git attributes setup is available for whichever evidence folder is chosen. |

| November 21, 2026 | User-directed Git setup | User clarified that each user chooses where evidence is tracked. Added a Settings Git collaboration section with a portable merge-rules download and instructions to preserve existing repository rules. The build includes the tested template. Downloading does not choose a folder or modify a repository; the scans ignore policy is unchanged. | Seven Settings/Git tests and the build passed. No repository-location question remains pending. |

| November 21, 2026 | Visual-content discovery | Added a tenth supplemental check for rendered image/graphic elements, image roles and CSS backgrounds across three visual criteria. Decorative and named images remain human candidates; only structural locators and boolean metadata are retained. Open-shadow discovery, privacy, laboratory pairs and observation caps are covered. | Seventy-six laboratory/check tests passed, followed by twenty-six focused supplemental/element-navigation tests; build passed. Awaiting element-level Not Applicable policy decision. |

| November 21, 2026 | Explicit element applicability and passive form discovery | User approved element-level Not Applicable with separate confirmation, constrained reason and preserved history. It does not alter criterion applicability or clear automatic failures. Added passive form-review discovery using structural locators/booleans only, without field edits, events or submissions. Eleven supplemental checks are now recorded. | All 243 browser tests and the extension build passed. |
| November 21, 2026 | Diagnostic duplication assessment | Added a reproducible synthetic byte assessment: ten full report states used 16,874,200 bytes versus 2,133,216 bytes for one technical payload plus review/coverage projections, with exact canonical report reconstruction. No archive format, retention or deletion behavior changed. | Pending user choice: self-contained compact bundles versus separate shared payload/event files. |

| November 21, 2026 | Self-contained compact bundles | User approved self-contained archives. Added versioned compact bundle creation/expansion, exact original snapshot reconstruction, payload/bundle hashes, event consistency checks, compact Settings download and verified folder archival. Historical selection reads both formats; Git rules cover bundles. Staging is released only after read-back verification and only for unchanged included entries. Conflicts/failures retain evidence and concurrent arrivals remain staged. Added PHP/SQL import documentation. | All 253 browser tests and the extension build passed. Production-format synthetic reconstruction passed; the actual bundle used 2,146,358 bytes versus 16,874,200 bytes for ten full report states. |

| November 21, 2026 | Read-only bundle inspection and reporting model | User selected read-only historical bundle opening. Added integrity-checked Settings inspection with no history/settings/evidence changes and no restore action. Drafted normalized reporting entities, original-ID duplicate handling, scan variants, preservation observations and time/verification semantics in REPORTING-DATA-MODEL.md. | Seventeen compact/Settings tests and the build passed. Database implementation is a work-side follow-up only; no extension dependency or pending database question. No SQL executed. |

| November 21, 2026 | Extension/work-side boundary clarified | User confirmed the extension does not need work-side implementation details. Database engine, SQL scripts and secured-application integration remain exclusively in workplace follow-ups. Extension work continues using its database-independent evidence contract; no database question is pending. | Documentation corrected; no runtime database dependency was introduced. |

| November 21, 2026 | Database-independent table/grid coverage | Returned to extension-only work after user clarified work-side details are external. Added a twelfth supplemental candidate check for rendered tables/grids, using structural locators and boolean presence flags only. Content, captions, IDs and ARIA count values are excluded; marker presence never establishes correct relationships. Native/shadow/hidden cases and both table laboratory examples are covered. | Twenty-seven supplemental/criterion-navigation tests and the build passed; all six browsing-scan tests also passed. No database question is pending. |

| November 21, 2026 | Element review freshness and revalidation | Element Pass/Not Applicable labels now derive freshness from scan identity, mapped evidence time and configured age. Earlier scan decisions remain historical; failures remain failures. Added explicit revalidation/reconfirmation actions that preserve criterion approval and original review identity. Evidence summaries separate fresh decisions from those needing revalidation without rewriting reports merely for display. | Thirty-two supplemental/review/criterion tests and nine final review-navigation tests passed, followed by twenty-one filter/coverage/bundle checks; build passed. User approved hiding fresh confirmed Not Applicable element rows in Needs Attention; implemented in the next entry. |

| November 21, 2026 | Fresh Not Applicable element filtering | User approved the filter. Needs Attention hides only fresh current-scan confirmed element Not Applicable rows without matching automated violations. Stale/earlier decisions and known failures remain visible, Show All restores rows, exports remain unchanged and newly hidden confirmations return focus to the Results filter. Batched indexed filtering avoids repeated row scans during lazy construction. | Thirteen focused filter/review/navigation tests passed, followed by ten final filter/review checks after the rendering adjustment; build passed. No question is pending. |

| November 21, 2026 | Language and input-purpose laboratory coverage | Added six version-11 fixtures covering missing/correct/mismatched default language and current-user/other-person email purpose. Missing purpose remains a review candidate; valid language metadata alone never approves contextual correctness. Coverage was recalculated from the manifest: 54 scenarios, with 33 criteria still lacking dedicated fixtures. Manual template entries remain unperformed; older fixture runs remain historical. | All 268 browser tests and the extension build passed. Next question: second language for language-of-parts manual pronunciation cases. |

| November 21, 2026 | Spanish language-of-parts fixtures | User selected Spanish alongside English. Added five version-12 cases covering correct/missing/wrong/invalid passage language and a proper-name exception; default-language mismatch now uses Spanish too. Updated NVDA manual protocol to record actual speech/settings and inspect markup independently. Coverage: 59 scenarios, 31 automatic comparisons, 28 dedicated manual cases, 37 unperformed human review records, 23 linked criteria and 32 lacking fixtures. | All 75 laboratory tests and the extension build passed. No actual pronunciation review or NVDA run was performed. |

| November 22, 2026 | Source-specific input-purpose applicability | Expanded the approved confirmation-only workflow to an input-absence hint for 1.3.5. Conservative observed-field/role/opaque-scope and sampling guards suppress uncertain hints. Known failures never gain a hint. Added trusted source-specific instructions, source/criterion validation, preserved confirmation provenance and rescanning checks; native media behavior remains supported. | Eleven focused applicability/filter/saved-review tests and thirty-eight applicability/compact/history tests passed; build passed. All 276 browser tests passed before the final source-scan freshness adjustment; twenty-five freshness/coverage/report/filter checks and twenty-six final applicability/report/compact checks passed afterward. Build passed. Explicit older-scan applicability provenance cannot appear current based only on a newer timestamp. |

| November 22, 2026 | Distinct rule/candidate element coverage | Added distinct rule-target, candidate-target and combined observed counts plus unavailable candidate checks, without duplicating findings or changing criterion status. Saved projections retain structural-only locators and disclose unsupported ones and clipped lists. JSON/readable reports expose observed coverage while preserving the unknown complete-enumeration boundary. Original evidence is unchanged. | All 280 browser tests and the extension build passed. Complete relevant-element enumeration remains explicitly unresolved. |

| November 22, 2026 | Dragging laboratory examples | Added three 2.5.7 manual fixtures: drag-only, equivalent pointer button, and keyboard-only alternative. Fixture version 13 contains 62 cases; 40 manual records remain unperformed. Browser interactions verify movement/reset/reload without claiming touch or criterion conformance. | All 284 browser tests and the extension build passed; whitespace checks passed. Next environment decision: desktop simulations first or physical-device testing now. |

| November 22, 2026 | Desktop gesture and motion simulations | User selected simulations first. Added four 2.5.1 path/multipoint cases and three 2.5.4 motion cases. Motion instrumentation is separated from evaluated UI; real sensor events are ignored. Version 14 has 69 cases, 38 dedicated manual cases, 47 unperformed manual entries and 26 linked criteria. Physical-device checks are deferred in WORK-FOLLOW-UPS.md. | Five focused manifest/manual/simulation tests passed, followed by all 89 version-14 laboratory tests and the build. The simulation-first environment choice is resolved. |

| November 22, 2026 | Pointer cancellation examples | Added 2.5.2 down-action, native release-action and reversible-preview cases with actual press/release/outside/cancel/keyboard checks. Fixture version 15 has 72 cases, 41 dedicated manual cases, 50 unperformed manual entries and 27 linked criteria. | Six focused tests passed, followed by all 93 expanded laboratory tests; build and whitespace checks passed. Physical-device checks remain deferred. |

| November 22, 2026 | Listener-only discovery feasibility | Synthetic read-only Chrome CDP experiment detects direct click listeners but cannot attribute document-delegated behavior to intended controls. Added CONTROL-DISCOVERY-PROPOSAL.md with optional user-started debugger inspection versus retaining passive discovery. No feature/schema changes implemented. | Pending user choice: optional deeper discovery or retain passive scanning only. |

| November 22, 2026 | Optional listener discovery | User approved the optional mode. Additional checks offers explicit start/cancel; bounded debugger inspection finds direct/open-shadow interaction candidates without invoking handlers. Strict sanitized evidence, actor/run/scan IDs, immutable result snapshots, compact event/history support, mapped freshness and saved scope limits are implemented. Normal scans remain passive. Keyboard ownership remains reserved through detach. | All 309 browser tests passed before final ledger/navigation refinements; all 52 final discovery/history/compact/keyboard tests then passed independently. Build and whitespace checks passed. Complete relevant-element enumeration remains open for delegated targets, inaccessible roots/frames, hidden states and limits. |

| November 22, 2026 | Same-scan concurrency integrity | Fixed pending coalescing and older-panel saves losing independent same-scan review/discovery evidence. Merges retain per-decision actors, newer keyboard/text-spacing/discovery results and original immutable submissions. Equal-time contradictory statuses now stop with REVIEW_CONFLICT; queue/current file remain unchanged. | All 316 browser tests passed, including held-write concurrency, actor/verification preservation and existing restoration/history checks. Build and whitespace checks passed. Pending choice: explicit new auditor confirmation versus selecting an existing conflicting decision. |

| November 22, 2026 | New conflict confirmation; stopped for night | User chose new auditor confirmation. Implemented an explicit dialog, independent actor/time, preservation of originals and guards against changed queued/disk decisions. | Fifteen focused confirmation/concurrency tests passed before a final small provenance adjustment. Full 325-test verification was interrupted at the user stop request; build and final documentation reconciliation remain for resumption. See RESUME-NOTES.md. |

| November 23, 2026 | Resumed confirmation verification | Resumed from the saved stop point. Reconciled confirmation workflow documentation with the user-approved new auditor decision; prior records/scan identity remain unchanged and internal guards protect changed sources. Added the native NVDA dialog follow-up. | All 325 browser tests passed; build and whitespace checks passed. No NVDA or physical-device checks started. |

| November 23, 2026 | Bounded negative NVDA regression prepared | Added an opt-in announced/unannounced/announced sequence using the installed Guidepup capture API, five-second sampled observation windows, a capture deadline and pre/post focus/speech probes. Evidence retains only synthetic matching snippets and bounded observations. | Eight model-only helper tests passed; syntax check and NVDA test discovery list four tests successfully. No screen reader was started. Actual execution requires an available interactive desktop. |

| November 23, 2026 | Real NVDA attempt: native focus denied | Ran the approved negative-status regression at rate 30. Attempts failed before status observation because the native fixture window was not foreground, despite DOM focus. Added boolean-only native PID/title checks and bounded targeted activation; the exact test window was found but Windows denied activation. Prepared an explicit sixty-second manual-focus mode while preserving native/spoken title verification. | No negative speech result is verified. Failed-run cleanup left no NVDA process/relay. Syntax/test listing pass. Pending question: unlocked desktop and user click of the test Chrome window. |

| November 23, 2026 | Real NVDA verification completed | User approved execution and a manual-focus setup. Fixed targeted native browser PID/title readiness without weakening native/spoken title checks. Bounded negative status sequence passed with both speaking positive controls; the three existing pilots then passed at rate 30. Preserved sanitized historical evidence in screen-reader-tests/evidence/2026-11-23-nvda.json. | One real-NVDA test passed, followed by three pilot tests passed. NVDA/relay cleanup verified. Browser baseline 325 tests and eight helper-model tests passed earlier; human/Edge/physical-device checks remain open. |

| November 23, 2026 | Conflict-aware read integrity | History restoration and site reporting now withhold equal-time contradictory approvals/confirmations, disclose bounded source decisions and retain originals unchanged. Current-scan element disputes block inferred criterion approval; keyboard recovery cannot reintroduce a withheld assessment. Distinct latest keyboard runs with identical start times are disclosed rather than selected by order. | All 344 browser tests passed after restoring storage-only single-source compatibility. Twenty-four final read/inspector/cancellation/workflow checks passed after notice freshness refinements. Build and whitespace checks passed. Pending decision: fresh traversal versus explicit transcript selection for tied run identities. |


- [x] Require a fresh completed keyboard traversal to replace distinct runs with tied latest start timestamps (user decision: Fresh). Keep interrupted attempts incomplete, preserve original evidence, and require separate human assessment of the replacement.

- [x] Reject unsupported nested fields in historical/imported JSON before new staging/export/archive (user decision: reject). Context-specific key schemas guard reports, diagnostics, reviews, arrays and keyed collections. Saved-folder readers disclose invalid reports; originals remain unchanged. Supported legacy alternative-text normalization remains separate.


| November 23, 2026 | Unsupported nested-field rejection | User selected rejection. Added context-specific report field/container checks before intake, cached coverage replacement, preservation, queue mutation and archive/export; saved-file reads and overwrite guards reject unsupported inputs without rewriting originals. | Corrected full suite: 353 browser tests passed. Five final field-boundary checks passed, including a correctly hashed unsupported compact payload. Build and whitespace checks passed. |


| November 23, 2026 | Page-title and bypass laboratory coverage | Added five title scenarios (absent/descriptive/misleading and updated/stale view titles), plus four related two-page bypass scenarios (missing, working skip, broken destination and headings/landmarks). Independent keyboard tests verify actual focus and reset behavior. The broken-link example exposed axe bypass accepting fragment-link presence without destination validation; it remains a known failing manual case. Fixture version 17: 81 cases, 36 automated comparisons, 45 dedicated manual cases, 55 unperformed human records, 29 linked criteria and 26 without dedicated fixtures. | Seventeen focused checks passed, then all 108 version-17 laboratory checks passed. User selected a separate Needs Manual Review finding; implementation followed. No automatic criterion failure has been added. |


| November 23, 2026 | Fragment-navigation review candidates | User approved a separate Needs Manual Review finding. Added a thirteenth passive supplemental check for rendered same-document fragment links with unresolved destinations, with literal/decoded IDs, named anchors, base URL handling, bounded structural/boolean output and explicit limitations. No link activation, automatic criterion failure or automatic Pass. Fixture version 18 maps the broken-link case to one supplemental review candidate; 81 total cases, 37 comparisons, 44 dedicated manual cases and 55 unperformed human records. | Thirteen focused checks and five final fragment/privacy/inspector checks passed. The 373-test run passed 372 tests; its only failure was the old twelve-check count in the browsing test. Updated that assertion and all six browsing checks passed. Build and whitespace checks passed. |


### Confirmed extension direction — separate frame audits

Current scans set iframes=false; completeness counts all excluded frames, and structural locators/inspector resolution traverse the top document and open shadow roots only. Keyboard traversal stops at a frame boundary. Existing parent audit identity does not describe a child document's embedding context.

User selected separate audits. The inspector now guides independently openable frame-page audits while retaining the parent scope limitation and manual review of embedding interactions and srcdoc/inaccessible content. A focus action opens the full-page scope review without recording a decision. The warning remains after explicit scope approval. Same-origin child scanning within the parent is outside this direction; frame scans and automatic frame navigation remain disabled.


| November 23, 2026 | Separate frame audit guidance | Implemented the user-selected separate-audit direction with a persistent excluded-frame disclosure, standalone versus embedded-context instructions and a full-page scope review focus action. Parent evidence remains separate; no frame URLs/content are collected or opened by the guidance. | Eleven frame/scope/coverage checks passed. Build and whitespace validation recorded in resume notes. |


| November 23, 2026 | Hover/focus-content laboratory coverage | Added five isolated 1.4.13 scenarios: complete interaction, non-dismissible obscuring popup, non-hoverable popup, expiry while focus/hover remains, and static-help contextual non-applicability. Browser checks verify pointer, focus, overlap, bounded time and reset conditions independently of scanner output. | Nine focused checks passed. After making time assertions deterministic, all 384 browser tests passed; build and whitespace checks passed. Version 19: 86 cases, 37 comparisons, 49 dedicated manual cases, 60 unperformed human records, 30 linked criteria and 25 without fixtures. |


### Confirmed hover/focus scope — passive and active

The new 1.4.13 laboratory fixtures are controlled examples. Production candidate discovery currently has no dedicated tooltip check. A passive first step can list declared role=tooltip elements and associated triggers, including known hidden states, with structural/boolean evidence only; native title tooltips are a user-agent exception. This would not evaluate dismissal, hoverability or persistence.

An alternative is a separately opt-in interaction test that actually hovers and focuses selected controls. That requires defined target selection, state restoration/cancellation and disclosure that application event handlers can run. Neither direction should automatically approve a criterion or infer complete coverage. User selected both. Passive discovery and a separate one-trigger native interaction test are implemented. Active tests require an explicit selection and Begin, preserve checkpoints/final evidence, and leave criterion decisions manual.


| November 23, 2026 | Passive and active tooltip review | User requested both modes. Added declared-tooltip/trigger candidates, explicit one-trigger preparation/Begin/Stop, native pointer/focus/Escape observations, strict source-bound evidence, compact checkpoints and restart recovery, preserved final snapshots/events, and same-scan merging of later active runs. | Full 398-test browser run passed. After final identity/recovery hardening, 61 focused preservation/debugger/tooltip checks passed, followed by three final UI/keyboard checks. Build and whitespace checks passed. Fixture version 20: 86 cases, 39 comparisons, 47 dedicated manual cases and 60 unperformed human entries. |


### Confirmed tooltip coverage — explicit custom pairs

User selected explicit pairing. The inspector now offers a bounded structural-path chooser for separate trigger and popup elements, including hidden popups. Confirmation is required before Use selected pair; Prepare and Begin remain separate. Changes to selected elements invalidate the draft, and a new scan clears it. Active evidence records declared-association or auditor-selected-pair provenance; missing legacy provenance stays unknown. Every selected pair remains human-attributed observation, not a proven relationship or criterion verdict. Handler-source inspection and automatic relationship inference remain excluded.


### Confirmed active-tooltip reporting — per trigger

User selected per trigger. Implemented up to 100 distinct trigger results per source scan, with independent retesting, immutable original attempts, stale-copy merging, saved inspector reconciliation and per-trigger JSON/HTML reporting. Latest finish time, then start time, selects current evidence. Materially conflicting equal-time runs are withheld on read and block writes until a fresh later test resolves the subject. New scans do not inherit older active observations. Existing archives remain unchanged.


| November 23, 2026 | Per-trigger active tooltip evidence | User selected per trigger. Implemented independent latest results, 100-trigger bounds, stale-copy reconciliation, source-scan separation, immutable original attempts and conservative equal-time conflict handling in current and read-only reports. | Full 410-test run passed; after final save-response reconciliation, all 19 focused per-trigger/site-report checks passed. Build, syntax and whitespace checks passed. NVDA/Edge manual checks remain unperformed. |


| November 23, 2026 | Explicit custom tooltip pairs | User selected Explicit. Added bounded structural selection, hidden popup support, renewed confirmation after edits, stable-object/path guards, scan-local drafts and separately attributed selection provenance in active evidence/history/site reports. | 51 focused checks passed, then two final chooser checks and 15 final provenance/schema/reporting checks passed in separate overlapping runs. Build, syntax and whitespace checks passed. NVDA/Edge human verification remains open. |

### Confirmed custom-pair suggestions — later scans

User selected suggestions. Implemented read-only projection of prior custom-pair paths from the same filename, page path, page/state identities and earlier source scans with recorded observations. The chooser loads local suggestions and offers an explicit verified-archive search. Suggestions remain unselected until chosen and require fresh confirmation. Missing/currently changed paths are disabled; 100-suggestion, 200-visible-match and 5,000-element scope limits remain explicit. Selecting a suggestion never copies observations/decisions or starts a test. Current drafts still clear on a new scan.


| November 23, 2026 | Historical custom-pair suggestions | User selected suggestions. Added exact-scope read-only historical path projection, fresh selection/confirmation, disabled unavailable paths, explicit verified-archive search, scoped disclosures and asynchronous dialog guards. No observations/approvals are copied into new scans. | All 433 browser tests passed; one final chooser cleanup/reconfirmation check passed after the last UI change. Build, syntax and whitespace checks passed. Actual NVDA/Edge checks remain unperformed. |

### Confirmed next scope — broader laboratory

User selected laboratory coverage. Dynamic popup capture/rebinding remains deferred and those cases stay manual. Versions 21 and 22 add seventeen independent sensory/orientation/context/reading-order/color scenarios, linking six previously unrepresented criteria. Versions 23–24 expand to all 55 linked criteria with scoped simulations/worksheets; no new whole-criterion approval is inferred.


| November 23, 2026 | Broader laboratory coverage: versions 21–22 | User selected laboratory coverage. Added seventeen sensory/orientation/reading-order/color/focus/input scenarios, with independent behavior checks and human-only contextual verdicts. Updated manifest, coverage, blank reviews, manual protocol and work follow-ups. | All 148 laboratory/scenario checks passed together. Version 22: 103 cases, 39 automated comparisons, 64 dedicated manual cases, 77 unperformed human records, 36 linked criteria and 19 without dedicated fixtures. Build, syntax, manifest and whitespace checks passed. Physical-device orientation/reflow matrix is pending user clarification. |


| November 24, 2026 | Complete independent laboratory/architecture work | Expanded versions 23–25 with 48 scenarios for the remaining 19 previously unlinked criteria. All 55 now have scoped cases or worksheets; no complete criterion is certified. Corrected the label-in-name pair to the existing axe rule. Added synthetic spoken-description/live-stream/autoplay/non-flashing analysis assets and tests, read-only offline evidence validation, measured stage profiling and strict local ZIP/checksum preparation. Reconciled implemented Phase 0 supplement and standalone release-preparation items against evidence. | Corrected full browser run: 527 passed. Five additional offline-validator tests, one package-integrity test and two optional stress checks passed separately. Real NVDA: four Chrome and four Edge assertions passed in separate runs at rate 30; sanitized records retained. Manifest/build/syntax/whitespace verified. Current lab: 151 cases, 41 comparisons, 110 dedicated manual cases and 123 unperformed human entries. External app/retention/publication decisions and actual human evaluation remain open. |

| November 24, 2026 | Final combined verification and handoff | All independent changes were verified together, including local package integrity and offline validation. Saved the complete synthetic laboratory run as laboratory/evidence/2026-11-24-run.json for historical dashboard comparison. | Final npm test: 533 passed in 4.2 minutes. Separate actual-NVDA runs: 4 Chrome + 4 Edge passed. Optional stress: 2 passed. All 123 human entries remain unperformed. Questions/decisions requiring external authority or human evaluation are held in WORK-FOLLOW-UPS.md. |


## Recommendation acceptance — November 24, 2026

The user accepted all Q01–Q20 recommendations in [the decision worksheet](REMAINING-QUESTIONS-AND-RECOMMENDATIONS.md). Treat the recommended approaches as selected preferences; do not repeat those design questions. Continue independent work where prerequisites are available. Missing organizational facts, policy approvals, named owners, environments and actual human verification remain outstanding; acceptance does not authorize external messaging, publication, application access or database execution. Automatic retention cleanup remains disabled, and unperformed reviews remain not-tested.


## Closeout progress — November 24, 2026

Added the read-only human-review validator and [its guide](MANUAL-REVIEW-VALIDATION.md): four focused tests passed; blank template validation reports 123 not-tested, zero passes and no verified human results. Manifest validation still reports 151 cases/55 criteria. No human evidence was fabricated or rewritten. Reconciled seven completed/scoped tracker entries (manual retention, implemented scanner regression validation, compact payload deduplication and four extension-side reporting contract requirements); external deployment and complete enumeration remain open. See [the closeout checklist](PLAN-CLOSEOUT.md) for actual human/environment requirements, workplace dependencies and deliberately bounded engineering scope. The previous 533-test combined run remains separate from these four new tests; no new full-suite total is claimed. Recommendations are accepted; missing facts and organizational authorization remain required for dependent work.
