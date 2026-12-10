# State-contrast investigation and proposed implementation

**Date:** December 9, 2026

**Status:** Approved by the user and implemented. Verification is recorded in
[the repair report](laboratory/STATE-CONTRAST-REPAIR.md). The investigation and
proposal below retain the reasoning presented for review.

## Scope and project instructions

This investigates only the native hover/focus contrast mismatch documented in
[CHECK-LAB-GAPS.md](laboratory/CHECK-LAB-GAPS.md). Discovery followed
[DEVELOPMENT-PLAN.md](DEVELOPMENT-PLAN.md),
[PHASE-0-PLAN.md](PHASE-0-PLAN.md), and
[PLAN-CLOSEOUT.md](PLAN-CLOSEOUT.md): understand the demonstrated defect first,
obtain review before implementation, preserve technical evidence and historical
compatibility, and never infer accessibility from absent findings. No applicable
AGENTS.md was found.

## Findings before implementation

1. `state-contrast-background.js` activates real normal/hover/keyboard-focus states
   through the debugger, verifies activation, and owns cleanup. Successful state
   activation does not authorize screenshot capture.
2. `state-contrast.js` asks `features.js:secondPass` to resolve a synthetic
   incomplete text-contrast result. `contrast.js` requires a real capture before
   accepting its measurement. The outline path also requires pixel verification.
   Capture failure correctly leaves text **unresolved** and the outline
   **unsupported**, rather than substituting computed styles as proof.
3. The native lab harness in `tests/check-laboratory-native.spec.js` grants only
   localhost host permission and injects the extension programmatically. It does
   not invoke the toolbar action to grant `activeTab`. In this Chrome environment,
   the first real `captureVisibleTab` call fails with:
   `Either the '<all_urls>' or 'activeTab' permission is required.` Localhost host
   permission permits injection but does not satisfy that capture requirement.
4. `contrast-background.js` performs the real capture; `background.js` turns its
   failure into a generic retry message. The second pass retains
   `capture-unavailable`, but `state-contrast.js` drops that reason when projecting
   the phase result. The evidence therefore loses the explanation for the
   unavailable measurement.
5. Both guided and automatic callers in `content.js` assign
   `completed-for-scope / states-measured` after attempting all three phases,
   regardless of whether measurements resolved. `features.js` treats only an
   interrupted state check, truncation, or sampling limits as a limited stage.
   Completion currently describes the attempted sequence. It is **not a pass**:
   unresolved observations and `reviewRequired: true` remain, but the summary does
   not adequately distinguish unavailable measurement from measured evidence.
6. The existing native pair assertion accepts any matching hover/focus outcome;
   it does not require both phases on the intended target. Existing focused
   state-contrast tests use Playwright screenshots in place of the extension
   capture API, so they cannot expose Chrome capture authorization failures.

### Current reproduction and controlled diagnosis

| Run | Observed result | Interpretation |
| --- | --- | --- |
| Documented real-extension pair, unchanged | 1 failed test | Expected good/bad text distinction is absent. |
| Documented independent engine oracle, unchanged | 1 passed test | Both hover/focus specimens have the expected independently evaluated engine results. |
| Original measurement modules and native driver, disposable capture-authorized extension profile | Good normal/hover/focus pass; bad normal passes and hover/focus fail; both outlines meet the measured threshold | The original measurement code can distinguish these fixtures when capture is available. This isolated diagnostic does not establish that the full automatic workflow is fixed. |

The authorized diagnostic changed only the disposable extension copy's manifest
to grant capture access; the production manifest and runtime files were unchanged.
It used actual Chrome captures, not substituted pixels. Good text measured about
18.883:1 against a 4.5 threshold; bad hover/focus text measured about 1.160:1.
The shared dark outline measured about 18.883:1 against a 3 threshold. Chrome was
158.0.8127.109; historical lab browser versions remain as recorded.

An extra-request diagnostic encountered Chrome's capture quota. A clean authorized
three-phase run succeeded both without added delays and with paced captures.
Consequently, a quota defect in the normal state sequence is **not established**;
do not introduce a capture scheduler or timing workaround on this evidence.

Local diagnostic logs (ignored, not historical lab reports):
`output/state-contrast-investigation-native.log`,
`output/state-contrast-investigation-oracle.log`,
`output/state-contrast-investigation-capture.log`, and
`output/state-contrast-investigation-authorized.log`.

## Proposed implementation after review

1. **Make capture capability explicit in the native regression.** Reuse the
   existing runner and exact good/bad fixtures. Give the positive state-contrast
   integration case real capture authorization in a disposable test profile,
   narrowly scoped to that test setup, and probe capability before claiming an
   evaluated result. Prefer exercising the real toolbar grant where supported;
   otherwise explicitly label a disposable capture-authorized manifest variant.
   Retain a separate ungranted profile test that verifies unavailable evidence.
   Do not broaden production permissions or replace the real capture API.
2. **Preserve the unavailable-measurement reason.** Carry a small allowlisted
   technical reason from second-pass text evidence into state evidence; provide
   an equally conservative outline reason where capture/support is unavailable.
   Keep the existing status meanings, numeric validation, and pixel-verification
   requirements. Never retain raw exception strings, pixels, or page text.
