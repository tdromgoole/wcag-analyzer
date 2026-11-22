# Proposed Reporting Data Model

**Date:** November 21, 2026  
**Scope:** Work-side reference only; not an extension requirement or runtime dependency.

**Status:** Logical design only. Database engine and application authorization integration are not yet confirmed. No SQL has been executed.

## Import boundary

The future authorized PHP module validates a self-contained compact bundle, reconstructs each original report, checks original snapshot identities and event consistency, and imports evidence in one transaction. Reject invalid evidence before changing current reporting data. Keep the original approved bundle or archival reference alongside imported records.

Opening a bundle in the extension is read-only. It does not import database records, restore checklist decisions, relabel auditors or change current verification status.

## Proposed entities

| Entity | Identity | Responsibility |
|---|---|---|
| Imported bundles | Original `bundleId` | Version, approved archival reference, validation outcome and import time |
| Technical payloads | Original `payloadId` | One validated technical payload; retain its JSON representation for faithful reconstruction |
| Evidence snapshots | Original snapshot `id` | Page/state filename, payload reference, original preservation metadata and review-state projection |
| Bundle membership | Bundle ID + snapshot ID | Track which bundles contain an existing snapshot without duplicating its evidence |
| Preservation observations | Bundle ID + snapshot ID + source recorded time | Retain differing preservation/import observations without inventing new scans or human actions |
| Scan runs | Original scan UUID when available | Original scan date, tool/standard and page/state scope; distinguish unknown legacy identity |
| Scan evidence variants | Scan reference + technical payload ID | A continuation may change technical evidence while retaining its scan ID |
| Rule result occurrences | Payload ID + bucket + rule + structural target/index | Preserve violations, incomplete results, passes and inapplicable rule observations separately |
| Criterion catalog | Standard version + criterion ID | Stable criterion names/levels and mapping for the selected WCAG version |
| Review evidence | Original snapshot ID + criterion/check ID | Self-declared criterion decision, reviewer snapshot, timestamp and optional scope/applicability provenance |
| Element review evidence | Snapshot ID + original review UUID | Source scan/structural target, decision, actor/time and explicit element Not Applicable reason |
| Finding confirmations | Snapshot ID + original verification UUID | Explicit confirmation/withdrawal, source-scoped finding ID, source/verification scan references and auditor snapshot |
| Preserved events | Original event ID | Original evidence-event type and contents; do not reinterpret repeated preservation as a new human action |
| Auditor mappings | Local auditor UUID + future application mapping | Preserve original self-declared names/IDs; separately map to authenticated people under application control |

All tables belong to a dedicated audit/reporting area protected by the application's existing authorization. Operational business tables are not used as the audit ledger. Database-specific keys, types, indexes, migrations and access checks remain proposals until the actual application is inspected.

## Identity and duplicate imports

- Bundle IDs identify representations. Original snapshot IDs identify reconstructed report states. A snapshot can occur in several bundles.
- Technical payload hashes identify exact technical content. A scan UUID alone does not identify every technical variant of that scan.
- A second import must not duplicate the same snapshot, payload or preserved event. Record ingestion separately and verify that existing evidence content agrees before treating it as a duplicate.
- Preservation `recordedAt` can differ for separate copies of the same report. Keep these observations separately rather than silently choosing one or treating them as different scan results.
- Source-scoped finding confirmation IDs refer to a source scan, rule and locator. They do not automatically equate moved elements or identify one exact payload variant when the source does not specify it.
- Do not replace unknown legacy IDs with invented UUIDs that appear to have come from the extension. Database surrogate keys may be used internally with an explicit legacy identity marker.

## Time and verification semantics

Keep scan time, human decision time, preservation time and database import time distinct. Do not use import time as the time a page was scanned or a fix was verified. Preserve missing timestamps as unknown.

Stored coverage represents a recorded calculation, while manual decisions and technical observations remain separate evidence. A cached coverage record has no dedicated calculation timestamp unless the source supplies one; do not infer it solely from a later archival/import time. Date-specific reporting must disclose what evidence and policy were used instead of retroactively treating today's calculation as a historical observation.

A missing finding is only no longer detected. Verified fixed requires the explicit source finding confirmation; a criterion Pass does not create confirmations. Historical confirmations do not clear recurring violations or certify later scans. Current status must account for current failures, stale decisions, scope limits, untested content and any required re-verification.

## Decisions still required

1. Which database engine/version backs the secured PHP application? This determines executable DDL types, JSON storage, identity constraints and transactional import syntax.
2. Where are the application's authorized module entry points and role checks maintained? Reuse them rather than inventing a separate authentication system.
3. Which approved records classification and retention policy govern stored evidence? Automatic cleanup remains disabled while this is unresolved.

These work-side dependencies are tracked in WORK-FOLLOW-UPS.md and must not block extension development. The next deliverable after confirming the engine is a proposed migration/import design for review, not execution against a work database.
