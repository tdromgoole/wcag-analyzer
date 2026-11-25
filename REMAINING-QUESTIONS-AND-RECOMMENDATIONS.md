# Remaining Questions and Recommended Answers

**Prepared:** November 24, 2026  
**Project:** Access Lens accessibility scanner  
**Status:** All Q01–Q20 recommendations accepted by the user on November 24, 2026. Required organizational facts, responsible owners, approvals and actual testing remain pending where not supplied.

This consolidates the remaining decisions from [work follow-ups](WORK-FOLLOW-UPS.md), the [development plan](DEVELOPMENT-PLAN.md), the [reporting model](REPORTING-DATA-MODEL.md) and [release preparation](RELEASE-PREPARATION.md). You do not need to answer everything yourself. Some answers belong to records management, the application owner, IT/security or the people performing reviews.

The laboratory currently has 151 scenarios/worksheets representing all 55 criteria. The final combined regression run passed 533 tests. Four real-NVDA assertions passed in Chrome and four in Edge, separately. **The 123 human review entries remain unperformed.** These results do not establish WCAG compliance.

## Acceptance recorded — November 24, 2026

The user stated: “I am good with all recomendations.” This accepts the recommended approaches for all 20 questions. Do not ask the user to choose those approaches again. Continue independent implementation under these preferences; request only missing facts or authorization when necessary for dependent work. This acceptance does not supply a records classification, platform version, physical-device matrix, named owner or completed human review, and does not authorize publication, external messaging, application access or database execution.

## How to supply remaining factual details

1. Start with Q01–Q11 at work. These resolve the records and application dependencies.
2. Assign Q12–Q18 to the people who can perform or authorize the actual testing.
3. Leave Q19 until you want distribution/publication, and Q20 until choosing the next development priority.
4. Replace each **Answer: Pending** or complete the short reply block at the end. You can send the completed Markdown file back.
5. For a design recommendation, write **Accept recommendation**, or describe the change you prefer. For an organizational fact, supply the actual fact/reference. A recommendation cannot establish a database version, records classification or authorization.
6. **Unknown — owner to confirm** is an acceptable answer. Include the responsible person or team when known. An unknown answer remains unresolved; it is not approval.

Do not include passwords, login tokens, connection strings, actual patient/client records, private page content or confidential source code. A sanitized summary, approved document reference, or a location kept at work is enough. No messages will be sent to anyone by completing this worksheet.

## A. Records and evidence ownership

### Q01. Who owns the records decision, and which classification applies?

**Who should answer:** The organization's records management authority.

**Question:** Which approved records schedule/classification governs accessibility scans, historical audit evidence, technical diagnostics, working files and final reports? Do these have different classifications?

**Recommended approach:** Ask the authority to identify the applicable classification and authoritative reference. Do not select a retention period from a generic example or a fixed scan count.

**Answer format:** Records owner/team; classification for each relevant record type; policy/schedule reference; approval date or pending status.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable. — the applicable classification is not yet known.

### Q02. What archival, retention, hold and deletion rules are approved?

**Who should answer:** Records management, with the evidence owner and IT as appropriate.

**Question:** What retention trigger/period, preservation holds, archival procedure, disposal approval and recovery requirements apply to the classified evidence?

**Recommended answer while unresolved:** Keep automatic cleanup disabled. Preserve meaningful historical evidence and use verified archives; do not assume the staging limit or a number of scans satisfies retention. Obtain an approved policy before implementing automatic deletion. Releasing a verified local staging copy is distinct from deleting the historical archive.

**Answer format:** Approved rule/reference; record types covered; retention trigger; hold rules; archive location/owner; deletion approver; restore-verification requirement. If unknown, identify who must decide.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q03. Where will evidence be kept, backed up and access-controlled?

**Who should answer:** The evidence owner and IT/security.

**Question:** Which approved evidence repository/folder and backup process will be used, who can read/write it, and who handles archive/restore and merge conflicts?

**Recommended approach:** Keep the already-chosen separate local Git checkouts and merge through Git. Each user still chooses their evidence directory; the extension needs no fixed path. Apply the supplied merge rules without replacing existing rules, retain immutable archives, and have IT confirm access and backup/restore arrangements. Git history alone is not an approved retention or backup policy.

