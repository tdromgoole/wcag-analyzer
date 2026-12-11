# Evidence Collaboration and Concurrency

**Updated:** November 23, 2026
**Status:** User confirmed separate local Git checkouts, with evidence merged through Git. Each user chooses their own audit repository/folder; no fixed path is required.

## Existing safeguards

- Every new scan has a UUID. A historical finding confirmation refers to its original scan, rule and structural locator, rather than equating DOM locations across scans.
- Distinct scan and review submissions are preserved before current reports can be replaced. Each snapshot's ID derives from its canonical content hash; a page's history file gains one line per distinct save, and retries reuse the same identity without adding a line.
- The save queue serializes writes to each report filename within one extension worker. Re-reading an existing report detects newer scans and merges independently dated criterion, element and finding-verification decisions.
- New decisions on an older scan remain visibly queued when a newer saved scan prevents replacement. A newer scan is not silently replaced to accommodate an older decision.
- Explicit archival verifies the written snapshot by reading it back before releasing its redundant local staging copy. Archive conflicts retain local evidence.
- A browser Web Lock serializes archival within the extension origin. This does not coordinate independent installations, computers, native applications or network-folder writers.

## Confirmed Git workflow

The extension does not currently establish a transaction or cross-computer lock around reading, merging and replacing a mutable current report. Two independent writers can race even when each checks the earlier scan timestamp. Local snapshots protect each installation's observations, but do not by themselves prove that the shared current report includes everyone's latest decisions.

The selected workflow is separate local checkouts. Direct simultaneous writes to one network folder remain outside the verified scope:

| Workflow | Required integrity work |
|---|---|
| Separate local Git checkouts | Verify that immutable archive additions survive branch merges. Define how conflicts in mutable current-report files and divergent review decisions are resolved while retaining both source histories. |
| Simultaneous writes to one shared folder | Establish a reliable cross-writer transaction/coordination mechanism or an explicit single-writer workflow before claiming safe simultaneous replacement. In-process locks alone are insufficient. |

An isolated regression creates two synthetic local clones, commits distinct scans with production-derived snapshot hashes, merges the branches, and verifies all archive contents/hashes survive. Competing mutable reports require explicit resolution. Re-merging is idempotent. This does not establish safe simultaneous writes to one live folder.

## Historical selection

Changes can load historical findings from local staging and, on demand, the selected scan folder's `access-lens-history` directory. The search matches the hashed page/state report filename and verifies each matching archive's snapshot hash. It never rewrites archive files.

Archive reads are bounded to 1,000 recognized files, 100 MiB in total and 25 MiB per file. The selectable index holds at most 100 supported source findings, deduplicated across repeat snapshots of the same scan/rule/target. Bounds, unreadable files, invalid hashes and unsupported legacy sources are disclosed. An incomplete or empty selection is not proof that no historical failures exist.

Historical confirmation remains an explicit auditor assertion for one source finding. It does not certify other findings, approve a criterion, clear recurring failures or establish retention compliance.

## Retention and workplace dependencies

The applicable agency schedule and approved retention policy remain unresolved in [WORK-FOLLOW-UPS.md](WORK-FOLLOW-UPS.md). Automatic cleanup stays disabled. This document does not authorize deletion, define a legal retention period or establish the work application's GitLab/AI process.

## Git attributes and resolution procedure

The reviewable [attributes template](templates/evidence.gitattributes) disables text merging for current Access Lens JSON and hash-named archive files, and uses Git's union merge for append-only `access-lens-history/access-lens-*.jsonl` page histories so both branches' new lines are kept. Copy its rules into `.gitattributes` in the directory that contains the tracked audit JSON, and commit that configuration before concurrent evidence changes. Settings provides a portable Download Git merge rules link. Each user applies the rules in their chosen evidence directory, preserving existing .gitattributes rules. The extension does not install them or modify repository configuration automatically. This extension repository ignores `scans/`; that ignore policy has not been changed.

