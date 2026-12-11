# Accessibility Evidence Contract

**Date:** November 19, 2026  
**State:** Scan/snapshot preservation, optional local auditor attribution and evidence-event export implemented. Remediation, re-verification and reporting extensions remain planned. Full URL paths are approved; query strings, fragments, and embedded credentials remain excluded.

## Implemented scan format: 2.1

### Reflow and focus visibility measurements

Target-size engine checks optionally carry `targetSize` diagnostics: `source: "axe-core"`, `kind` (size or spacing), bounded reason codes, numerical width/height/minSize or closestOffset/minOffset, and up to ten structural `nearbyTargets` with truncation/unlocated counts. Raw related-node HTML, IDs, classes and arbitrary engine strings are excluded. A spacing diameter reported at the threshold is capped engine evidence, not an exact distance to the nearest edge. Diagnostics preserve the engine's existing bucket; they do not invent a pass/fail or decide contextual exceptions. Historical checks without this additive field remain supported.

User-opened modal checks use `id: "dialog-behavior"`, a dialog structural `target`, optional `triggerTarget`, run/scan UUIDs, timestamps and bounded status/reason codes. `dialogMeasurements` stores an ordered prefix of entry, eight Tab samples, eight Shift+Tab samples and Escape (18 maximum). Records contain structural focus locations and booleans for modal/visibility/focus membership, browser/frame boundaries and return to the observed opening control. `observations` contains only contextual review candidates derived from those measurements. A completed sequence is an operational status, not a criterion pass. Returning elsewhere, removing the opener or declining Escape dismissal can require contextual judgment. Browser UI boundaries interrupt the sequence without being classified as escaped page focus. Changed/replaced dialog identity stops input. The watcher observes trusted user interaction before the modal appears; it does not prove a causal association with the recorded opening control. Intake validates allowed fields, phase ordering and candidate consistency; same-scan merging retains the later result for each tested dialog, while historical snapshots preserve prior submissions.

Explicit per-control state tests use `id: "state-contrast"` in `supplementalChecks.checks[]`, with a structural `target`, run/scan UUIDs and timestamps. `stateMeasurements` contains up to three ordered observations (normal, hover, focus); `observations` contains only states requiring review. The bounded measurements record activation, text outcome/ratio/colors/method and optional solid-outline outcome/ratio/colors/method. Complete operational runs record all three states; interruption preserves the completed prefix. State activation is verified again after measurement. Complex/absent outlines remain unverified rather than inferred as a failure. The outline check samples a supported solid outline against its adjacent background, not indicator size or complete keyboard access. Save intake validates state ordering, numerical thresholds and candidate consistency, rejects arbitrary fields, and keeps separate latest checks for up to 100 structural control targets per scan. Historical snapshots preserve prior submissions.

Unresolved state text measurements may additionally carry `textReason`, restricted
to the fixed unresolved second-pass codes in `accessLensStateContrastTextReasons`
(`export.js`). Unsupported focus-outline measurements may carry `indicatorReason`:
`capture-unavailable` or `unsupported-outline`. These optional technical codes do
not contain exception messages, screenshots, or page text. Older evidence without
these fields remains valid and retains its original status. A per-control
`completed-for-scope / states-measured` record describes the attempted three-state
sequence, not successful measurement or accessibility approval. The automatic
state-contrast stage is `limited / state-measurements-unavailable` if any recorded
control is interrupted or lacks a resolved text phase or measured focus outline.
Measured failures count as available evidence; unavailable measurements never
become passes. Both guided and automatic observations remain reviewer-required.

State text and outline captures use the existing native state driver's debugger
attachment, with a transient token and verified phase bound to the current tab,
document and selected control. The capture rechecks ownership, activation, active
tab and top-level URL before and after the real screenshot. State requests cannot
create an attachment or fall back to `captureVisibleTab` when their session is
stale. Screenshots still pass through the shared viewport/crop guards and stay
transient; neither session tokens nor screenshot data are part of saved evidence.
Ordinary contrast sampling outside a state session retains its existing capture
authorization requirements.

Full inspector scans verify debugger readiness before starting page rules or
creating replacement evidence. An unavailable or unverifiable setup shows a
dialog and retains the previous report; it does not create an empty completed
scan. The readiness probe returns only a fixed status/reason, reads no page text,
sends no input, and detaches before measurements begin. Background scans and
passive retries do not require the native debugger probe. Extension-reload errors
retain their separate refresh guidance rather than implying missing permission.

An explicit 320 CSS pixel reflow run is stored as `supplementalChecks.checks[]` with `id: "reflow"`, criterion `1.4.10`, its own timestamps, status/reason, inspected count and structural-target observations. Measurements contain numerical overflow/clipping geometry and a `twoDimensionalCandidate` boolean. Locally scrollable table/graphic candidates are distinguished from ordinary text; exception applicability and functional loss are not automatically decided. Interrupted, unavailable and truncated runs retain their scope limits. New evidence revalidates an older manual assessment through the existing evidence timestamp rules. Same-scan merging retains the later reflow run.

Keyboard entries optionally include `visibility` with `method: "grid-hit-testing"` and counts for `sampledPoints`, `visiblePoints`, `coveredPoints`, `unknownPoints` and `outsideViewportPoints` (up to 49 points). Counts and constrained flags survive save/recovery. These are observations, not a pixel-accurate occlusion percentage, a focus-indicator contrast measurement, or a criterion pass/fail. Pointer-transparent overlays and transparent/complex paint require separate evaluation; partial coverage alone does not fail 2.4.11. Legacy entries without this optional field remain readable.

Contrast check evidence also permits bounded `supplementaryIcons` provenance for recognized calendar/clock symbols whose visible adjacent text supplies the same date/time information. This records the scope of text measurement and does not assert a pass for arbitrary graphical content.

### Optional self-declared attribution

