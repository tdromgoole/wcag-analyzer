# Development plan closeout checklist

**Updated:** November 24, 2026. **Overall status:** Implementation advanced; the full plan is not complete.

All 20 recommended approaches in [the decision worksheet](REMAINING-QUESTIONS-AND-RECOMMENDATIONS.md) are accepted. This checklist distinguishes delivered repository work from the evidence and external implementation needed to finish [the plan](DEVELOPMENT-PLAN.md). It does not replace its detailed checkboxes.

## Delivered in this repository

- Versioned sanitized scan evidence, original scan/review preservation, stable scoped identities and actor/time snapshots.
- Explicit preservation and archival checks for folder/download workflows, immutable history and self-contained read-only compact bundles.
- Separate-checkout Git merge regression and portable merge rules, with conflicts surfaced rather than hidden.
- Auditor settings and installation-specific self-declared identities; unknown attribution remains supported.
- Manual applicability confirmation, element decisions and bounded coverage/uncertainty evidence; no blanket criterion Pass from rule results.
- Existing and supplementary checks with known scoped regression cases, contrast verification and measured synthetic performance.
- 151 laboratory cases/worksheets representing all 55 criteria, plus independently checked fixture behavior and separate real NVDA Chrome/Edge observations.
- Read-only scan-evidence validation and human-worksheet validation; the latter leaves all 123 unperformed reviews outstanding.
- Engine-independent reporting design and schema/import identity semantics; local allowlisted release packaging.

The previous combined application regression run passed 533 tests. The new human-review validator separately passed four focused tests. These are separate runs, not a newly claimed combined 537-test run. Current native NVDA evidence covers four assertions per browser, not the full human checklist.

## Required human and environment evidence

| Remaining work | What is needed to close it | Tracking |
|---|---|---|
| Independent semantic/perceptual review of fixtures | Actual observations for relevant manual cases, actual environment, attribution/time and uncertainty | Q12–Q16; blank template and manual protocol |
| Physical mobile and actual assistive/device behavior | Supported hardware/browser matrix and observed results; simulations stay separate | Q13–Q15 |
| Media quality, real captions and flash thresholds | Actual qualified analysis and observations for the applicable content; static worksheets are insufficient | Q16 |
| Native extension workflow and active probe usability | Approved environment and actual inspector/permission/interaction review | Q17 |
| Representative real application performance | Approved sample pages/states and selected-folder timings; measure before setting a target | Q18 |

Run `npm run validate:manual -- "path/to/review.json"` on copied review files after recording actual observations. Structural acceptance does not complete the review or certify its accuracy. Keep the source template and previous evidence unchanged.

## Required workplace implementation and approvals

| Remaining work | Prerequisite | Safe current state |
|---|---|---|
| Retention, archive and disposal policy | Records authority, actual classification, trigger/period, holds and approved procedure | Automatic cleanup disabled; no guessed retention period |
| Work-app JSON compatibility | Actual consumers/required fields and authorized workflow reference | Supported extension contracts documented; unknown consumers not certified |
| Source-change impact and re-verification integration | Authorized app repository, component/view inventory, approval process and actual integration | No source/AI/application access added to the extension |
| SQL importer and secured PHP reports/PDF | Actual PHP/framework/database versions, application entry points and role checks | Logical design/preflight available; no database execution or invented authentication |
| Organizational evidence ownership | Approved storage, access, backup/restore and reviewer responsibilities | Separate local checkouts and user-selected folders retained |
| Distribution | Goal/destination, publisher, reviewed listing/privacy/imagery/license and release approval | Local ZIP only; no publication |

References and answer formats are in Q01–Q11 and Q19 of the worksheet. Acceptance of recommendations selects the approach; it cannot supply a platform version, policy classification, authorized repository or actual test result.

## Deliberately bounded engineering scope

The remaining broad automation checkboxes must not be closed by assuming complete discovery of hidden states, delegated interactions, embedded documents or closed shadow roots. Automatic whole-criterion applicability, matching moved historical findings and exhaustive relevant-element enumeration remain limited. The current contract discloses limits and requires explicit human review. An empty candidate list is not a completeness proof.

Per accepted Q20, prioritize defects demonstrated by actual reviews; add scoped regression cases before expanding automation. Dynamic/replaced custom popups remain manual until a separate guided workflow is implemented. TypeScript is separate future work. These items are neither completed features nor a reason to invent more automatic passing results.

The literal Phase 0 requirement to never read page content is incompatible with local accessibility analysis. The privacy assessment verifies the supported persistence/export boundary and documents transient DOM/pixel processing; the original absolute checkbox remains open rather than falsely marked satisfied.

## Completion gate

Close the full plan only after applicable human checks have actual evidence, workplace integrations are implemented in their authorized repository, records policy is approved and enforced as required, and the chosen release scope is approved. Record legitimate deferrals with the responsible owner and scope. Until then, keep this plan in progress.