1. Finish scans and pending saves in the current checkout before switching or merging branches.
2. Use Settings to explicitly archive locally preserved evidence before committing. Browser-local staging is not transferred by Git. Include both current JSON and the verified immutable archive additions in the evidence commit.
3. Merge through Git. With the template, concurrent edits to a current report leave an unmerged Git entry instead of combining JSON fields. The file may still be valid JSON; inspect Git conflict status rather than relying only on parsing.
4. Preserve both branches' archive additions. Resolve the mutable current report explicitly, then rescan/revalidate the affected page state before treating it as current completed review. Do not use a criterion approval to bulk-verify historical fixes.
5. A conflict in the same hash-named archive requires checking its canonical report hash and metadata. Recording-time metadata can differ for duplicate copies of the same report. Do not synthesize changed technical evidence under an existing hash filename. Preserve valid provenance when resolving duplicate copies.
6. Finish the merge and confirm a clean Git status before resuming writes into that checkout.

Validation: `npx playwright test tests/git-evidence-merge.spec.js` uses disposable repositories under ignored test results, not this workspace's branches or commits. Applying the portable template is a user-directed setup step; the work application's repository policy remains a workplace follow-up.

## Same-scan overlapping submissions

The local pending queue now combines independent criterion/element decisions and finding verifications for the same scan UUID, page/state and original scan timestamp. It keeps the newer keyboard assessment/run, text-spacing result and optional listener-discovery run. Actors remain attached to their original decisions. The queue recalculates byte capacity and coverage using the configured stale interval. Distinct scans are not combined by this path.

The same protection applies when an older panel rereads the current file for that scan, so it cannot erase a newer optional result. The original disk report is preserved before merging. A regression holds the first folder write open, enqueues another submission, and verifies sequential writes, combined current evidence, both source histories and an empty final queue. This verifies one worker with a mocked file API, not independent filesystem transactions.

Contradictory statuses for the same criterion, element, finding confirmation or keyboard assessment at an identical review timestamp stop same-scan merging with REVIEW_CONFLICT. The incoming submission is preserved; the previous queue/file is not replaced. Existing dated merges remain unchanged. No arbitrary winner or automatic Pass is selected.

**User decision — November 22:** conflicts require a new explicit auditor confirmation with its own attribution and timestamp. The implemented Resolve review conflict action displays both decisions, offers no default status, and requires explicit Not Applicable confirmation. Cancel records nothing. A new human applicability confirmation does not renew old machine-hint provenance. Original scan attribution/time and both source decisions remain preserved.

Pending/file context is rechecked before confirmation and guarded through queue coalescing and file reread. A changed decision is presented for another explicit review rather than overwritten automatically. Future source timestamps require checking the computer clock. These guards coordinate the extension worker; they are not an atomic transaction with independent filesystem writers or cross-checkout Git merges.

## Conflict-aware restoration and read-only reporting

History restoration and site aggregation now compare the latest dated decision for each supported subject before inferring a current approval. If latest statuses contradict at the same timestamp, the read projection withholds that decision and discloses the source statuses, times and self-declared attribution. Original snapshots, queued reports and selected files are not rewritten. A newer explicit confirmation supersedes the disputed decision in the current projection; it does not edit the earlier records.

Current-scan element conflicts withhold the affected criterion approval even when a criterion-level Pass exists. Historical elements from earlier scans are not treated as current failures. Finding confirmations are handled independently; neither criterion approval nor list order picks a disputed historical verification. A disputed keyboard assessment is omitted without inventing a replacement assessor/timestamp, and the run remains unreviewed. The separate latest-transcript recovery path cannot reinstate that disputed assessment.

Site JSON includes bounded reviewConflicts details and a total unresolvedReviewConflicts count. Readable reports disclose the conflict and cannot show the affected state as recorded-review-complete. Automatic violations retain Fail precedence. Conflict details are capped at 100 subjects / ten distinct source decisions each, with explicit total counts and truncation flags. This read-side protection does not mutate legacy records or certify arbitrary imported JSON.

Different keyboard run IDs with identical latest start timestamps require a fresh traversal: a new run ID, an actual later start, and a completed bounded traversal. Selecting an earlier transcript or recording another assessment cannot resolve the ambiguity. Interrupted replacements remain incomplete. The new run stays Not reviewed until an explicit human assessment; criterion reviews remain separate. Original transcripts are preserved.

Read-projection verification: all 344 browser tests passed. Twenty-four final targeted checks passed after notice freshness refinement, followed by a successful build and whitespace checks. A legacy storage-only single-source reader remains supported; without the catalog it refuses multi-source interpretation rather than guessing. Collapsed Scan & save details visibly flags prior conflicts. Bounded/omitted conflicts keep the notice visible, and newer current decisions/runs clear only the applicable current attention.
