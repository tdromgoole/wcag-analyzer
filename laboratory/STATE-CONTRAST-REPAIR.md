# State-contrast follow-up verification

December 9, 2026. Follow-up to the approved
[investigation plan](../STATE-CONTRAST-INVESTIGATION-PLAN.md).
This records a new focused run; it does not replace historical lab results or
the full-inventory report.

**Defect tracking:** The original unexpected failure remains visible and unresolved
in [the full-inventory report](CHECK-REGRESSION-REPORT.md) and
[the documented gaps](CHECK-LAB-GAPS.md). The first capture-authorized diagnostic
did not resolve that original reproduction. The follow-up below verifies a code
change against the original-permission workflow; it does not close or rewrite the
historical entry, and the complete laboratory inventory has not been rerun.

## Cause and change

The original headless native harness injected the extension with localhost host
permission but did not grant `activeTab`. Chrome rejected real screenshot capture.
The measurement paths correctly retained unresolved text and unsupported outlines,
but discarded the capture-unavailable reason. Both content callers completed the
three-state sequence, and the automatic stage counted that as completed despite
missing measurements. The independent engine oracle did not require that capture
path and therefore distinguished the specimens.

The first positive diagnostic used a disposable capture-authorized manifest. That
demonstrated the measurement distinction but did not fix the original workflow.
The final positive regression restores the original localhost-only test manifest:
no `activeTab` gesture and no `<all_urls>` grant. State captures now use the native
debugger session already attached for state activation. The token, verified phase,
tab, document, URL and bound control are checked before and after capture. Ending
a session waits for an in-flight capture and discards late pixels. A stale session
cannot create an attachment or fall back to another capture API. Shared active-tab,
viewport-dimension and crop guards remain in force. Tokens and pixels are transient.

The pair requires every phase on the intended control. A separate negative test
injects a screenshot API error while using the normal extension workflow; only
this failure is simulated, never successful pixels or findings. Production
permissions and the independent fixture oracle are unchanged. Only synthetic
localhost specimens are opened.

Runtime changes preserve bounded unavailability reasons through measurement,
export, recovery and display. The automatic stage is limited if required
measurements are unavailable. Per-control sequence completion remains backward
compatible, and the interface explicitly separates it from a measured pass.
Measured failures remain available evidence. Review ownership, thresholds, native
activation guards and pixel-verification requirements are unchanged.

## Results

Real-extension checks ran headlessly in Chrome 158.0.8127.109.

| Case | Expected and observed result |
| --- | --- |
| Original-permission good fixture, `#case-target` | Normal, hover and focus text pass, about 18.8831:1 against 4.5; focus outline independently meets 3:1. Stage completed; reviewer still required. |
| Original-permission bad fixture, `#case-target` | Normal text passes; hover and focus each fail, about 1.1602:1 against 4.5. Shared dark outline independently meets 3:1. Stage completed with measured failures; no reviewer approval inferred. |
| Injected unavailable state screenshot, original permissions | Three unresolved text phases with `capture-unavailable`; focus outline unsupported with the same bounded reason. Three review observations retained; automatic stage limited. |
| Independent engine oracle | Good and bad specimens independently produce the expected outcomes in both hover and focus. |
| Guided unavailable-capture export/recovery | Reasons and unresolved outcomes survive normalization; UI discloses missing measurements; arbitrary/private and invalid reason codes rejected. Old records without the optional reasons remain unchanged. |
| Injected capture quota error / aborted measurement | No text pass or invented ratio; unavailable reason retained, cancellation propagates, temporary text styles restored. This does not establish a normal-run quota defect. |
| Complex/covered outline, changed control, interrupted keyboard modality | Unsupported or stopped evidence remains; no subsequent native input on changed control; Shift released before detach and driver ownership cleaned up. |
| Stale capture token/phase/document/tab, inactive tab or changed bound control | Request rejected without screenshot capture or fallback. Verification consumes the phase authorization. |
| Stop during screenshot capture | Session ownership retained until the in-flight operation settles; late pixels discarded before detach. |

Focused native/oracle run: **3 passed**. The final state-contrast run:
**9 passed**, including guided export/recovery and stale-session/cleanup guards.
The other **38 tests** in the affected contrast, evidence and automatic-workflow
suites passed. The initial combined run's two new guard tests encountered a
cross-VM promise matcher error; their assertions were corrected to use Node's
promise rejection assertion, and the complete nine-test state suite then passed.
These are 50 distinct focused tests across the runs, not a full inventory sweep.

## Reproduction

Use the list reporter to avoid regenerating the historical lab reports:

```powershell
npm.cmd run test:lab:checks -- --grep "real extension fixture pair assisted:state-contrast|state-contrast unavailable screenshots|state contrast specimens" --reporter list
npm.cmd test -- tests/state-contrast.spec.js tests/evidence-fields.spec.js tests/export-snapshot.spec.js tests/compact-evidence.spec.js tests/automatic-checks.spec.js tests/contrast-automatic.spec.js tests/contrast-sweep.spec.js tests/contrast-bounds.spec.js tests/contrast-review-codes.spec.js --reporter list --output test-results/state-contrast-followup
git diff --check
```

The original specimen files, independent oracle, shipped manifest, reviewer-owned
worksheets and historical results were not edited. These scoped measurements and
workflow regressions do not establish WCAG conformance or a full laboratory sweep.