**Answer format:** Approved location/reference (or “kept at work”); owner; read/write groups; backup/restore owner; merge reviewer. Do not include credentials.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

## B. Work-application integration and reporting

These questions concern the separate secured application. They do not add database or source-code configuration to the extension.

### Q04. Where is the authorized work-app repository and workflow?

**Who should answer:** The application owner or development lead.

**Question:** Where are the work-app repository, GitLab/AI development instructions and module entry points, and what may be inspected or changed?

**Recommended approach:** Have the owner identify the approved repository/workflow and scope first. Supply a sanitized summary or an authorized location at work. Keep application source analysis in that workflow; do not grant the extension source access or give AI application-login credentials.

**Answer format:** Owner; repository/workflow reference; authorized scope; location of development instructions; restrictions.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q05. What PHP/framework and database platform does the application actually use?

**Who should answer:** The application maintainer and database administrator.

**Question:** What are the PHP/framework and database engine/version, and where are existing module, migration and authorization conventions documented?

**Recommended approach:** Reuse the existing supported stack. Confirm it before drafting engine-specific SQL or migrations; do not choose a new database just for this extension.

**Answer format:** PHP/framework/version; database engine/version; module/migration conventions; approved schema description or reference. No connection strings.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable. — do not assume a database engine.

### Q06. Who approves AI-proposed source changes and audit-record updates?

**Who should answer:** The development lead/application owner.

**Question:** Which reviewer approves proposed remediation and accessibility-impact changes, and where is that approval recorded?

**Recommended answer:** Keep developer approval mandatory for both source changes and proposed audit updates. Record the proposal and review in the approved work-app workflow. AI may draft changes/scripts but must not log into the application or execute work-database operations. Identify the actual reviewer and approved execution process.

**Answer format:** Reviewer/role; approval location/process; authorized executor; reference to the governing development rule.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable. — the approval requirement itself is already confirmed.

### Q07. How will source changes be mapped to affected views and cleared after review?

**Who should answer:** The application development lead and accessibility reviewer.

**Question:** Where is the view/route/component inventory, how will shared-change impact be recorded, and what evidence clears a resulting review requirement?

**Recommended answer:** Use actual route/component dependencies and a documented impact assessment. Record affected page/state references, reasons, uncertainty, author and time. Review shared CSS/JavaScript/components according to their reach. Representative scans verify only their tested scope; do not silently clear untested views or flag every view for every minor edit. Require relevant new scans and human decisions before clearing review requirements.

Keep the work-app impact ledger separate until its integration and evidence fields are versioned and approved. Do not insert unsupported new fields into existing extension reports.

**Answer format:** Inventory/reference; impact-record location/owner; review-state proposal/approval process; clearing criteria; handling of uncertain impact.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q08. Which JSON fields does the existing AI/remediation process consume?

**Who should answer:** The owner of the current remediation workflow.

**Question:** Does that process support schema 2.1 and compact bundles, and which fields or assumptions must be preserved?

**Recommended approach:** Compare a sanitized sample with [the evidence contract](EVIDENCE-CONTRACT.md). Keep page paths, structural DOM locators, stable IDs and technical findings. Do not reintroduce verbatim page content, image alternative strings, query values, credentials or application source/build metadata. Document any incompatible consumer before changing formats. Use read-only preflight for structure/integrity checks.

**Answer format:** Consumer/workflow reference; required fields; supported schema/bundle versions; known incompatibilities; sanitized sample if permitted.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q09. Which application roles protect audit data and map auditor attribution?

**Who should answer:** The application owner and authorization/security maintainer.

**Question:** Who may view reports, import evidence, approve reviews, export PDFs and administer audit access? Who may map local auditor IDs to application users?

**Recommended answer:** Reuse existing authentication and authorization. Map these responsibilities onto approved existing roles rather than creating a separate login system. Keep original self-declared names/installation-specific IDs intact; maintain authenticated-user mappings separately and record corrections without rewriting historical attribution. Keep audit storage logically separated from operational application data.

**Answer format:** Existing role checks/module references; responsibility-to-role mapping; auditor-mapping owner/correction process; access restrictions.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q10. What import and database-execution process is authorized?

**Who should answer:** The application owner, development lead and database administrator.

**Question:** How will approved evidence reach the application, who initiates imports, and who may execute reviewed database changes?

