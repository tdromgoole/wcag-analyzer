# Accessibility Evidence Contract

**Date:** November 19, 2026  
**State:** Scan/snapshot preservation, optional local auditor attribution and evidence-event export implemented. Remediation, re-verification and reporting extensions remain planned. Full URL paths are approved; query strings, fragments, and embedded credentials remain excluded.

## Implemented scan format: 2.1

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

Every installed-extension completed scan and review submission is preserved before disk auto-save may be skipped, a download authorized, or a folder report replaced. The local snapshot store is bounded and fails visibly without evicting older evidence. Review restoration uses the latest dated preserved decisions even in download-only mode with Remember history off; optional comparison baselines remain opt-in.

Settings exports `reportType: preserved-evidence`, schema 1.0, containing `snapshots` plus `events`. Snapshot entries include a SHA-256 content ID, hashed report filename, original report, staging byte count and recording time. Events have stable IDs derived from snapshot ID and event kind/check ID; they reference the snapshot and scan, carry original evaluation/review time, recording time, outcomes or review status, and `attribution: null` until attribution is implemented. Repeated exports produce the same IDs for the same evidence.

Event types are `scan-evidence-preserved`, `manual-review-evidence-preserved`, `keyboard-review-evidence-preserved`, `element-review-evidence-preserved`, and `finding-verification-evidence-preserved`. These describe retained observations, including restored or merged historical decisions; they do not falsely claim that each repeat represents a new human action. A snapshot's full original report preserves page/state, criteria and technical findings. No-longer-detected findings are not automatically verified fixes.

Explicit folder archival writes immutable `preserved-snapshot` envelopes, schema 1.0, containing the report and event summaries. Read-back validation precedes release of the staging copy. Legacy archives without summaries remain interpretable from their original snapshots. Neither portable export nor download authorization confirms browser download completion. Neither mode can recover history overwritten before preservation was installed. Clearing extension storage/uninstalling can remove locally staged evidence; archive or export it first.

## Future history extensions

The following describes the broader target. Scan IDs, local auditor IDs and immutable snapshot IDs exist as described above; source-scoped finding identities now exist for explicit historical confirmations; broader finding identity mapping, authenticated-user mapping and source-change/remediation actions remain later-phase work.

| Entity | Identifier and relationship |
|---|---|
| Page | Existing hashed page identity; separate state key |
| Scan | Collision-resistant UUID assigned once when a scan completes, retained on retry/export |
| Auditor | Stable locally generated UUID; self-declared first/last-name attribution snapshot on each event |
| Finding | UUID within a scan; separate comparison fingerprint using rule plus structural target |
| Criterion | WCAG numeric identifier plus standard/version context |
| Review event | Current preservation events use stable snapshot/check-derived IDs; future action events must preserve linkage to page, state, criterion or scope check, and scan |
| Re-verification event | UUID referencing affected page/state and prior evidence; reason and uncertainty retained |
| Technical payload | Immutable payload identifier referenced by scan events; deduplicate identical sanitized payloads |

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

Approved November 21: individual element decisions are optional; criterion-level approval remains required. Criterion records in `manualChecks` may include `elementReviews`, with at most 1000 current records per criterion and no automatic eviction. Each record has exactly `reviewId` (UUID v4), `scanId` (UUID v4), `target` (bounded structural locator array), `status` (pass/fail/not-tested/not-applicable), `checkedAt` and independently captured `attribution`. No free-text notes or source/page content are accepted. The stable review ID is reused when changing a decision for the same criterion, scan and target. Changes are retained in immutable report snapshots with derived `element-review-evidence-preserved` events.

An element Pass never changes the criterion decision. A current-scan element Fail blocks criterion completion despite a criterion Pass/Not Applicable. Explicitly resetting a recorded element to Not Tested reopens Needs Review. Earlier scan decisions remain historical and cannot identify a newly verified element; criterion freshness and coverage-limit rules still apply. Recording an element decision preserves the criterion timestamp and actor. Merge operations independently select the latest criterion decision and latest element decision per scan/target, so newer element evidence survives unchanged criterion timestamps. Clearing/replacing a criterion decision retains its element records. Capacity failures are explicit and do not evict prior decisions.

### Native media candidates

The supplemental `media-alternatives` check maps native audio/video candidates to 1.2.1–1.2.5 for human applicability and alternative-content review. Observations retain structural locators and boolean flags only: audioElement, videoElement, rendered, nativeControls, muted, autoplay, captionsTrackPresent and descriptionsTrackPresent. Non-rendered media is included because audio need not have a visible player. Track presence is not evidence of loaded or correct alternatives, and native tag type does not establish audio tracks, live/prerecorded status or applicability of every mapped criterion. Scripted/embedded media, full-page states, exceptions and equivalent alternatives remain human review. Existing bounded sampling and observation caps apply; no media URL, source, track language, transcript or application content is exported.

### Explicit historical finding verification

Approved November 21: Verified fixed requires an explicit auditor confirmation of the specific historical finding. A criterion Pass and disappearance on rescan never create it automatically. Changes offers confirmation for located violations no longer detected in a comparison with a stable earlier scan ID. The auditor must inspect the intended content, relevant states and exceptions; DOM relocation alone is not a fix. Legacy comparisons without stable source IDs/usable locators cannot create confirmations.

Optional top-level `findingVerifications` contains at most 1000 current records without automatic eviction. Each allowlisted record has verificationId (UUID v4), findingId (SHA-256 of sourceScanId/rule/structural target), sourceScanId, sourceScannedAt, verificationScanId, rule, target, status (verified-fixed/withdrawn), checkedAt and independently captured attribution. No free-text notes, source metadata or page content are accepted. The current and source scan IDs must differ. Source-scoped finding identities deliberately do not automatically equate DOM locations across scans.

Confirmations and withdrawals reuse a verification ID; merge by findingId and latest checkedAt. Immutable snapshots retain prior versions and expose finding-verification-evidence-preserved events. Browser downloads, folder merges, history restoration and saved site reports retain the records. Criterion decisions and coverage are never changed by verification. A later matching violation remains a failure; an earlier confirmation is historical and does not certify later scans. Verification is guarded against scan/session/address changes during attribution lookup. Broader historical matching, complete page/process conformance and authenticated identity remain outside these assertions.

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