Schema 2.1 now supports the additive `attribution` field on scan reports, individual `manualChecks` decisions and keyboard `assessment` records. Missing legacy fields and explicit `null` mean unknown; they never inherit another event's actor. User decision: a missing auditor name does not block scanning.

Named attribution has exactly `auditorId` (local UUID v4), `firstName`, `lastName`, `identityType: "self-declared"` and `authenticated: false`. Both names are required to save a named profile, are trimmed, and are limited to 100 characters without control characters. Unknown keys or authenticated-identity claims are rejected by the evidence boundary. These names are a disclosed personal-information exception; technical evidence still excludes page content and application credentials.

Auditors use separate browser profiles/computers and installation-specific IDs. Each has one local profile; a UUID is not a cross-computer authenticated-person identifier. The user selected later work-application mapping rather than profile transfer. A shared-auditor picker and profile export/import are outside the current requirement.

### Auditor-confirmed applicability suggestions

User decision: uncertain applicability may be suggested for human confirmation, never automatically accepted. Initial suggestions are limited to criteria 1.2.1–1.2.5 when the bounded DOM snapshot observes no native audio/video and no explicit opaque container or enumeration limit. `supplementalChecks.applicabilitySuggestions` records the constrained basis, scope and required confirmation. Hidden/future states, scripted media, animations and complete processes still require review; absence of native elements is not a proof.

The existing criterion status is unchanged until a human action. Explicit confirmation creates the normal attributed/timestamped manual Not Applicable decision plus `applicabilityDecision` with exactly `suggestionId: "native-media-absence"`, `reasonCode: "auditor-confirmed-not-applicable"` and the supporting `scanId`. Restoration and preserved manual-review events retain that provenance. Extra/free-text fields are rejected. A rescan still invalidates an older decision by the existing timestamp rules; no suggestion clears a known failure or establishes scope completeness.

### Criterion element summaries

Each newly calculated criterion record includes `elementCoverage`: observed rule-element counts by bucket, distinct located-target count, checks without locators, unavailable legacy node lists, supplementary candidate count and enumeration-limit flag. Repeated checks on one structural target count once in `uniqueLocatedTargets` but remain separate rule-element checks. These counts reference the report's existing findings rather than duplicating technical payloads. `additionalCandidateChecks` includes text-spacing observations and override problems as separate review checks, not unique elements. `candidateEnumerationLimited` covers mapped supplemental sampling/observation caps and mapped text-spacing truncated, limited or interrupted runs; it does not flag criteria with no mapped checks solely because a different supplemental scan was truncated. The flag describes recorded evidence limits and does not imply complete enumeration when false.

`relevantElementEnumeration: "not-established"` and `completeAutomatedCoverage: false` make incomplete whole-criterion coverage explicit. Zero checks or candidates is not automatic non-applicability, and none of these summaries changes criterion status or fills a human review. Historical reports without summaries remain readable and are not silently regenerated or relabelled.

### Attribution capture and preservation

Capture the scan actor before the scan, and each decision's actor when it is recorded. Portable snapshot events use the report's scan actor; manual/keyboard events use their own decision actor. Review restoration and merge retain that actor's snapshot and original timestamp. Profile changes never retroactively fill unknown fields or relabel earlier evidence. Correcting the current name retains its UUID; clearing/switching profiles creates a new UUID on the next named save. No application-user mapping or authentication is implemented.

### Scan compatibility and privacy

New scans emit `schemaVersion: "2.1"`. This privacy revision removes verbatim `alternativeText` from all result and inventory nodes. `altPresent`, structural targets, rule IDs, numerical evidence, and manual-review behavior remain available. Privacy metadata declares `mode: "content-free"` and `alternativeTextIncluded: false`.

Readers accept legacy 2.0 and new 2.1 scan records. A reader accepting a legacy record does not certify that record as sanitized. Existing files, queued payloads, and browser downloads are not rewritten or deleted automatically. Legacy alternative text is excluded when constructing site-report evidence. Downstream tools that require verbatim alternative text must switch to authorized local source inspection; its removal is intentional and versioned.

**Legacy staging update:** Supported legacy staging/queue copies now remove `alternativeText`, normalize URL credentials/query/fragment values, and declare the transformation in privacy metadata. Original filesystem artifacts are unchanged. Changed staging content receives a new content ID with `sourceSnapshotIds` linkage to its prior staged ID. Unknown report roots, raw content fields and nonstructural targets stop the operation visibly. Migration compares the original staging transaction before committing, preserving concurrent submissions. This is a supported-export compatibility boundary, not a comprehensive adversarial JSON import validator; the future application importer still needs full schema validation.

The scanner continues to analyze content transiently in the browser. It must not persist content merely because it was needed for analysis. No embedded AI, telemetry, application credentials, source files, application build identifiers, or commit hashes belong in scan exports. Scanner/engine versions describe the evaluation tool, not the scanned application's build.

## Existing identities and status semantics

- Page identity derives from protocol, host, pathname, and optionally configured route inputs. These route inputs influence a hash but are not exported as text. State identity hashes the selected slot and recognized structural control state. Preserve existing identity behavior during migration.
- Page/state report filenames are SHA-256-derived and stable across rescans. They identify the mutable current snapshot, not a unique scan run.
- Criterion identifiers use WCAG numeric identifiers; rule identifiers identify automated rules. A structural locator is an observation at scan time, not a permanent element ID.
- Scan timestamps and manual-review timestamps are separate ISO timestamps. A review predating applicable evidence requires revalidation.
- Pass, Fail, Not Applicable, and incomplete evaluations remain distinct. No detected violations is not proof of criterion compliance. Every applicable criterion and relevant element needs evaluation coverage.
- Needs Review is a current verification requirement caused by possible changes or incomplete evaluation. It must not erase historical Pass/Fail evidence. Representative testing applies only to tested pages, states, and conditions.

## Approved path policy