**Recommended answer:** Start with explicitly approved self-contained bundles. Validate before changing reporting data, reconstruct and verify original identities/events, and use transactional idempotent imports with duplicate/conflict checks. Preserve originals or approved archival references and record ingestion separately from scan/review times. Database scripts remain proposals until reviewed and run by the approved person or deployment process—not by AI. The offline validator is a preflight, not an importer or authorization mechanism.

**Answer format:** Import entry point/owner; staging and approval process; authorized migration executor; duplicate/conflict policy; original-evidence reference.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q11. What reports and PDF requests must the work application support?

**Who should answer:** The reporting owner, accessibility/compliance lead and intended report consumers.

**Question:** Who needs reports, for which page/process scope, as of what dates or scan runs, and with what content/approval requirements?

**Recommended answer:** Support current status and historical as-of/scan-run views separately. Include scope, scan/review times, attribution, failures, outstanding manual work, re-verification history and known limits. Account for all 55 criteria without equating automatic absence of findings with compliance. Keep original failures and recurring issues visible. PDFs should be authorized snapshots of that evidence, with their generation time distinct from verification time.

**Answer format:** Audience/roles; required filters and dates; page/process scope; required fields; PDF template/approval owner; any approved redaction rules.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

## C. Human verification and actual environments

These answers schedule or define testing. They cannot substitute for performing it. Use [the current blank review template](laboratory/manual-record-template.json) and [manual protocol](laboratory/manual-nvda.html); save completed copies separately.

### Q12. Who will perform and approve the remaining human reviews?

**Who should answer:** The accessibility/testing owner.

**Question:** Who performs the 123 unperformed laboratory reviews and the inspector/report usability checks, who reviews disputed findings, and where will results be retained?

**Recommended answer:** Assign a reviewer and begin with keyboard/focus, important form/process flows, errors and tooltips, followed by contextual/perceptual/media cases. Record actual observations, environment, fixture version, actor/time and uncertainty. Leave unperformed checks not-tested. Keep automatic results, real-reader automated observations and human decisions separate; do not turn the four-per-browser NVDA runs into completed human reviews.

**Answer format:** Reviewer(s); approval/escalation owner; proposed order/schedule; result location; unresolved/disputed-result process.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q13. Which desktop browser/NVDA versions are approved at work?

**Who should answer:** IT and the accessibility/testing owner.

**Question:** Which workplace Windows, Chrome/Edge, NVDA and relevant configuration versions should be exercised, and can the separate Guidepup lane run there?

**Recommended answer:** Test the organization's supported versions and record each environment separately. Keep the established NVDA/Chrome and NVDA/Edge scope. The local successful versions are evidence of those runs, not a requirement to freeze workplace software at those versions. Retain rate 30 as the existing local preference; document any reviewer-specific configuration and Spanish language/voice support for language-part checks.

**Answer format:** Actual supported desktop matrix; configuration restrictions; approved interactive test workstation/runner; owner of version updates.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable. for the workplace; local automated Chrome/Edge verification is already complete for its recorded scope.

### Q14. Which physical mobile devices/browsers are in the supported test matrix?

**Who should answer:** The application/product owner and testing owner.

**Question:** Should manual orientation/reflow review target Android/Chrome, iPhone or iPad/Safari, both, or another approved matrix?

**Recommended approach:** Use the supported product/environment matrix and available approved hardware. Include both mobile families if both are supported; otherwise document the approved scope and remaining gaps. Do not treat desktop viewport simulations as physical-device verification or infer a WCAG exemption from an untested environment.

**Answer format:** Supported devices/browsers; available actual hardware; test owner; any scope decision/reference. “Unknown—keep unresolved” is valid.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable. — no physical-device matrix has been assumed.

### Q15. Which real touch/sensor, magnification, voice-input and password-manager checks are available?

**Who should answer:** IT and the testing owner.

**Question:** Which approved hardware/tools can be used for real gestures/motion, magnification, voice control and password-manager checks, and who will test them?

**Recommended answer:** Keep the approved desktop simulations as the starting point. Schedule actual supported hardware and a defined sensor/permission adapter before claiming real motion behavior. Use organization-approved tools and synthetic data/test accounts for the other checks; do not put real credentials in the laboratory or give AI application-login access. Test actual 200% browser behavior separately from the root-font simulation.

