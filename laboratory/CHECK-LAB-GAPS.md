# Check-level lab limitations and reproduction notes

The [per-check report](CHECK-REGRESSION-REPORT.md) and [raw results](check-lab-results.json) are authoritative for the latest run. No scanner implementation was changed to make a fixture pass.

## Reproduced defect: native state contrast does not distinguish solid-color cases

The real unpacked extension records `completed-for-scope / states-measured` on both [good](fixtures/checks/state-control-good.html) and [bad](fixtures/checks/state-control-bad.html) specimens, but all normal/hover/focus text measurements remain `unresolved`. The focus outline is `unsupported`. This is not a conformance pass: observations retain `reviewRequired: true`. Nevertheless, the expected measurable distinction is absent and the lab keeps this as an unexpected failure.

The good control uses `#111` text on white in every tested state. The bad control uses `#eee` on white for hover/focus. [Independent normal-engine scans](check-lab-state-oracle.json) evaluate the intended element and correctly pass the good target and fail the bad target in both states. The [isolated native reproduction](check-lab-state-contrast-isolated.json) repeats the integration mismatch, so it was not removed as a concurrent-run artifact. These are headless Chrome observations with the browser version retained in the raw run, not a claim about every installation.

```powershell
npm.cmd run test:lab:checks -- --grep 'real extension fixture pair assisted:state-contrast' --reporter list
npm.cmd run test:lab:checks -- --grep 'state contrast specimens' --reporter list
```

Investigate [state measurement](../state-contrast.js), [second-pass resolution](../features.js), and [native state activation](../state-contrast-background.js). Keep the raw phases unresolved and reviewer-owned while diagnosing; a scanner fix must be a separate change.

## Selected iframe rule cannot execute in the normal scan

`frame-focusable-content` is selected by `features.js:scanOptions`, but `iframes: false` excludes child-document evaluation. The engine's matcher requires a non-initiating frame context. Both authored iframe specimens therefore produce an inapplicable rule with no evaluated target. This is a scope/integration gap, not a verified positive pair and not a finding that the bad child control is accessible.

Reproduce:

```powershell
npm.cmd run test:lab:checks -- --grep 'axe:frame-focusable-content' --reporter list
```

Sources: [scan options](../features.js), [rule specimens](check-cases.js), [good](fixtures/checks/frame-focusable-content-good.html), [bad](fixtures/checks/frame-focusable-content-bad.html). A future iframe-scanning change should be separate from these specimens and must address the complete embedded-content scope.

## Server-side image maps have no automatic good-pass branch

`server-side-image-map` selects only `img[ismap]`. Its `exists` evaluator deliberately returns an unresolved result. The corrected client-side map is inapplicable to this selector; the server-side map is routed to review. Neither an inapplicable good case nor the lack of a violation establishes keyboard operability. This remains an explicit missing evaluated-positive pair.

```powershell
npm.cmd run test:lab:checks -- --grep 'axe:server-side-image-map' --reporter list
```

Sources: [authored oracles](check-cases.js), [good](fixtures/checks/server-side-image-map-good.html), [bad](fixtures/checks/server-side-image-map-bad.html), `node_modules/axe-core/axe.js:existsEvaluate`. The check is classified as reviewer-dependent.

## Native modal: an interrupted good case must stay inconclusive

The original [native dialog](fixtures/modals/pass.html) correctly opened with focus inside, but Chrome allowed the subsequent Tab sequence to enter browser chrome. The tool retained `interrupted / browser-boundary` with zero failure candidates. This does not establish an accessibility failure or a successful complete observation.

The [preserved observation](check-lab-native-dialog-boundary.json) remains available. The focused positive pair now uses an [explicitly managed loop](fixtures/checks/dialog-managed-good.html), with Escape and Close returning focus to the trigger; it does not replace or rewrite the original specimen. The [bad case](fixtures/modals/fail.html) retains the intended outside-entry focus problem.

The emitted dialog evidence maps 2.1.1, 2.1.2 and 2.4.3. The tool catalog additionally links 4.1.2; dialog naming is checked separately by the engine and must not be inferred from a completed focus sequence.

## Manual decision recording is not a performed human review

All 66 checklist rows test the real inspector's recording of synthetic Pass and Fail inputs. The saved reviewer decision and final coverage status are reported separately. Engine failure, scope limits, later evidence and stale-review rules can retain an unresolved or failing coverage result after a recorded Pass.

The original reviewer-owned worksheets remain unchanged. NVDA speech, language pronunciation, transcript/caption meaning, physical-device motion/orientation and other human observations are not invented by these tests.

In particular, the bad 2.3.1 specimen is [inert threshold-analysis data](fixtures/checks/flash-analysis-bad.html). It does not render flashing or verify a rendered flash threshold. A completed decision-recording test must not be interpreted as a complete good/bad rendered-content regression for this criterion.

## Earlier attempts are retained, not relabeled

The [initial engine audit](check-lab-initial-engine.json) preserves fixture-authoring mismatches. Corrections were based on engine selector/evaluator contracts, including `reviewOnFail`, and are documented in the report. They were not scanner fixes. The latest report also retains any current unexpected passes, unexpected failures and unavailable observations in the full inventory denominator.