The user confirmed on November 19, 2026 that full URL paths are acceptable but query strings must be excluded. This supersedes the earlier request for sensitive-segment redaction. Retain protocol, hostname, and pathname in page reports; omit query strings, fragments, and embedded credentials. Sitemap paths retain the pathname only. No route-template configuration is required for this policy.

Optional query/fragment route identity may continue to influence hashed identifiers without exporting the raw values. Preserve distinct hashed identities for different configured routes. Existing files are not automatically rewritten or deleted.

User clarified that remediation “file paths” means page URL paths and structural DOM locators only. Application source filenames are excluded from extension evidence and remain part of the separate authorized work-app development workflow.

## Implemented preservation contract: 1.0

New 2.1 scans include an additive `scanId` UUID, generated once for the scan and retained through review updates and retries. Older scans without it use a clearly labeled legacy reference containing the hashed page/state filename and known scan timestamp. No missing original timestamps or attribution are fabricated.

Every installed-extension completed scan and review submission is preserved as its own snapshot before disk auto-save may be skipped, a download authorized, or a folder report replaced. Existing archive files and history lines are not deleted or rewritten. The local snapshot store is bounded and fails visibly without evicting unrelated scans. Review restoration uses the latest dated preserved decisions even in download-only mode with Remember history off; optional comparison baselines remain opt-in.

Settings exports `reportType: preserved-evidence`, schema 1.0, containing `snapshots` plus `events`. Snapshot entries include a SHA-256 content ID, hashed report filename, latest report for that scan, staging byte count and recording time. Events have stable IDs derived from snapshot/event identity; they reference the scan, carry original evaluation/review time, recording time, outcomes or review status, and `attribution: null` until attribution is implemented. Prior review events remain in the export when a scan snapshot is updated. Repeated exports produce the same IDs for the same evidence.

Event types are `scan-evidence-preserved`, `manual-review-evidence-preserved`, `keyboard-review-evidence-preserved`, `element-review-evidence-preserved`, and `finding-verification-evidence-preserved`. These describe retained observations, including restored or merged historical decisions; they do not falsely claim that each repeat represents a new human action. The latest snapshot preserves the current page/state, criteria and technical findings; earlier same-scan report versions are not kept as separate snapshots. No-longer-detected findings are not automatically verified fixes.

Folder archival writes verified `preserved-snapshot` envelopes, schema 1.0, each containing one saved report and its event summaries. Each page has one append-only `access-lens-history/access-lens-<hash>.jsonl` file with one envelope per line; a save appends a line unless an envelope with the same content-hash ID is already present, and existing lines are never rewritten. Legacy `snapshot-<hash>.json` and `scan-<scanId>.json` files remain readable and untouched but are no longer created. Each successful folder report save archives that report's staged snapshot immediately after the merged report is written, in addition to explicit and capacity-triggered archival. Read-back validation precedes release of the staging copy; an archive failure retains the staged snapshot and reports the failure without undoing the report save. Legacy archives without summaries remain interpretable from their original snapshots. Neither portable export nor download authorization confirms browser download completion. Neither mode can recover history overwritten before preservation was installed. Clearing extension storage/uninstalling can remove locally staged evidence; archive or export it first.

## Future history extensions

The following describes the broader target. Scan IDs, local auditor IDs and immutable snapshot IDs exist as described above; source-scoped finding identities now exist for explicit historical confirmations; broader finding identity mapping, authenticated-user mapping and source-change/remediation actions remain later-phase work.

| Entity                | Identifier and relationship                                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page                  | Existing hashed page identity; separate state key                                                                                                                |
| Scan                  | Collision-resistant UUID assigned once when a scan completes, retained on retry/export                                                                           |
| Auditor               | Stable locally generated UUID; self-declared first/last-name attribution snapshot on each event                                                                  |
| Finding               | UUID within a scan; separate comparison fingerprint using rule plus structural target                                                                            |
| Criterion             | WCAG numeric identifier plus standard/version context                                                                                                            |
| Review event          | Current preservation events use stable snapshot/check-derived IDs; future action events must preserve linkage to page, state, criterion or scope check, and scan |
| Re-verification event | UUID referencing affected page/state and prior evidence; reason and uncertainty retained                                                                         |
| Technical payload     | Immutable payload identifier referenced by scan events; deduplicate identical sanitized payloads                                                                 |

Events carry `contractVersion`, `eventId`, `eventType`, `occurredAt`, `recordedAt`, `pageId`, `stateId`, applicable `scanId`, and attribution where available. Event types include scan completed, manual decision recorded, remediation recorded, review required, and verification recorded. Store constrained structured reasons rather than arbitrary application content or source metadata. Retain unknown legacy attribution as unknown; do not invent names or dates.

Manually entered names are an explicitly disclosed personal-information exception, not authenticated identity. Future application-user mapping must preserve the original event attribution.

History stores compact events and outcomes. Remediation payloads store sanitized technical evidence. Preserve historical findings and superseded decisions without copying full diagnostics into every event. A rescan's missing finding is no longer detected, not automatically a verified remediation.

## Planned persistence and import guarantees

1. Preserve prior evidence before replacing the mutable current snapshot. A failed history write must fail visibly and keep recoverable data; never claim successful preservation based on a partial write.
2. Retries reuse event/scan IDs. An importer inserts an event ID once; identical repeats are idempotent. Conflicting content under an existing ID is rejected and reported, not overwritten.
3. Preserve conflicting concurrent events for review. Serialize local writes, but do not claim that a browser-local lock protects independent developers or Git merges.
4. An older imported scan remains historical and cannot silently replace newer current evidence. Record both evaluation time and import/recording time.
5. Legacy snapshot migration can record an imported snapshot with known dates and unknown earlier history. It cannot reconstruct events that were overwritten.
6. Verify referenced payloads and required fields before accepting an import. Unsupported versions fail visibly without replacing existing evidence. The future importer must validate structure, not trust the privacy label.
7. No automatic archival/deletion until the Texas agency records authority confirms classifications and an approved retention policy exists. Compact comparison history is not the retention system.