**Answer format:** Hardware/tools and versions; approved test environment; permission/adapter owner; assigned tester; unavailable checks to leave open.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q16. Who can evaluate media quality, real live captions and actual flashing media?

**Who should answer:** The accessibility/media owner, with qualified specialist input where required.

**Question:** Who reviews alternative meaning, caption/description timing and quality, actual autoplay audibility/policy, real live caption behavior and any required rendered-flash analysis?

**Recommended answer:** Review the synthetic samples first, then approved representative real content in its actual supported environment. Keep generated captions/streams distinct from a real captioning service. Retain non-rendering flash worksheets; they neither display a strobe nor classify general/red-flash thresholds. Obtain qualified analysis of actual media when needed rather than approving it from event counts. Confirm any non-applicability only for the reviewed scope.

**Answer format:** Media reviewer/service or approved analysis process; representative content reference kept at work; actual environment; any confirmed scope exclusions and supporting review.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q17. Where are native extension permissions and active probes authorized for manual smoke testing?

**Who should answer:** IT/security, the application owner and the test reviewer.

**Question:** Which pages/states and browser policies permit testing the installed extension, native debugger banner, Begin/Stop/cancel, navigation interruption, conflict dialogs and history/report interfaces?

**Recommended answer:** Use an approved development/staging state first. Keep passive scanning and separately started active tests distinct. Confirm the site's permitted actions and the real banner/permission behavior in each browser; application handlers can run during active testing. Preserve incomplete attempts and review scope. Test a packaged extension rather than relying only on mocked extension-API tests or the four basic NVDA fixtures.

**Answer format:** Approved environment/pages; authorized actions/restrictions; browser policy contact; reviewer; planned native UI/permission test coverage.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

### Q18. Which application samples and performance goals should be measured?

**Who should answer:** The application owner, testing owner and relevant IT/storage owner.

**Question:** Which representative pages/states and actual selected-folder save should be measured, and who agrees the performance target?

**Recommended answer:** Measure small/medium/large pages plus image/gradient contrast, modal/tab/process states and real folder save/permission latency. Record sanitized counts, timings, scope and environment only. Compare like-for-like profiles, then agree a practical target. Do not convert the small synthetic benchmark into a production speed guarantee or remove evidence simply to hit a number.

**Answer format:** Representative sample references kept at work; measurement owner/environment; storage scenario; target owner; target or “measure first.”

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

## D. Distribution and later engineering choices

### Q19. Is distribution private or public, and who owns release approval?

**Who should answer:** The product/application owner, publisher and relevant privacy/licensing reviewers.

**Question:** Is the next artifact for private evaluation/internal distribution or a public store? Who approves its destination, tested scope, listing, privacy/permission disclosure, imagery, licenses and final ZIP?

**Recommended answer:** Use the prepared local ZIP for controlled review first. Choose the destination and responsible publisher before any upload. Describe tested capabilities and limits without claiming WCAG certification. Review current publication requirements and notices. The optional laboratory's synthetic voice/media rights need review if that laboratory is distributed; those assets are excluded from the extension ZIP. No publication has been authorized or performed.

**Answer format:** Private/internal/public goal; publisher/release owner; intended destination; reviewers; listing/imagery/license decisions; approval status.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable. — local preparation does not authorize publication.

### Q20. Which deferred engineering work should follow actual review findings?

**Who should answer:** You and the development/testing lead.

**Question:** Once the handoff information or human findings are available, should the next extension work address reviewed defects, dynamic popup capture/rebinding, additional reliable automation, or another demonstrated gap?

**Recommended answer:** Fix reviewed correctness/usability/privacy defects first. Then prioritize a demonstrated application need with isolated regression cases. Keep dynamic/replaced popups manual until a guided workflow is designed and verified; do not silently rebind them or infer a relationship from application handler source. Keep TypeScript migration separately tracked, as already decided. Work-app integration is a separate authorized implementation, not an extension dependency.

**Answer format:** Priority; observed problem/evidence; intended scope; owner. “Fix reviewed findings first; defer the rest” is an acceptable design preference.

**Answer:** Recommendation accepted by the user on November 24, 2026. Required facts, owner confirmation, organizational authorization or actual verification remain pending where applicable..

## Short answer block