3. **Separate attempted sequence from measurement availability.** Keep the existing
   per-check completion status backward compatible: three attempted phases can
   remain `completed-for-scope`. Make missing measurement availability explicit
   in both guided and automatic summaries; mark the automatic stage limited when
   a required text phase is unresolved/not activated or the focus indicator is
   unsupported/not tested. A measured contrast failure is resolved evidence, not
   an interrupted run. Retain all phase observations and reviewer-required flags.
4. **Preserve the evidence contract.** Add optional bounded reason fields through
   the export/recovery allowlists and documentation together. Old records without
   reasons remain readable without relabeling their statuses. Ensure saved,
   exported, and restored results retain the same measured or incomplete outcome.
5. **Strengthen the regression at the decision boundary.** Assert each phase on
   `#case-target`, with independent expected values and evidence presence; verify
   both actual measurement and the normalized record from the normal workflow.
   Keep fixture expectations independent of scanner output and leave specimen
   markup unchanged unless a separate authoring defect is demonstrated.

### Files likely involved

| Files | Intended work |
| --- | --- |
| `tests/check-laboratory-native.spec.js` | Explicit positive capture setup, denied-capture case, exact target and per-phase assertions through the normal extension workflow. |
| `tests/state-contrast.spec.js` | Focused missing-evidence, interruption, cleanup, guided-path and persisted-evidence regression coverage. |
| `state-contrast.js` | Preserve bounded measurement-unavailability reasons; no threshold or fallback changes. |
| `content.js`, `features.js` | Guided/automatic availability summaries and conservative stage completion handling. |
| `export.js`, `recovery.js`, `EVIDENCE-CONTRACT.md` | Optional reason contract, validation, backward compatibility, and round-trip tests. |
| `state-contrast-background.js`, `contrast.js`, `contrast-background.js`, `background.js` | Inspected dependencies; preserve activation, capture, security and cleanup guards. Change only if a focused regression demonstrates a necessary propagation gap. |
| `tests/check-laboratory.spec.js`, `laboratory/check-cases.js`, `scripts/build-check-fixtures.js`, existing state-control fixtures | Reuse independent oracle and existing authored specimens; no expected-result weakening. |

## Expected behavior and focused regression coverage

| Case | Required recorded outcome |
| --- | --- |
| Authorized good specimen | All three text phases evaluated and pass with validated ratio/threshold evidence; focus outline independently measured. |
| Authorized bad specimen | Normal text passes; both hover and focus fail on `#case-target` with ratio below 4.5; the shared dark outline is measured separately and meets its threshold. |
| Capture denied/unavailable, including an API quota error | Text remains unresolved, outline unsupported where capture-dependent; bounded unavailable reason, limited measurement summary, reviewer required; no automatic pass. |
| Unsupported CSS or occluded/complex outline | Affected measurement remains unresolved/unsupported; supported measurements are retained independently. |
| State verification failure, target removal, cancellation or interrupted driver | Not-activated/unresolved or interrupted evidence remains; no fabricated ratio; styles, input modifiers, driver ownership and other existing restoration guarantees preserved. |
| Export/recovery and old evidence | New reasons survive normalization; invalid/private fields are rejected; old records remain readable; no historical rewrite or reviewer-decision change. |

After implementation approval, run the two documented checks with the list
reporter, plus the focused state-contrast suite and relevant contract tests:

```powershell
npm.cmd run test:lab:checks -- --grep "real extension fixture pair assisted:state-contrast" --reporter list
npm.cmd run test:lab:checks -- --grep "state contrast specimens" --reporter list
npx.cmd playwright test tests/state-contrast.spec.js --reporter list
```

Use the repository's appropriate existing export/recovery test entry points for
the touched contract, and run `git diff --check`. Report authorized, unavailable,
and interrupted outcomes separately. If real capture still cannot run, record
could-not-run rather than skip-to-pass. Do not regenerate historical lab JSON or
the per-check report during this repair; attach any new run separately.

## Boundaries and review gate

This proposal does not change contrast thresholds, claim WCAG conformance, replace
reviewer judgment, edit reviewer-owned worksheets, rewrite historical lab results,
or address other registry gaps, NVDA, release metadata, or unrelated checks.
The user approved this plan before implementation began.

## Follow-up: fix the original-permission workflow

The user requested that the underlying limitation be fixed, not merely exercised
in a capture-authorized test profile. The authorized-profile results alone do not
close the original defect. Reuse the already permitted native debugger session to
obtain transient real screenshots for state measurements. Propagate a private
session token and phase through the text second pass and outline request; validate
tab, document, bound-control identity, phase and session ownership before and after
capture. Keep existing crop/dimension/active-tab guards. Do not attach a new debugger
or broaden permissions to perform capture. Failed, stale or interrupted sessions
remain unresolved. Disable scrolling during the bound state measurement.

Regression: restore the positive pair to the original localhost-only manifest,
assert both phases on the intended target and independently measured outline, add
stale-token/document/phase and in-flight cleanup coverage, and retain genuine
unavailable-capture tests. Keep historical records intact; record new evidence in
the follow-up report. Likely additional files: `contrast.js`,
`contrast-background.js`, and `state-contrast-background.js`.