## Delivery dependencies

Validate the approved path policy at every persistence/export boundary. Implement history and attribution after their schemas and failure behavior are covered by meaningful regression cases. Preserve existing restore/merge, sitemap, and queue safeguards. Database scripts remain proposals for authorized developers; AI must not execute application database operations.

The user clarified that GitLab/AI remediation workflow instructions belong to the work application, not this extension repository. Treat its field-consumer inventory as a future integration dependency, not a prerequisite for extension-local fixtures or tests.

The user does not yet know the applicable Texas records-retention schedule. Classification and archival/deletion approval remain unresolved. Do not introduce automatic evidence cleanup; proceed with reversible evidence design and preservation work independently.

### Human review of limited element evidence

A mapped candidate enumeration/evaluation limit keeps an unreviewed criterion in Needs Review even when zero candidates were recorded. A fresh criterion Pass or Not Applicable decision remains Scope Limited until the existing full-page scope review is also current relative to the latest mapped evidence. Older scope approvals cannot clear limits introduced by a later spacing test. Failures and stale criterion decisions retain their existing precedence. A later human scope review can resolve the review status, but does not rewrite the recorded limit flag or claim fresh automated coverage.

### Keyboard interaction candidates

The supplemental `keyboard-interaction` check records bounded rendered targets for human review of 2.1.1, 2.1.2, 2.4.3, 2.4.7 and 2.4.11. Each observation retains a structural target and boolean flags only: nativeInteractive, declaredInteractiveRole, explicitTabStop, editable, pointerHandler, pointerCursor, disabled and inert. No accessible name, text, identifier, handler code or attribute values are retained. Disabled/inert candidates describe the sampled state and are not automatically failures. Native controls, interactive role declarations, tab stops, editable content, detectable click handlers and pointer cursor cues are discovery heuristics, not exhaustive enumeration. Listener-only actions without these cues, closed roots, frames and hidden states can be missed; inherited inert state across shadow boundaries can be uncertain. Existing 5000-element sampling and 100-observation caps apply. An empty list never establishes criterion applicability or a pass.

### Optional element review decisions

Approved November 21: individual element decisions are optional; criterion-level approval remains required. Criterion records in `manualChecks` may include `elementReviews`, with at most 1000 current records per criterion and no automatic eviction. Each record has exactly `reviewId` (UUID v4), `scanId` (UUID v4), `target` (bounded structural locator array), `status` (pass/fail/not-tested/not-applicable), `checkedAt` and independently captured `attribution`. No free-text notes or source/page content are accepted. The stable review ID is reused when changing a decision for the same criterion, scan and target. The latest report snapshot contains current element decisions; distinct prior decisions remain represented by `element-review-evidence-preserved` events.

An element Pass never changes the criterion decision. A current-scan element Fail blocks criterion completion despite a criterion Pass/Not Applicable. Explicitly resetting a recorded element to Not Tested reopens Needs Review. Earlier scan decisions remain historical and cannot identify a newly verified element; criterion freshness and coverage-limit rules still apply. Recording an element decision preserves the criterion timestamp and actor. Merge operations independently select the latest criterion decision and latest element decision per scan/target, so newer element evidence survives unchanged criterion timestamps. Clearing/replacing a criterion decision retains its element records. Capacity failures are explicit and do not evict prior decisions.

### Native media candidates

The supplemental `media-alternatives` check maps native audio/video candidates to 1.2.1–1.2.5 for human applicability and alternative-content review. Observations retain structural locators and boolean flags only: audioElement, videoElement, rendered, nativeControls, muted, autoplay, captionsTrackPresent and descriptionsTrackPresent. Non-rendered media is included because audio need not have a visible player. Track presence is not evidence of loaded or correct alternatives, and native tag type does not establish audio tracks, live/prerecorded status or applicability of every mapped criterion. Scripted/embedded media, full-page states, exceptions and equivalent alternatives remain human review. Existing bounded sampling and observation caps apply; no media URL, source, track language, transcript or application content is exported.

### Explicit historical finding verification

Approved November 21: Verified fixed requires an explicit auditor confirmation of the specific historical finding. A criterion Pass and disappearance on rescan never create it automatically. Changes offers confirmation for located violations no longer detected in a comparison with a stable earlier scan ID. The auditor must inspect the intended content, relevant states and exceptions; DOM relocation alone is not a fix. Legacy comparisons without stable source IDs/usable locators cannot create confirmations.

Optional top-level `findingVerifications` contains at most 1000 current records without automatic eviction. Each allowlisted record has verificationId (UUID v4), findingId (SHA-256 of sourceScanId/rule/structural target), sourceScanId, sourceScannedAt, verificationScanId, rule, target, status (verified-fixed/withdrawn), checkedAt and independently captured attribution. No free-text notes, source metadata or page content are accepted. The current and source scan IDs must differ. Source-scoped finding identities deliberately do not automatically equate DOM locations across scans.

Confirmations and withdrawals reuse a verification ID; merge by findingId and latest checkedAt. The latest report snapshot contains current verifications; distinct prior verification events remain represented by `finding-verification-evidence-preserved` events. Browser downloads, folder merges, history restoration and saved site reports retain the records. Criterion decisions and coverage are never changed by verification. A later matching violation remains a failure; an earlier confirmation is historical and does not certify later scans. Verification is guarded against scan/session/address changes during attribution lookup. Broader historical matching, complete page/process conformance and authenticated identity remain outside these assertions.

### Historical finding selection and archive reads

Changes can explicitly load an index of supported historical violations for the same hashed page/state report filename. Source findings remain selectable after later comparisons stop listing them. The index deduplicates repeat snapshots of the same scan/rule/target, retains original scan references, and does not equate moved DOM locators. A currently matching violation blocks confirmation. Unsupported legacy sources, current-scan sources, newer-than-current sources and bounded enumeration are disclosed or excluded from confirmation.