Copy this into a reply, or edit it here. You can answer a subset first. “Accept recommendation” applies to a proposed approach, not to unknown facts or another person's approval.

```text
Q01 Records owner and classification/reference:
Q02 Approved retention/archive/hold/deletion rules, or owner to confirm:
Q03 Evidence location/reference, access, backup and merge owners:
Q04 Authorized work-app repository/workflow and owner:
Q05 Actual PHP/framework/database versions and module conventions:
Q06 Approval reviewer/process and authorized executor:
Q07 View/component inventory, impact-record process and clearing criteria:
Q08 JSON consumers, required fields and supported versions:
Q09 Existing roles and auditor-ID mapping owner/process:
Q10 Approved import/migration process and original-evidence handling:
Q11 Report/PDF audience, scope, dates, fields and approval owner:
Q12 Human reviewers, review order and results location:
Q13 Supported workplace desktop/NVDA matrix and runner:
Q14 Physical mobile device/browser matrix, or leave unresolved:
Q15 Available touch/sensor/magnification/voice/manager tools and testers:
Q16 Media reviewers, live-caption process and qualified flash analysis:
Q17 Approved native-extension test environment/actions and policy owner:
Q18 Representative performance samples and target, or measure first:
Q19 Distribution goal, publisher/reviewers and approval status:
Q20 Next engineering priority after review findings:
```

## Suggested requests to the people who can supply answers

**Records authority (Q01–Q02):** “Which approved classification and retention/hold/archive/disposal requirements apply to accessibility scan history, technical evidence, working files and final reports? Please identify the responsible owner and authoritative reference. Automatic cleanup is currently disabled.”

**Application/development/DB owners (Q03–Q11):** “Please identify the authorized repository/workflow, actual PHP/database stack, existing role checks, JSON field dependencies and approved import/migration process for the proposed accessibility reporting module. We need reviewed impact assessments and developer approval; the extension stays standalone and AI will not log into the app or execute database operations.”

**Testing/IT/accessibility owners (Q12–Q18):** “Please identify reviewers, supported desktop/mobile/tools, permitted installed-extension test states, media-analysis support and representative performance samples. We have scoped automated evidence, but the current 123 human reviews and actual workplace/device conditions remain unverified.”

**Release owner (Q19):** “Please confirm private/internal/public distribution, the responsible publisher and review of tested claims, privacy/permissions, imagery, notices and final artifact. A local allowlisted ZIP exists; nothing has been published.”

These are templates for you to use, not sent messages or recorded approvals.

## Decisions already settled — do not answer them again

- Keep JavaScript; track any TypeScript migration separately.
- Keep the extension standalone, without embedded AI, application-source access or database configuration.
- Allow full page paths; exclude query strings, fragments and embedded credentials. Retain structural DOM locators, not application source filenames/build metadata.
- Require developer approval before AI-proposed remediation/audit changes. AI must not log into the work application or execute its database operations.
- Keep automatic evidence cleanup disabled while the retention policy is unresolved.
- Allow scans with unknown attribution. Auditor names are self-declared; use separate profiles/computers and installation-specific IDs. Later authenticated mapping belongs to the work app.
- Developers use separate local Git checkouts and choose their own evidence directories.
- Use self-contained compact bundles, opened as read-only historical evidence in the extension.
- Require confirmation for applicability suggestions and element-level Not Applicable decisions; do not automatically approve a whole criterion.
- Keep completed scans when ordinary scanning is canceled; record an interrupted attempt. Auxiliary interaction observations retain their explicitly incomplete evidence.
- Audit independently openable embedded documents separately and retain the parent's scope warning.
- Keep passive and active tooltip modes, current results per trigger, explicit custom pairing and historical suggestions requiring fresh confirmation.
- Use NVDA with Chrome/Edge; the local requested eSpeak rate remains 30. Automated observations do not complete the human checklist.
- Keep physical-device simulation results distinct from actual hardware verification, and hold unresolved questions while independent work is possible.

## Recording a resolved answer

For each resolved item, record the date, respondent/owner, actual answer, approved reference where required, status and affected implementation. Then update the resolution log in [WORK-FOLLOW-UPS.md](WORK-FOLLOW-UPS.md) and the relevant [plan](DEVELOPMENT-PLAN.md) section. Do not check off actual testing, organizational approvals or deployment just because a recommendation was accepted.
