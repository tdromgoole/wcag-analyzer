# Access Lens Regression Laboratory

Check copied human-review worksheets read-only with `npm run validate:manual -- "path/to/review.json"`. See [the validation guide](../MANUAL-REVIEW-VALIDATION.md) for statuses, required evidence and limits. This never performs reviews or updates dashboard/extension results.

A local synthetic fixture site. It is separate from the extension build and never requires the secured application, application source, database, credentials or live user data. The laboratory is not published or deployed.

## Open the laboratory

1. Run `npm run lab` from the repository.
2. Open **http://127.0.0.1:4178/laboratory/**.
3. Filter by expected outcome and open a scenario's isolated page.
4. To inspect it with the installed extension, use the normal extension toolbar action. Follow the fixture's manifest instructions and environment assumptions.

Stop the server with Ctrl+C. Port 4178 is shared with the existing Playwright test server; reuse the existing instance rather than starting another on the same port. Only loopback is bound. The default synthetic page at `/` remains unchanged for existing tests.

## Run expected-versus-actual checks

Run `npm run test:lab`. The command now includes all laboratory-prefixed test files: manifest/export comparisons and independent fixture behavior checks. Playwright validates the manifest and coverage index, opens each fixture, applies declared interactions, and runs the real scanner/export pipeline. The default profile uses headless Chrome at 1280 × 800 without extension screenshot capture permission or screen-reader automation. Browser audio output is muted. A separate media test profile additionally permits autoplay to observe policy-dependent behavior, while its output remains muted.

The reporter writes `test-results/laboratory-run.json`. Load it with **Load recorded run** on the dashboard. The file includes scanner/engine versions, manifest/fixture versions, run and scan IDs, viewport, timestamps, per-case comparisons and outstanding manual evaluation. It contains synthetic run metadata rather than production page reports. Generated results and screenshots are ignored by Git.

The dashboard labels unrun scenarios as expectations, recomputes comparisons against current expected counts, flags version mismatches, and treats all loaded runs as historical evidence whose freshness must be established by rerunning. It does not authenticate uploaded files or certify conformance.

## Current scope

- 177 isolated scenarios; fixture version 27. All 55 criteria have at least a scoped fixture or analysis worksheet, not a complete evaluation.
- 50 automated expectation comparisons, including review candidates and rule-level non-applicability; 127 dedicated human evaluations remain outstanding. Thirteen additional automated review-candidate cases also have blank human review entries; matching their scanner expectations does not complete that review.
- All 55 criteria have explicit dispositions. All 55 now have partial/manual fixture links (18 partial and 37 manual-only). Flashing coverage is non-rendering analysis practice, and live media/authentication include explicitly scoped simulations. Existing scanner regression tests provide additional behavior coverage but are not silently counted as complete laboratory coverage.
- Passing a rule's element check does not pass a complete WCAG criterion. Inapplicable rule output does not establish page-wide non-applicability.
- The gradient scenario deliberately uses the no-capture profile and expects an incomplete measurement; screenshot-enabled contrast remains covered by the existing separate contrast tests.
- The unannounced dynamic status fixture is a known failing example. The automated test confirms the criterion stays incomplete; it never claims that a screen-reader review ran.

## Maintain cases

Keep expectations in `manifest.json` separate from actual results. Each case has a stable ID, category, criterion references, isolated fixture route, known condition, expected scanner method/outcome, scoped rule/target counts, interaction steps and human instructions. `coverage.json` accounts for the complete criterion catalog, with partial, manual-only or not-yet-covered dispositions.

Run `node laboratory/validate-manifest.js` after edits. Bump `fixtureVersion` when changing fixture behavior or expected outcomes, and update reciprocal coverage links. Reuse existing proven scanner fixtures where possible. Add passing and failing pairs and meaningful manual/non-applicability cases without inventing whole-criterion coverage. Avoid putting intentional failures in the dashboard.

Run `node scripts/sync-laboratory-coverage.js` to regenerate the criterion-to-case index after manifest changes. It labels linked coverage partial/manual-only and never declares a criterion complete. Table header-association cases scope the result to the table element because axe reports `td-headers-attr` at table level, not once per cell.

### Responsive test conditions

Cases may override the manifest's default viewport. Reflow examples explicitly run at 320 × 800 CSS pixels; their observed viewport is saved in each result, and the dashboard refuses a matched comparison when the recorded viewport differs. Geometry assertions verify deliberate overflow versus wrapping, but do not establish complete zoom/reflow conformance or preserved functionality in every state. See [W3C reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).