`access-lens-history` accepts `includeArchive: true` for an explicit, read-only search of the selected folder archive in addition to local snapshots. Routine scan history restores do not enumerate archive directories. Matching archive reports must pass filename/payload identity and canonical content-hash checks. Reads are capped at 1000 recognized files, 100 MiB total and 25 MiB per file; the supported finding index is capped at 100 entries. The response discloses archive counts, invalid/unreadable files, unsupported sources and limits. It never creates a folder, requests new permissions, rewrites an archive or changes retention. Other folders/computers are outside the search. See EVIDENCE-COLLABORATION.md for independent-writer boundaries.

### Visual-content review candidates

The supplemental visual-content check maps rendered images, image inputs, SVG/canvas/object/embed graphics, declared image roles and CSS backgrounds to human review of 1.1.1, 1.4.5 and 1.4.11. Candidate presence does not establish applicability of every mapped criterion. Only structural locators and boolean flags are retained: imageElement, graphicElement, imageRole, backgroundPresent, alternativeAttributePresent, emptyAlternative, ariaHiddenAttribute and presentationalRole. The ARIA flag describes the element's own attribute, not computed accessibility-tree inclusion. Alternative strings, background URLs, accessible names and graphic contents are excluded. Decorative alternatives, images of text, equivalence and meaningful non-text contrast remain human judgment. Pseudo-element graphics, other drawing techniques, frames, closed roots and hidden states may be missed; existing sampling and observation caps apply.

### Confirmed element-level applicability

Approved November 21: optional element reviews support Not Applicable for that specific element and criterion. Selecting it does not save a decision; the auditor must use the separate confirmation button. Records require `notApplicableReason: "auditor-confirmed-element-not-applicable"`, with the existing scan/locator/review ID, actor and timestamp. The reason is rejected for other statuses, and unconfirmed or free-text reasons are rejected. Derived preserved element-review events retain the reason. This does not approve the criterion, mark the criterion Not Applicable, override an automated failure or create a verified-fixed assertion.

### Passive form-review candidates

The form-review supplemental check maps rendered native input/select/textarea fields and editable regions to contextual review of 3.2.2, 3.3.1–3.3.4, 3.3.7 and 3.3.8. It records structural locators and booleans only: nativeField, editableRegion, required, disabled, readOnly, invalidIndicated, nativeConstraintInvalid, errorReferencePresent, descriptionReferencePresent and autocompleteAttributePresent. These describe the sampled field state, not error correctness, authentication security or applicability of every criterion. Values, names, labels, credentials, referenced IDs and instructions are not exported. The check does not fill fields, dispatch validation events or submit forms; custom widgets, hidden states and complete processes remain manual.

### Self-contained compact archives

User approved the self-contained bundle representation. Additional compact exports use bundle schema 2.0 / reportType compact-preserved-evidence, with internally referenced technical payloads, original snapshot IDs/review states and preserved events. Every report is reconstructed and checked against its original snapshot ID; bundle/payload hashes and event consistency are verified. Normal scan schemas and existing archives are unchanged. See COMPACT-EVIDENCE-CONTRACT.md for the field contract, PHP/SQL import boundary, verified archival and limits.

### Table/grid review candidates

The table-relationships supplemental check maps rendered native tables and declared table/grid/treegrid roles to contextual review of 1.3.1 and 1.3.2. Only structural targets and booleans are recorded: nativeTable, declaredTableRole, declaredGridRole, descendantHeaderCells, descendantCaption, descendantHeaderReferences, rowCountAttributePresent and columnCountAttributePresent. No captions, cell content, header IDs, ARIA count values or accessible names are exported. Descendant markers can belong to nested tables; their presence does not establish correct associations, data versus layout purpose, meaningful order or interactive grid behavior. Open shadow roots are included within existing bounded sampling; hidden states, frames and closed roots remain outside this candidate inventory.

### Element review freshness display

Element review status is derived for display from its supporting scan ID, checkedAt, the configured review age and latest mapped evidence timestamp. Pass/Not Applicable decisions become Needs Revalidation when older than the scan, mapped supplemental/text-spacing evidence or review age. Earlier-scan decisions remain historical. Recorded failures remain failures until changed; derived aging does not clear them. Derived labels do not rewrite saved decisions, actor snapshots or timestamps and do not approve a criterion. Stale Pass can be explicitly revalidated; stale Not Applicable requires its applicability confirmation again. Each action preserves the review ID and criterion approval metadata while recording a new element decision timestamp/actor.

### Element review filtering

User approved hiding fresh, explicitly confirmed element-level Not Applicable rows in Needs Attention. Filtering uses derived freshness for the current scan and criterion; earlier-scan and stale decisions remain visible. A matching recorded automated violation always keeps its element rows visible. Show All restores every row. The inspector discloses the number of hidden rows; all saved decisions, counts and exported JSON remain unchanged by filtering. Confirming a row that becomes hidden returns focus to the Results filter. Filtering is batched after lazy row construction and indexed by structural target rather than repeatedly scanning all rows while building them.

### Input-purpose applicability suggestion

The input-absence hint maps only to 1.3.5 and requires explicit criterion confirmation. It is offered only when the untruncated sampled document/open roots contain no native input/select/textarea/form, editable content or recognized input-like roles, and no observed media/opaque frame/embed/canvas/unsupported custom-host scope. It does not infer that all states/processes lack fields or automatically set Not Applicable. The auditor must inspect custom, hidden and later states and determine whether fields collect information about the user.

Confirmed provenance uses suggestionId input-absence, the constrained auditor-confirmed-not-applicable reason and supporting scan UUID. Source-specific instructions are trusted workflow text rather than arbitrary report text. Persistence validates the source/criterion pairing, including nested coverage copies; a hint cannot be attached to a different criterion. Unknown sources are not accepted as applicability suggestions. Snapshots, preserved events and compact bundles retain the provenance; rescanning reevaluates the hint and review freshness. Existing native-media-absence provenance remains supported.

A confirmed applicability decision with an explicit supporting scan UUID requires revalidation when that UUID differs from the current scan, even if its review timestamp is newer. Saved extension reports preserve this provenance when recalculating status. Legacy manual decisions without explicit source provenance retain the existing dated-review behavior; no scan identity is invented. Malformed optional hint objects or unsupported sampling scopes are ignored rather than promoted to suggestions.

### Distinct observed element counts

Newly calculated elementCoverage retains uniqueLocatedTargets as the distinct located rule-target count for compatibility. uniqueCandidateTargets counts distinct located supplemental/text-spacing candidate targets, uniqueObservedTargets counts their union with rule targets, and unlocatedCandidateChecks counts candidate observations/override problems without usable locators. Repeated checks and overlapping candidates do not inflate the distinct total. These observed counts never establish complete relevant-element enumeration or a criterion pass.

Saved extension reports retain only validated structural locators for rule/candidate/spacing projections; unsupported identifiers/selectors become explicit unavailable locators rather than exported strings or false zeros. Captions, text, values and measurement payloads are not copied into those projections. Sliced candidate/spacing lists propagate a known limit. Saved state criterion records and readable reports include the derived counts, while original archives and snapshots are unchanged.

### Optional listener-interaction discovery

An explicitly started run adds one listener-interaction check to supplementalChecks.checks; normal scans remain passive. The strict additive schema 2.1 check contains runId and scanId UUIDs, recordedAt/finishedAt, constrained status (completed-for-scope, limited, interrupted), reason, mapped criteria, inspectedElements, observations (structural target plus four boolean listener hints), truncated/delegatedListeners/framesPresent, reviewRequired=true, completeEnumeration=false and independent actor attribution. Source metadata, raw protocol responses, handler descriptions and arbitrary event names are rejected. A check from another scan is rejected.

The worker preserves the original report and the result variant as immutable snapshots. Compact history reconstructs the check exactly. A control-discovery-evidence-preserved ledger event records the run reference, outcome, counts, limits and actor without duplicating observations. Failed preservation is visible. Canceling before inspection creates no discovery record. The run does not change scanId, scannedAt, human decisions or automated findings. A rescan does not carry older discovery forward as fresh evidence.

Freshness uses the check finish time for mapped criteria and element reviews; interrupted/limited runs keep scope obligations even with zero observations. Saved reporting preserves check status and timing for recalculation. Presence/absence of registered listeners never grants a criterion Pass or Not Applicable.

### Same-scan current-report merge protection

Pending coalescing and file rereads now merge independent dated decisions and retain later optional evidence when scanId, scannedAt, page path and state identity agree. This creates no new scan or authenticated identity. Original submissions remain immutable, per-decision attribution stays intact, and different scans are not combined by this helper. Queue byte limits and configured review freshness still apply.

Contradictory same-time review statuses stop with REVIEW_CONFLICT instead of choosing a current result. Both source submissions remain available; an existing queued/current report is not replaced. Conflict resolution is a pending UI decision, not an automatic change to history or conformance. See EVIDENCE-COLLABORATION.md.

### New auditor confirmations for review conflicts

The user selected new confirmations on November 22. Criterion/manual-check, element, finding-verification and keyboard-assessment conflicts can be explicitly resolved with a new checkedAt and the current optional self-declared auditor snapshot. Missing auditor settings remain unknown. Original scan UUID/time/attribution and prior decisions are not edited or relabelled. Existing immutable snapshots, review-event identities and compact bundles preserve the confirmation; no new scan JSON root or replacement of historical evidence is required.

Conflict context contains only allowlisted subject identifiers/structural locators, constrained statuses, timestamps and auditor attribution. Unknown/source-bearing context is rejected. Cancellation creates no new decision. Not Applicable requires explicit confirmation; element-level confirmation does not approve a criterion. Verified-fixed cannot clear a currently recurring automated finding. A fresh manual applicability decision removes old machine-hint provenance instead of claiming a new automatic absence determination.

Internal pending-queue resolution guards include the compared decisions and the new confirmation, count toward queue capacity, and are not exported in scan reports. They survive retries and stop when a different decision is observed. The changed records can then be shown for another explicit confirmation. A new timestamp must be later than both source times; future/incorrect clocks do not produce invented timestamps. Native browser/independent-writer limitations still apply.

### Derived conflict disclosures on read

History responses and site-review output now expose bounded reviewConflicts metadata for contradictory latest decisions. These are derived read projections, not newly fabricated human choices. Ambiguous approvals/confirmations are withheld; the original source records and actors/timestamps remain unchanged. A newer dated confirmation resolves the current projection for that subject. This adds no root field to the canonical scan export or immutable source snapshots.

Criterion/element disputes produce a site-report Needs Review outcome unless an automatic failure already establishes Fail. Other current disputed subjects prevent recorded-review-complete. The site summary counts unresolved conflicts, and HTML shows source statuses/time/attribution with normal escaping. Inspector restoration warns and does not reinstate a disputed queued approval or separate keyboard-recovery assessment. Unknown legacy scan identity is treated conservatively.

Conflict disclosure is bounded to 100 subjects, ten distinct decisions per subject, and explicit true totals/truncation markers. Distinct keyboard run IDs at the exact same latest start time are disclosed without picking a transcript. A fresh later run is supported; explicit transcript-selection policy is pending. Source scan metadata added to internal review projections identifies applicable element-review scope and is not a new authenticated identity.

### Fresh keyboard traversal after ambiguous run identity

Different keyboard run IDs with identical latest start timestamps require a fresh traversal: a new run ID, an actual later start, and a completed bounded traversal. Selecting an earlier transcript or recording another assessment cannot resolve the ambiguity. Interrupted replacements remain incomplete. The new run stays Not reviewed until an explicit human assessment; criterion reviews remain separate. Original transcripts are preserved.