Pointer examples use 10 × 10 pixel controls separated by 2 pixels as a negative condition, and 44 × 44 pixel controls as a generous positive condition. The AA minimum is 24 × 24 CSS pixels or a qualifying exception; 44 is not the AA minimum. The small-target case deliberately avoids relying on the spacing/inline exceptions. See [W3C target-size guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

### Form validation and text spacing

Validation fixtures reveal an error after activating Validate code. Independent browser assertions check visible feedback, invalid state, correction text, and whether the field's description reference resolves to the error element. Actual identification, guidance and announcement assessments remain outstanding.

Text-spacing fixtures run the existing `accessLensChecks.textSpacing()` API. Counts are scoped to the target paragraph: one new clipping candidate for the constrained case and zero for the flexible case. Tests verify exact inline-style restoration and prevent either measurement from becoming a whole-criterion Pass. The manifest's `spacing` method represents measured review candidates, not a new automated WCAG verdict.

### Image buttons and graphical controls

Image-input pairs test `input-image-alt` with missing versus functional alternatives. Graphical-arrow pairs both pass accessible naming, while their solid fills fall on opposite sides of the 3:1 contrast threshold. Independent tests check those fixture colors, native keyboard activation and expanded state. Criterion 1.4.11 remains manual-outstanding: naming, text contrast and a solid-fill calculation do not establish all relevant graphical/control states or exceptions. See [W3C non-text contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

### Multimedia review candidates

Four scenarios use checked-in synthetic WebM clips: missing captions, a captions track, a subtitles track requiring interpretation, and silent video. Independent browser tests decode the clips, verify audio-track presence/absence and load the caption cue. Playback in those tests is muted.

The supplemental check measures caption-track presence only. It cannot establish caption accuracy, synchronization, meaningful sound coverage, or whether audio exists. Even the silent example remains a review candidate until its criterion-specific non-applicability is established. See [asset provenance](assets/README.md) and the blank manual review records.

### Keyboard focus conditions

Four focus cases use a manifest `press` step to Tab from the start button to the target. Browser tests verify retained keyboard focus, focus-visible state, the intended outline difference, opaque-cover geometry and stacking, and forward/reverse recovery. Screenshots support visual fixture inspection. These observations do not complete the manual evaluation.

The hidden-indicator example suppresses focus styling without removing keyboard focus. The obstruction pair concerns whether the focused component itself is entirely hidden by author-created content; partial obstruction is a separate condition. See W3C guidance for [Focus Visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) and [Focus Not Obscured (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html). Use the per-case instructions for visual review; NVDA speech is not a substitute for observing these visual conditions.

### Timing and multi-page processes

Timers start only on request and expire after 30 seconds. The extension example warns immediately and allows ten keyboard-operable extensions, each restarting the 30-second window. The fixed-limit negative example offers no way to preserve the active attempt beyond expiry. Reset abandons the attempt and stops its timer. Independent tests advance Playwright's browser clock; they do not verify actual warning perception or speech. See [W3C timing guidance](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html).

The two-page process carries only the fixed synthetic value Cedar Loop in tab-local session storage. The negative confirmation page requires re-entry; the positive page auto-populates it. Direct entry without the first step redirects to the start. Completion/reset clears the temporary value. Tests assert both actual navigation and the evaluated page; dashboard imports from the wrong evaluated state cannot appear matched. See [W3C redundant-entry guidance](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html).

### Opt-in keyboard cycle

The deliberate trap is inactive until Start is chosen. It cycles Tab/Shift+Tab between two controls. Read its warning first: recover with browser Reload (Ctrl+R), or click Reset with a pointer. Browser shortcuts are not intercepted. The paired positive example allows normal forward/reverse exit. Tests use bounded navigation and verify reset/reload recovery; they do not complete human evaluation.

### Optional stress profile

Open [the combined stress page](stress.html) and generate 10, 40 or 100 groups of image, button and form pairs. It starts empty and can be cleared. It is separate from the isolated manifest and contributes no new criterion coverage.

Run `npm run test:lab:stress` for the separate 10/100-group profile. It checks scoped positive/negative rule counts through the real scanner/export pipeline and attaches measured timings as observations. It has no timing pass threshold and does not run NVDA. The default browser suite does not include this optional lane.

For scanner accuracy/performance changes, run the relevant existing regressions and `npm run test:lab`. Broader criterion coverage remains planned; existing examples do not exhaust each criterion.

## NVDA verification at work

The selected manual environment is NVDA with Chrome or Edge. Follow [the manual protocol](manual-nvda.html), which references the official NV Access guide for keyboard modes. Copy [the blank evidence template](manual-record-template.json) and record the installed versions and actual observations. Test each browser separately if both are in scope. The user will perform these checks at work; [the workplace checklist](../WORK-FOLLOW-UPS.md) tracks them.

The default browser-only suite checks the status-region DOM and retained trigger focus, managed dialog entry/close/return focus, deliberate missing-focus condition, and native/pointer-only action behavior. It does not listen to NVDA or change human evaluation results to Pass. All template entries remain not-tested; browser-only runs continue to report manual-outstanding for dedicated human cases.

### Verified local real-NVDA lane

[Guidepup](https://www.guidepup.dev/docs/screen-reader-testing/testing-nvda) controls real NVDA in a separate opt-in Windows/headed-browser lane. Run `npm run test:nvda` on an unlocked interactive desktop. Three local Chrome tests verify heading speech, an actual live-status announcement, and managed-dialog naming/focus/closing. Their evidence is separate from the browser-only manifest comparisons and does not complete the blank human reviews.

**Current setup:** User resumed testing on November 20. All three tests passed in two consecutive complete runs with NVDA 2026.3 and Chrome 157. Exact foreground matching, bounded navigation and verified loopback relay bindings replace the earlier failed setup. Edge, negative announcement regressions and workplace human checks remain open. [NVDA setup notes](../NVDA-SETUP.md) document versions, timeout compatibility shim, evidence and cleanup. Browser-only commands do not invoke NVDA.

Fixture version 11 adds default-page-language and user input-purpose examples. A valid language token does not establish that it matches the content; a field for someone else’s email is not automatically a current-user input-purpose failure. These contextual cases remain manual. Normative context and interpretation: [W3C Language of Page](https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html) and [W3C Identify Input Purpose](https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html). New blank manual template entries are not completed reviews.

Fixture version 12 uses Spanish alongside English for language-of-parts cases: marked, missing, explicitly wrong, syntactically invalid and proper-name exception examples. Pronunciation checks remain unperformed human reviews; validate markup independently of speech. The page-language mismatch example now declares Spanish consistently with this choice. [W3C Language of Parts](https://www.w3.org/WAI/WCAG22/Understanding/language-of-parts.html) documents the relevant exceptions and speech-evaluation limitations.

### Dragging alternatives

Three manual scenarios compare drag-only movement, an equivalent Move button, and a keyboard-only alternative. Browser checks exercise actual drag/drop, button and keyboard movement, reset and reload. Keyboard access alone does not establish the required single-pointer alternative. These desktop observations do not verify physical touch behavior or complete the manual assessment. See [W3C dragging guidance](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).

### Desktop gesture and motion simulations

The user selected desktop simulations first on November 22. Path-based navigation and two-pointer zoom each have examples with and without an equivalent button. Tests use mouse movement for the horizontal path and synthetic touch PointerEvents for spreading; cancellation and reset are checked. See [W3C pointer-gesture guidance](https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html).

Three motion cases isolate missing equivalent UI, missing disable setting, and both controls present. A separate instrumentation panel starts synthetic orientation input; it is outside the evaluated example and does not count as its alternative UI. Real sensor events are ignored and no sensor permission is requested. Tests check repeated-event suppression, disable/re-enable, independent button operation and reset/reload. See [W3C motion-actuation guidance](https://www.w3.org/WAI/WCAG22/Understanding/motion-actuation.html).

Browser event simulation does not verify physical touch, sensor APIs, permission prompts or device/browser compatibility. All 50 human-review entries remain unperformed. Physical-device follow-ups are tracked separately in WORK-FOLLOW-UPS.md.

### Pointer cancellation

Three manual examples distinguish a committed down-event action, native click/release activation, and a temporary press preview reversed on release. Browser tests inspect state while the button is still held, release outside to abort, cancellation, keyboard activation and preview blur cleanup. Reset is outside the evaluated example; it is not an application undo. See [W3C pointer-cancellation guidance](https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation.html). Physical touch and criterion-wide review remain unperformed.


### Page titles and bypass blocks

Version 16 added five title cases: absent, descriptive, unrelated nonempty title, and updated versus stale titles after a view switch. A passing document-title check does not establish descriptive correctness. View changes are explicitly activated and resettable; no live application or personal data is involved. See [W3C Page Titled guidance](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html).

Version 17 adds four two-page bypass scenarios. Working skip links are tested with native Tab/Enter, including the next tab stop after the content target. Missing mechanisms and broken destinations are contrasted with a page using headings/landmarks without a skip link. Both related pages repeat the same navigation block. The initial broken-link check exposed a bundled axe heuristic limitation: bypass accepts fragment-link presence without checking destination existence. The known condition remains failing; its expected result is manual review, with an independent regression demonstrating the engine pass does not approve the criterion. No human NVDA results are claimed. See [W3C Bypass Blocks guidance](https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html) and [Technique G1](https://www.w3.org/WAI/WCAG22/Techniques/general/G1).


Version 18 retains the same 81 scenarios and adds an Access Lens fragment-navigation expectation to the broken-destination case: one manual-review candidate, with the whole criterion still unapproved. Thirty-seven comparisons and forty-four dedicated manual scenarios are distinct from the 55 unperformed human records. The same-document check respects literal/decoded IDs, named anchors and base URLs, while excluding other documents, route-style hashes and text-fragment-only navigation. It neither activates links nor proves that existing targets support successful focus movement.


### Hover and focus content

Fixture version 19 adds five 1.4.13 examples: a dismissible/hoverable/persistent help popup, obscuring content that ignores Escape, content that disappears on pointer transfer, content that expires after 2.5 seconds, and always-visible static help. The static interaction is a contextual non-applicability example, not an automatic criterion Not Applicable decision. All five require human review; their blank records remain unperformed.

Independent browser checks verify pointer transfer, focus remaining on the trigger during Escape, genuine geometric overlap with meaningful content, reset/reload behavior, and bounded timing using a controlled test clock. These assertions do not verify all visual/magnification conditions, speech output or whole-criterion conformance. Reset is laboratory instrumentation, not an application dismissal mechanism. See [W3C Content on Hover or Focus guidance](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html).


Version 20 adds scoped passive tooltip comparisons to the complete and static-help cases: one declared trigger candidate versus zero. Both retain a Needs Manual Review outcome; static help does not become an automatically confirmed Not Applicable criterion. The separate tests/tooltip.spec.js lane drives native CDP pointer/focus/Escape input against all four declared-tooltip behavior examples and checks strict evidence, cancellation, restart recovery and the inspector workflow. Those regressions do not create human NVDA evaluations or whole-criterion approvals.


Explicit-pair regressions remove the synthetic hover fixture association attributes in test setup, then verify native interaction and immutable selection provenance independently of passive discovery. The chooser includes hidden/open-shadow popup paths, requires explicit confirmation and leaves all human verdicts outstanding. These test-time variants do not add manifest cases or change fixture version 20 counts.


### Sensory instructions, orientation and predictable context changes (version 21)

Ten new scenarios link 1.3.3, 1.3.4, 3.2.1 and 3.2.2 for the first time. All ten remain dedicated manual evaluations; existing automated comparisons stay at 39. At version 21, the blank human template had 70 entries; version 22 expands it to 77.

Sensory examples compare identically named controls identified only by round/square appearance with named Lake route/Hill route controls. A passive specimen provides scoped non-applicability practice, not automatic page-wide Not Applicable. Shape may supplement an adequate name; it must not be the only operating identifier. See [W3C Sensory Characteristics](https://www.w3.org/WAI/WCAG22/Understanding/sensory-characteristics.html).

Orientation examples compare an ordinary task hidden by a portrait media query with a task available at both 390×844 and 844×390 CSS pixels. Independent tests verify actual visibility, keyboard operation and state across resizing without reload. These are author-CSS simulations, not physical-device rotation or operating-system orientation-lock tests. No essential-orientation exception is claimed for this ordinary task. See [W3C Orientation](https://www.w3.org/WAI/WCAG22/Understanding/orientation.html).

On-focus examples contrast opening/moving focus into a dialog merely from Tab focus with waiting for explicit activation. The negative example is one-shot until Reset/reload, so Escape/Close and normal reverse/forward traversal provide bounded recovery. On-input examples distinguish an unadvised checkbox-triggered dialog, an explicit Apply action, and a visible programmatically linked advance warning. Advice must precede use; a content update is not automatically a context change. See [W3C On Focus](https://www.w3.org/WAI/WCAG22/Understanding/on-focus.html) and [On Input](https://www.w3.org/WAI/WCAG22/Understanding/on-input.html). Browser tests verify these fixture behaviors independently of scanner output. Actual speech, context, usability and complete-criterion judgments remain unperformed.


### Meaningful sequence and use of color (version 22)

Seven further manual scenarios add first links for 1.3.2 and 1.4.1. Dependent form instructions have either an incorrect source/accessibility order repaired only by CSS, or matching meaningful source/visual order. A separate independent-card example demonstrates that different relative orders can remain meaningful; reordering is not an automatic failure. Browser assertions inspect DOM, actual geometry, accessibility-tree text and the result of removing CSS ordering. Actual NVDA reading remains unperformed. See [W3C Meaningful Sequence](https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html).

Color cases compare red/green-only route statuses, visible Closed/Open alternatives, an ARIA-only repair that still lacks visible status cues, and matching decorative borders that convey no status. Tests verify actual colors, similar-lightness bounds, visible text, accessible labels and behavior with both borders neutralized. An accessible name is not a visible alternative for sighted users who cannot distinguish colors. Decorative non-applicability is scoped to those borders; no page-wide applicability or conformance is inferred. See [W3C Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html).


### Remaining criteria represented: versions 23–24

Version 23 adds 32 manual scenarios for text resizing, images of text/logotypes, character shortcuts, auto-updating information, meaningful headings/labels, label-in-name, input instructions, synthetic stored-record deletion, mock authentication and four related-page consistency/navigation sets. Text resizing changes root font metrics and is not native browser zoom. Deletion uses only two fixed synthetic routes in tab-local session storage; the negative has no author undo, while review/correction and persistent Undo are separate positive flows. Mock authentication has no real accounts and must never receive real credentials. Its manager metadata/paste observations do not certify actual password-manager integration.

Version 24 adds 16 manual media/analysis scenarios: audio-only and silent video alternatives; full text versus synchronized spoken description; local live MediaStream caption examples; a bounded 4.2-second quiet-tone autoplay specimen; and static non-flashing event worksheets. Browser policy can block autoplay, and process muting is test containment rather than an author compliance control. Direct manual opening of an unmuted autoplay specimen can play the short tone. No strobe is ever rendered by the flashing worksheets; counting modeled events is not a general/red-flash threshold classifier. Real rendered-media analysis remains outstanding.

At version 24, 125 human entries were unperformed and 39 automatic comparisons were defined. Version 25 correctly maps the label-in-name mismatch/matching pair to the existing axe rule: current totals are 41 comparisons, 110 dedicated manual evaluations and 123 blank human entries (including 13 review-candidate cases). No performed human record was removed. Real device, magnification, voice-control, manager, caption quality/synchronization, audio audibility and media threshold judgments remain external human work. Tool/browser versions, actual environment and uncertainty must be recorded.


A historical complete version-25 browser baseline is available at [evidence/2026-11-24-run.json](evidence/2026-11-24-run.json). It came from the passing 533-test combined run, with 41 matched automated comparisons and 110 manual-outstanding cases. Load it on the dashboard for comparison; it is historical evidence, not current verification or a completed human review.


### Repeated components and representative sampling

Open **Repeated components and sampling** in the scenario library, or open `/laboratory/fixtures/sampling/workspace.html` while the local server is running. Fifteen specimens share a table renderer but vary records, empty/large result sets, long content, sorting, pagination, selection, loading errors, surrounding overlays and complete review processes. Intentional counterexamples include a missing accessible name, clipped text and an unnamed row action after row 100.

Run `npx playwright test tests/laboratory-sampling.spec.js` for behavioral and production-scanner comparisons, or `npm run test:lab` for all laboratory checks. These tests prove distinctions the future sampling tool must preserve; they do not implement automatic component grouping or approve representative coverage in production. The synthetic `data-lab-family` and row markers are laboratory ground truth and never production identity. They are excluded from exported scan evidence.

The versioned [sampling contract](sampling-contract.json) records the expected variants and acceptance requirements: grouping suggestions only, explicit auditor confirmation before representation, no inherited pass for an untested instance, preserved per-instance/state evidence and defects, content-dependent checks and complete selected processes. Same DOM shape can have different content, naming, clipping and focus visibility. Baseline reviews remain separate from other records’ results. Represented coverage must remain distinguishable from a performed test. Human judgments about meaning, equivalent behavior and sample adequacy remain outstanding.


Div-based news cards extend the sampling workspace with eleven additional specimens modeled on a thumbnail/headline/excerpt/metadata layout. They include long headlines, optional images/metadata, nested divs, responsive stacking, repeated alternative text, clipping, unnamed links and missing image alternatives—including a defect in card 137. Run `npx playwright test tests/laboratory-card-sampling.spec.js` to compare the true card boundaries with nested layout containers and preserve per-card naming, alternative-text, wrapping and keyboard evidence. Component-family markers remain test-only ground truth; the production grouping tool is not yet implemented.