Optional `keyboardTest.freshTraversalAfter` records the disputed start timestamp as UTC ISO text. It must precede the new actual `startedAt` and requires a UUID v4 run ID. It survives snapshots, compact bundles and saved-report projections. Readers retain the requirement for interrupted replacements even when earlier payloads are archived. Read responses additionally expose `keyboardRunConflict.requiredAction: "fresh-traversal"` independently of bounded conflict details; this is derived metadata, not a new canonical report root.

### Unsupported nested-field rejection

Historical/imported reports with unsupported nested fields are rejected as a whole (user decision, November 23). The context-specific field schema in recovery.js covers canonical report roots, result rules/nodes/checks, contrast diagnostics, supplemental observations, manual/element/finding reviews, keyboard evidence, inventory, comparisons and derived WCAG coverage. Arrays and keyed collections have explicit element/key shapes; known numeric measurements/counts reject strings and objects. Unknown fields are rejected even under another otherwise supported field name. Missing optional legacy fields remain supported.

Validation precedes normalization, coverage recomputation, new snapshots, queue mutation and archive/export generation. Existing saved-file readers and overwrite guards apply the same field check. Rejected staged/pending evidence is not rewritten or removed. Folder reporting counts invalid inputs and marks its scope partial. Errors use fixed messages without echoing field names or contents. Unknown content is not silently dropped into a sanitized copy.

The existing documented removal of legacy alternativeText and stripping of URL secrets remains supported. This is a field/container boundary, not authentication of imported prose, proof of review truth, or exhaustive validation of all scalar values. Original disk files and archives are never rewritten by rejection.

### Fragment-navigation manual review candidates

The passive fragment-navigation check maps to 2.4.1 and records only structural target paths plus sameDocumentFragment, fragmentTargetPresent and fragmentDecodingFailed booleans. It samples rendered same-document fragment links and tries literal then percent/UTF-8-decoded document IDs or named anchors. Shadow-only IDs are not native document fragment destinations. Other documents/queries, route-style hashes, empty/top links and text-fragment-only directives are outside this check.

A missing current destination is a manual candidate, not a criterion failure or proof of a broken skip mechanism. Script handlers, dynamic targets, other bypass mechanisms and actual focus movement require review. No links are activated and no href, ID/name, label, source metadata or fragment string is exported. The existing 5,000 sampled-element / 100 observations-per-check limits apply; truncation retains the review obligation. Existing destinations do not imply a pass. Strict field validation, compact evidence and reduced reporting preserve these boolean candidates.

### Separate frame audits

Embedded frames, including same-origin frames, remain outside the parent scan. Parent completeness keeps excludedFrames and its limited status; a separate frame-page audit does not alter that recorded scope or automatically verify embedding interactions. The inspector provides guidance and a focus action for the existing full-page scope control, without reading/exporting frame URLs, collecting child findings, opening frames or recording a decision automatically. Explicit manual scope approval does not remove the original excluded-frame warning. Independently openable documents can be audited separately; srcdoc, inaccessible or unopenable content and parent/frame interactions require explicit manual review and uncertainty. No new report fields or identities are introduced.

### Passive tooltip-content candidates

The tooltip-content supplemental check maps to 1.4.13 and records target paths with tooltipRole, tooltipTriggerReference, singleTooltipReference and rendered booleans. It includes hidden declared tooltip nodes and associated aria-describedby triggers in the document/open roots. Native title tooltips and generic static descriptions are excluded. Up to 5,000 elements, 100 observations, 20 description references and 4,000 reference characters are considered; reference/element/observation limits remain explicit. No label, description, referenced ID or source code is exported. Absence is not applicability or conformance.

### Explicit tooltip-interaction observations

An independently started tooltip-interaction check requires one selected rendered trigger and a separate popup. The popup is either a uniquely declared associated tooltip or an explicitly selected and confirmed auditor pair. Its fields are id/name, runId/scanId, recordedAt/finishedAt, status/reason, criteria=[1.4.13], target (trigger), popupTarget, observations, windowMs=3000, initialPopupVisible, reviewRequired=true, completeEnumeration=false and independent attribution. Status is completed-for-scope, limited or interrupted; operational completion never establishes WCAG Pass. initialPopupVisible is null for unstarted preparation or boolean once sampled. popupTarget records the separate sanitized popup locator; it is null only when preparation has not bound a popup. Trigger/popup locator changes or a changed association stop the run.

At most seven ordered endpoint records use phases hover-trigger, hover-popup, hover-dwell, hover-escape, focus-trigger, focus-dwell and focus-escape. Each has the selected structural target and popupVisible, triggerFocused, triggerConnected and actionAttempted booleans. The visibility flag is a CSS/layout observation, including hidden/zero-opacity ancestors; it does not establish perceptual visibility, reading, continuous persistence, meaningful overlap, assistive-technology behavior or exception handling. Unattempted phases are explicit and cannot produce completed-for-scope. Late-created/replaced/ambiguous tooltips, inaccessible frames and closed roots need separate review. Unmarked custom popup associations require explicit pairing; the association is not inferred or verified by selection.

Native input is restricted to pointer moves, focus and Escape, bound to the initiating tab/document and explicit per-run token. No clicks, text insertion, arbitrary protocol calls or frame traversal are accepted. Preparation is bounded to 90 seconds; the active run to 20 seconds. Two waits of 3,000 ms are configured, not a continuous visibility monitor. Navigation, lost context, cancellation, target changes and driver failure retain incomplete evidence. Application handlers may run; client focus/scroll restoration does not undo them.

Standalone tooltip runs preserve their source snapshot before attachment. Full-scan tooltip checks defer durable report storage to the completed scan snapshot. Compact typed checkpoints reference the source snapshot ID when standalone and do not duplicate full diagnostics at each endpoint. Final attempts are represented by the latest report and a `tooltip-interaction-evidence-preserved` event. Same-scan merges preserve distinct run summaries; earlier full report revisions are not retained as separate snapshots. No cleanup or retention period is introduced.

### Per-trigger active tooltip results

A source scan may contain up to 100 tooltip-interaction checks, distinguished by the pair of scanId and structural trigger target. Each runId is unique within a report; duplicate subjects and reused run IDs are rejected. Passive and other supplemental checks remain separate. Same-scan saves and site reports merge the latest result independently for each trigger, ordered by finishedAt and then recordedAt. Materially different tied results are withheld in read-only reporting and block current-file writes until a fresh later run resolves that trigger. Ambiguity requires review; no automatic criterion approval follows. Different source scans never merge active observations.

Every submitted attempt contributes an event summary, even when it is older than the currently selected result. The latest report snapshot contains the current per-trigger projection; it does not create another snapshot for the same scan. The 100-trigger limit blocks additional active input rather than dropping results. Folder-save responses reconcile the merged trigger set back into an open inspector. Compact bundles retain the latest report and carried-forward event summaries without rewriting existing hash-named archives.

### Explicit custom tooltip pairing

New active runs record selectionSource as declared-association or auditor-selected-pair. This optional field stays absent for legacy evidence; no provenance is invented. An explicit pair requires distinct structural trigger and popupTarget paths, including before native preparation, so interrupted attempts retain the original selection. The run actor/time attributes the selection; no authenticated identity or semantic relationship is implied. Selection provenance is retained in snapshots, derived events and compact bundles and displayed in inspector/site HTML reports.

The chooser traverses up to 5,000 document/open-shadow elements, including hidden popup nodes. It displays at most 200 path matches per selector and discloses filtering and traversal limits. It excludes application text/labels, IDs/classes, frame contents, closed roots and application source. Selecting sends no page input and does not approve a criterion. Confirmation, Prepare and Begin are separate steps. Document containers, frame elements and inspector elements are not supported pair endpoints. Draft pairs are scan-local, checked against their connected DOM objects and paths, and cleared on a new scan. The driver binds both objects and stops when either object disconnects or its path changes. Popups absent until later interaction or replaced during testing remain manual gaps.

### Historical custom-pair suggestions

Suggestions are a read-only UI projection, not current evidence. They contain only structural target/popup paths, an example source scan/run ID and source run times. The stored report contract is unchanged. Eligible sources have the same filename, pagePath, pageState.key and pageIdentity.pageKey, a different earlier scan ID/time, and an auditor-selected-pair run with recorded observations finished no later than the current scan. Legacy/declared associations and unobserved preparations do not become custom-pair suggestions.

Identical paths deduplicate to a reproducible recent historical example. Different popup paths remain separate choices, including ties; no current-result winner or semantic relationship is inferred. At most 100 recent unique pairs are returned with a limit disclosure. Local staging is hash-verified through copies without migration or rewriting; unsupported or mismatched originals stop the read. An explicit selected-folder archive search uses existing verified snapshot/compact readers and discloses missing folders, scope limits and invalid/unreadable files. No scan or review is imported into local history by this search.

The current DOM inventory must still resolve both paths to connected objects and a rendered trigger. Missing/unavailable pairs are disabled; path resolution cannot prove that the content is unchanged. Choosing a suggestion fills the structural selectors only, resets confirmation and requires review of both current elements. Field edits reset confirmation again. Use selected pair, Prepare and Begin remain separate. A subsequent run receives new IDs, current attribution/timestamps and new observations. Prior observations, statuses and approvals stay historical. Closed-dialog or superseded asynchronous results are ignored.

### Offline preflight

The read-only Node command in EVIDENCE-VALIDATION.md reuses these field/typed-record and compact/snapshot identity checks. It validates explicitly supplied files without restoring history or connecting to the work application. Reports needing supported legacy normalization are flagged rather than overwritten. Validation is structure/integrity verification, not authentication of imported claims or database import authorization.

## Wizard and sampling additions — December 2, 2026

Schema 2.1 gains optional content-free supplemental fields. `automaticApplicability` records a restrictive static-document absence observation with source, scope, criteria, reason and timestamp. New observations use status `no-media-observed`; that observation alone is not an accepted applicability decision. Earlier bounded `not-applicable` observation records remain readable under the same confirmation gate. It never populates `manualChecks`. `applicabilityScope` is an explicit reviewer scope confirmation bound to a scan; source, time and attribution remain separate. `applicabilityReopened` preserves reviewer-reopened media checks for that scan. `applicabilityInvalidatedAt` preserves the first observed page-change invalidation so exported reports cannot silently reuse the skips. Same-scan saves retain that invalidation. DOM absence cannot rule out removed scripts or closed roots. Navigation skips require both the observation and reviewer scope confirmation, are suspended on page changes, and never change criterion coverage or reviewComplete.

`samplingPlans` preserves UUID-linked reviewer approvals: family/group/scan IDs, hashed page/state identity, approval time/attribution, every observed structural target and variant, and selected representatives. Every observed variant requires a selected member. The scope is observed-population-only; approval never copies a Pass or suppresses findings. The local family index appends approvals across pages of the same origin, with explicit capacity errors and an export action. Distinct same-scan approvals merge by ID; contradictory copies stop visibly. Snapshot/event summaries retain sampling and media-scope provenance. Family-index JSON is a planning export, not a standard scan or compact bundle.

`browser-zoom` measurements record the verified native factor, original factor, restoration outcome and bounded structural observations. Completion is measurement completion, not a criterion Pass. User changes take precedence; expired or unverified previews stay limited. The [Chrome Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-setZoom) provides per-tab isolation, read-back and restoration. A restore alarm and recoverable original settings cover unattended previews and worker restarts. No new browser permission is added.

Text override observations retain a property identifier, expected/actual numeric values and diagnostic reason. Newly obscured center points are review candidates only. Non-layout DOM tools retain applicable observation/element budgets; watcher deadlines keep their safety ceilings. Existing reports omitting these optional fields remain supported. The content-free policy and explicit self-declared-name exception remain applicable.
