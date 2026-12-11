// Persist preferences, the folder handle, and opt-in compact content-free history; never raw reports.
globalThis.accessLensSettings = {
  mergeReview(first, second) {
    if (globalThis.accessLensWorkflow?.mergeReview) return accessLensWorkflow.mergeReview(first, second);
    // Storage-only legacy callers do not load the workflow catalog.
    if (first?.elementReviews || second?.elementReviews) throw this.failure('INVALID_REPORT');
    return !first || Date.parse(second.checkedAt) >= Date.parse(first.checkedAt) ? second : first;
  },
  mergeSameScanEvidence(incoming, previous, staleDays) {
    if (!incoming.scanId || incoming.scanId !== previous.scanId) return incoming;
    if (incoming.scannedAt !== previous.scannedAt || incoming.pagePath !== previous.pagePath || incoming.pageState?.key !== previous.pageState?.key ||
      incoming.pageIdentity?.pageKey !== previous.pageIdentity?.pageKey) throw this.failure('REPORT_CONFLICT');
    const conflict = (first, second, subject) => {
      if (first && second && Number.isFinite(Date.parse(first.checkedAt)) && Date.parse(first.checkedAt) === Date.parse(second.checkedAt) && first.status !== second.status) {
        const decision = record => ({ status: record.status, checkedAt: record.checkedAt, attribution: record.attribution || null });
        throw Object.assign(this.failure('REVIEW_CONFLICT'), { conflict: { scanId: incoming.scanId, ...subject, incoming: decision(first), previous: decision(second) } });
      }
    };
    const checklist = Object.assign(Object.create(null), incoming.manualChecks || {});
    for (const [id, check] of Object.entries(previous.manualChecks || {})) {
      const current = checklist[id]; conflict(current, check, { kind: 'criterion', checkId: id });
      for (const element of check.elementReviews || []) conflict(current?.elementReviews?.find(item => item.scanId === element.scanId && JSON.stringify(item.target) === JSON.stringify(element.target)), element, { kind: 'element', checkId: id, target: element.target });
      checklist[id] = this.mergeReview(current, check);
    }
    if (incoming.manualChecks || previous.manualChecks) incoming.manualChecks = checklist;
    if (incoming.findingVerifications || previous.findingVerifications) {
      for (const record of previous.findingVerifications || []) conflict(incoming.findingVerifications?.find(item => item.findingId === record.findingId), record, { kind: 'finding-verification', findingId: record.findingId });
      if (!globalThis.accessLensWorkflow?.mergeVerifications) throw this.failure('INVALID_REPORT');
      incoming.findingVerifications = accessLensWorkflow.mergeVerifications(incoming.findingVerifications, previous.findingVerifications);
    }
    const olderRun = previous.keyboardTest, currentRun = incoming.keyboardTest;
    if (olderRun) {
      if (currentRun?.id === olderRun.id) conflict(currentRun.assessment, olderRun.assessment, { kind: 'keyboard-assessment', runId: currentRun.id });
      if (!currentRun || Date.parse(olderRun.startedAt) > Date.parse(currentRun.startedAt) ||
        currentRun.id === olderRun.id && Date.parse(olderRun.assessment?.checkedAt) > Date.parse(currentRun.assessment?.checkedAt || 0)) incoming.keyboardTest = olderRun;
    }
    for (const key of ['textSpacingTest']) if (previous[key] && (!incoming[key] || Date.parse(previous[key].finishedAt) > Date.parse(incoming[key].finishedAt))) incoming[key] = previous[key];
    for (const discovered of previous.supplementalChecks?.checks?.filter(check => ['listener-interaction','reflow','browser-zoom','pointer-cancellation','bypass-behavior','form-feedback','orientation-portrait','orientation-landscape','text-resize'].includes(check.id)) || []) {
      const current = incoming.supplementalChecks?.checks?.find(check => check.id === discovered.id);
      if (!current || Date.parse(discovered.finishedAt) > Date.parse(current.finishedAt)) {
        incoming.supplementalChecks = { ...(incoming.supplementalChecks || previous.supplementalChecks), checks: [...(incoming.supplementalChecks?.checks || []).filter(check => check.id !== discovered.id), discovered] };
      }
    }
    for(const old of previous.supplementalChecks?.checks?.filter(check=>check.id?.startsWith('review-helper-'))||[]){
      const current=incoming.supplementalChecks?.checks?.find(check=>check.id===old.id);
      let merged=!current||Date.parse(old.finishedAt)>Date.parse(current.finishedAt)?structuredClone(old):structuredClone(current);
      if(old.id==='review-helper-scope-support'&&current){
        const combinations=new Map();
        for(const source of [old,current])for(const row of source.observations.filter(item=>item.measurements.phase==='support-result')){
          const key=JSON.stringify([row.measurements.browserFamily,row.measurements.assistiveTechnology]),time=Date.parse(row.measurements.observedAt||source.finishedAt),prior=combinations.get(key);
          if(!prior||time>prior.time)combinations.set(key,{time,rows:[row]});
          else if(time===prior.time&&!prior.rows.some(item=>item.measurements.reviewOutcome===row.measurements.reviewOutcome))prior.rows.push(row);
        }
        const rows=[...combinations.values()].flatMap(item=>item.rows);
        merged.observations=merged.observations.filter(item=>item.measurements.phase!=='support-result').concat(rows);merged.observationLimit=0;
        const summary=merged.observations.find(item=>item.measurements.phase==='review-summary');if(summary)summary.measurements.supportObservationCount=rows.length;
      }
      incoming.supplementalChecks={...(incoming.supplementalChecks||previous.supplementalChecks),checks:[...(incoming.supplementalChecks?.checks||[]).filter(check=>check.id!==old.id),merged]};
    }
    const tooltipRuns=[...(incoming.supplementalChecks?.checks || []),...(previous.supplementalChecks?.checks || [])].filter(check=>check.id==='tooltip-interaction');
    for(const check of previous.supplementalChecks?.checks?.filter(check=>['state-contrast','dialog-behavior'].includes(check.id)) || []){
      const current=incoming.supplementalChecks?.checks?.find(item=>item.id===check.id&&JSON.stringify(item.target)===JSON.stringify(check.target));
      if(!current||Date.parse(check.finishedAt)>Date.parse(current.finishedAt))incoming.supplementalChecks={...(incoming.supplementalChecks || previous.supplementalChecks),checks:[...(incoming.supplementalChecks?.checks || []).filter(item=>item!==current),check]};
    }
    if(tooltipRuns.length)incoming.supplementalChecks={...(incoming.supplementalChecks || previous.supplementalChecks),checks:[...(incoming.supplementalChecks?.checks || []).filter(check=>check.id!=='tooltip-interaction'),...accessLensMergeTooltipInteractions(tooltipRuns)]};
    const plans=new Map();
    for(const plan of [...(previous.supplementalChecks?.samplingPlans || []),...(incoming.supplementalChecks?.samplingPlans || [])]){
      const valid=accessLensSamplingPlan(plan),existing=plans.get(valid.id);
      if(existing&&JSON.stringify(existing)!==JSON.stringify(valid))throw this.failure('REPORT_CONFLICT');
      plans.set(valid.id,valid);
    }
    if(plans.size){if(plans.size>100)throw this.failure('REPORT_CONFLICT');incoming.supplementalChecks ||= {checks:[]};incoming.supplementalChecks.samplingPlans=[...plans.values()];}
    const previousScope=previous.supplementalChecks?.applicabilityScope,currentScope=incoming.supplementalChecks?.applicabilityScope;
    if(previousScope&&(!currentScope||Date.parse(previousScope.checkedAt)>Date.parse(currentScope.checkedAt))){incoming.supplementalChecks ||= {checks:[]};incoming.supplementalChecks.applicabilityScope=previousScope;}
    const invalidations=[previous.supplementalChecks?.applicabilityInvalidatedAt,incoming.supplementalChecks?.applicabilityInvalidatedAt].filter(value=>Number.isFinite(Date.parse(value))).sort((a,b)=>Date.parse(a)-Date.parse(b));
    if(invalidations.length){incoming.supplementalChecks ||= {checks:[]};incoming.supplementalChecks.applicabilityInvalidatedAt=invalidations[0];}
    const reopened=[...new Set([...(previous.supplementalChecks?.applicabilityReopened || []),...(incoming.supplementalChecks?.applicabilityReopened || [])])];
    if(reopened.length){incoming.supplementalChecks ||= {checks:[]};incoming.supplementalChecks.applicabilityReopened=reopened;}
    if (globalThis.accessLensWorkflow?.coverage) incoming.wcagCoverage = accessLensWorkflow.coverage(incoming, staleDays);
    return incoming;
  },
  reviewDecision(record) {
    return record && { status: record.status, checkedAt: new Date(record.checkedAt).toISOString(), attribution: accessLensAttribution(record.attribution) };
  },
  changedReviewConflict(report, source, conflict) {
    return Object.assign(this.failure('REVIEW_CONFLICT_CHANGED'), { conflict: { ...conflict, cause: 'source-changed',
      incoming: this.reviewDecision(accessLensConflictSubject(report, conflict)), previous: this.reviewDecision(accessLensConflictSubject(source, conflict)) } });
  },
  assertReviewResolution(report, source, guard) {
    const conflict = accessLensReviewConflict(guard.conflict);
    const same = (first, second) => JSON.stringify(this.reviewDecision(first)) === JSON.stringify(second);
    if (!same(accessLensConflictSubject(report, conflict), guard.confirmation) || Date.parse(guard.confirmation.checkedAt) <= Math.max(Date.parse(conflict.incoming.checkedAt), Date.parse(conflict.previous.checkedAt))) throw this.failure('REVIEW_CONFLICT_CHANGED');
    if (source.scanId !== report.scanId) {
      if (Date.parse(source.scannedAt) >= Date.parse(report.scannedAt)) throw this.failure('REVIEW_CONFLICT_CHANGED');
      return;
    }
    const record = accessLensConflictSubject(source, conflict);
    if (record && !same(record, conflict.previous) && !same(record, conflict.incoming) && !same(record, guard.confirmation)) throw this.changedReviewConflict(report, source, conflict);
  },
  async resolveReviewConflict({ report, filename, conflict, status, notApplicableConfirmed, metadata }) {
    if (!/^access-lens-[a-f0-9]{64}\.json$/.test(filename || '')) throw this.failure('INVALID_FILENAME');
    conflict = accessLensReviewConflict(conflict);
    report = this.normalizeEvidence(report);
    const settings = await this.read();
    if (accessLensFeatures.policy(settings, report.pagePath).excluded) throw this.failure('INVALID_REVIEW_RESOLUTION');
    const same = (first, second) => JSON.stringify(this.reviewDecision(first)) === JSON.stringify(second);
    const current = accessLensConflictSubject(report, conflict);
    if (!current || !same(current, conflict.incoming)) throw this.failure('REVIEW_CONFLICT_CHANGED');
    const statuses = conflict.kind === 'finding-verification' ? ['verified-fixed','withdrawn'] : conflict.kind === 'keyboard-assessment' ? ['not-reviewed','pass','fail'] : ['not-tested','pass','fail','not-applicable'];
    if (!statuses.includes(status) || conflict.checkId?.startsWith('scope-') && status === 'not-applicable' || status === 'not-applicable' && notApplicableConfirmed !== true) throw this.failure('INVALID_REVIEW_RESOLUTION');
    if (conflict.kind === 'element' && !accessLensWorkflow.criteria.some(item => item.id === conflict.checkId)) throw this.failure('INVALID_REVIEW_RESOLUTION');
    if (conflict.kind === 'keyboard-assessment' && await this.requiredFreshTraversal(filename, report.keyboardTest)) throw this.failure('FRESH_TRAVERSAL_REQUIRED');
    const sources = [];
    const pending = (await this.pending())[filename];
    if (pending) sources.push(pending.report);
    if (settings.directory) {
      if (await settings.directory.queryPermission({ mode: 'readwrite' }) !== 'granted') throw this.failure('FOLDER_PERMISSION');
      try {
        const file = await (await settings.directory.getFileHandle(filename)).getFile();
        if (file.size > 20 * 1024 * 1024) throw this.failure('INVALID_SAVED_REPORT');
        if (file.size) sources.push(this.normalizeEvidence(JSON.parse(await file.text())));
      } catch (error) { if (error.name !== 'NotFoundError') throw error; }
    }
    let matching = false;
    for (const source of sources) {
      if (source.scanId !== report.scanId) {
        if (Date.parse(source.scannedAt) >= Date.parse(report.scannedAt)) throw this.failure('REVIEW_CONFLICT_CHANGED');
        continue;
      }
      if (source.scannedAt !== report.scannedAt || source.pagePath !== report.pagePath || source.pageState?.key !== report.pageState?.key || source.pageIdentity?.pageKey !== report.pageIdentity?.pageKey) throw this.failure('REVIEW_CONFLICT_CHANGED');
      const record = accessLensConflictSubject(source, conflict);
      if (record && !same(record, conflict.previous) && !same(record, conflict.incoming)) {
        await this.retainSnapshot(report, filename); await this.retainSnapshot(source, filename);
        throw this.changedReviewConflict(report, source, conflict);
      }
      if (same(record, conflict.previous)) matching = true;
    }
    if (!matching) throw this.failure('REVIEW_CONFLICT_CHANGED');
    if (conflict.kind === 'finding-verification' && status === 'verified-fixed' && report.results?.violations?.some(rule => rule.id === current.rule && rule.nodes?.some(node => JSON.stringify(node.target) === JSON.stringify(current.target)))) throw this.failure('INVALID_REVIEW_RESOLUTION');
    // Preserve the observed decisions before making a new one. No original actor
    // or timestamp is edited or transferred to the confirmation.
    await this.retainSnapshot(report, filename);
    for (const source of sources) await this.retainSnapshot(source, filename);
    const attribution = await this.auditor(), now = Date.now();
    if (now <= Math.max(Date.parse(conflict.incoming.checkedAt), Date.parse(conflict.previous.checkedAt))) throw this.failure('REVIEW_CLOCK_CONFLICT');
    current.status = status; current.checkedAt = new Date(now).toISOString(); current.attribution = attribution;
    // This is a fresh human decision, not a renewed machine absence hint.
    delete current.applicabilityDecision;
    if (status !== 'not-applicable') { delete current.notApplicableReason; }
    else if (conflict.kind === 'element') current.notApplicableReason = 'auditor-confirmed-element-not-applicable';
    report.wcagCoverage = accessLensWorkflow.coverage(report, settings.staleDays);
    report = this.normalizeEvidence(report);
    await this.retainSnapshot(report, filename);
    // Queue explicitly, including when folder access has been removed. A new
    // confirmation must not authorize an unsolicited browser download.
    const guard = { conflict, confirmation: this.reviewDecision(accessLensConflictSubject(report, conflict)) };
    const result = await this.saveRecoverable(report, false, filename, metadata, true, false, guard);
    return { ...result, confirmedReport: report };
  },
  async auditor() {
    const profile = await this.read('auditor-profile');
    return profile.attribution == null ? null : accessLensAttribution(profile.attribution);
  },
  async saveAuditor(firstName, lastName) {
    firstName = firstName.trim(); lastName = lastName.trim();
    const previous = await this.auditor();
    const attribution = !firstName && !lastName ? null : accessLensAttribution({
      auditorId: previous?.auditorId || crypto.randomUUID(), firstName, lastName, identityType: 'self-declared', authenticated: false
    });
    await this.write({ attribution }, 'auditor-profile');
    return attribution;
  },
  failure(code) { return Object.assign(new Error(code), { code }); },
  saveError(error) {
    // Never return native messages: they can include local file paths.
    const codes = {
      FOLDER_PERMISSION: 'Folder access needs to be restored. Open Settings, click Restore folder access, then retry saving.',
      README_WRITE: 'Could not create or update readme.md in the selected folder. Check folder access, then retry saving or archiving.',
      NO_FOLDER: 'Choose a save folder in Settings before saving automatically or reading site reports.',
      FRESH_TRAVERSAL_REQUIRED: 'Complete a fresh keyboard traversal before assessing this run. Earlier ambiguous transcripts cannot be selected or reassessed.',
      INVALID_REPORT: 'The report format does not match this extension version. Replace the entire extension folder with the latest build, reload the extension, then refresh this webpage and scan again.',
      INVALID_FILENAME: 'The report filename is outdated. Reload the extension and webpage, then scan again.',
      QUEUE_FULL: 'The recovery queue is full (100 reports or 20 MB). Retry or delete queued reports in Settings. This report was not queued.',
      TOOLTIP_TRIGGER_LIMIT: 'This report already contains the maximum 100 tooltip trigger results. Its evidence was retained; start a new scan or review the existing results.',
      TOOLTIP_RUN_CONFLICT: 'Equal-time tooltip runs disagree. Original evidence was retained. Run a fresh active test for the affected trigger before retrying the save.',
      HISTORY_FULL: 'Local evidence preservation is full (100 snapshots or 20 MB). This report was not queued. Open Settings and archive preserved evidence to the selected folder, then retry the save.',
      HISTORY_CONFLICT: 'An evidence archive could not be verified or conflicts with its snapshot identifier. Local evidence was retained. Check the archive before retrying; conflicting files were not replaced.',
      BUNDLE_TOO_LARGE: 'This compact bundle exceeds 25 MB. Local evidence was retained. Use individual snapshot archival or export the existing full evidence JSON.',
      HISTORY_UNAVAILABLE: 'Evidence preservation is unavailable. Reload the extension and webpage before saving; the existing report was not replaced.',
      UNSAFE_EVIDENCE: 'This report contains unsupported or content-bearing fields. Its original was retained and the operation stopped. Use a supported sanitized export or review the legacy report before retrying.',
      PENDING_SAVES: 'Some reports remain queued. Restore folder access and check the recovery queue in Settings.',
      NotAllowedError: 'The browser denied folder access. Open Settings and restore access or choose the folder again.',
      SecurityError: 'The browser blocked folder access. Open Settings and choose an allowed folder.',
      NotFoundError: 'The selected folder or file is no longer available. Choose the folder again in Settings.',
      NoModificationAllowedError: 'The report file is locked or read-only. Close applications using it, or choose another folder.',
      QuotaExceededError: 'There is not enough storage available. Free disk space or choose another folder.',
      InvalidStateError: 'The file is busy or unavailable. Close other writers and retry saving.',
      AbortError: 'The save was interrupted. Retry saving.',
      NEWER_REPORT: 'A newer scan is already saved for this page. Scan the page again before saving; the newer file was not replaced.',
      REPORT_CONFLICT: 'The saved file belongs to a different page or state. Check the report file before retrying; it was not replaced.',
      REVIEW_CONFLICT: 'Conflicting review decisions have the same timestamp. Both submissions remain in evidence history; the current report was not replaced. Review and record a new decision before retrying.',
      REVIEW_CONFLICT_CHANGED: 'This conflict changed or belongs to an earlier scan. Save again to load the current conflict before confirming a new decision.',
      REVIEW_CLOCK_CONFLICT: 'The computer clock is not later than the conflicting decisions. Check the clock before recording a new confirmation.',
      INVALID_REVIEW_RESOLUTION: 'A new confirmation could not be recorded. Review the subject and required applicability confirmation, then retry.',
      INVALID_SAVED_REPORT: 'The saved JSON could not be read or validated. Repair the file or choose another folder before retrying; it was not replaced.'
    };
    const code = Object.hasOwn(codes, error?.code) ? error.code : Object.hasOwn(codes, error?.name) ? error.name : 'SAVE_FAILED';
    let conflict;
    if (['REVIEW_CONFLICT','REVIEW_CONFLICT_CHANGED'].includes(code) && error.conflict) {
      try { conflict = accessLensReviewConflict(error.conflict); } catch { /* Unsupported context remains an explicit unresolved conflict. */ }
    }
    return { error: codes[code] || 'Could not save JSON. Restore folder access in Settings, then retry. If it still fails, choose another folder.', code, ...(conflict ? { conflict } : {}) };
  },
  async database() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('access-lens-settings', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('preferences');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },
  async read(key = 'save') {
    const db = await this.database();
    try {
      return await new Promise((resolve, reject) => {
        const request = db.transaction('preferences').objectStore('preferences').get(key);
        request.onsuccess = () => resolve(request.result || { autoSave: false });
        request.onerror = () => reject(request.error);
      });
    } finally { db.close(); }
  },
  async write(settings, key = 'save') {
    const db = await this.database();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('preferences', 'readwrite');
        transaction.objectStore('preferences').put(settings, key);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error || new Error('Settings were not saved.'));
      });
    } finally { db.close(); }
  },
  async history(filename, next, includeArchive = false) {
    if (!/^access-lens-[a-f0-9]{64}\.json$/.test(filename || '')) throw new Error('Invalid history key.');
    const settings = await this.read();
    const key = 'history:' + filename;
    const previous = settings.rememberHistory ? await this.read(key) : {};
    if (next) {
      if (settings.rememberHistory) await this.write(next, key);
      return { enabled: Boolean(settings.rememberHistory) };
    }
    const saved = await this.savedReview(filename, settings);
    const pending = this.pending ? (await this.pending())[filename]?.report : null;
    const queued = pending ? this.reviewChoices(pending) : {};
    const retained = this.retainedSnapshots ? Object.values(await this.retainedSnapshots()).filter(entry => entry.filename === filename) : [];
    const preserved = retained.map(entry => this.reviewChoices(entry.report));
    const archive = includeArchive && this.archivedFindingReports ? await this.archivedFindingReports(filename, settings) : null;
    if (archive) preserved.push(...archive.reports.map(report => this.reviewChoices(report)));
    const readSources = [previous, saved, ...preserved, queued];
    const latestSource = readSources.filter(source => Number.isFinite(Date.parse(source.sourceScannedAt))).sort((a,b) => Date.parse(b.sourceScannedAt) - Date.parse(a.sourceScannedAt))[0];
    let restored;
    if (globalThis.accessLensWorkflow?.readReviewEvidence) restored = accessLensWorkflow.readReviewEvidence(readSources, latestSource?.sourceScanId);
    else {
      // Legacy storage-only clients can retrieve one original record without
      // interpreting it. Never guess how to combine multiple sources here.
      const available = readSources.filter(source => Object.keys(source.checklist || {}).length || source.keyboardTest || source.findingVerifications?.length);
      if (available.length > 1) throw this.failure('HISTORY_UNAVAILABLE');
      restored = { checklist: available[0]?.checklist || {}, keyboardTest: available[0]?.keyboardTest, findingVerifications: available[0]?.findingVerifications || [], reviewConflictCount: 0 };
    }
    const { checklist, keyboardTest } = restored;
    const historicalFindings = this.findingCandidates && globalThis.accessLensWorkflow && globalThis.accessLensElementReviews
      ? await this.findingCandidates([...retained.map(entry => entry.report), ...(archive?.reports || [])]) : null;
    if (historicalFindings && archive) { historicalFindings.scope = 'local-and-selected-folder-archive'; historicalFindings.archiveSources = archive.sources; }
    return { enabled: Boolean(settings.rememberHistory || settings.directory || preserved.length), baseline: previous.baseline, checklist: Object.keys(checklist).length ? checklist : undefined, keyboardTest,
      ...(historicalFindings && (archive || historicalFindings.findings.length || historicalFindings.limited || historicalFindings.unsupportedSources) ? { historicalFindings } : {}),
      ...(restored.keyboardRunConflict ? { keyboardRunConflict: restored.keyboardRunConflict } : {}),
      ...(restored.findingVerifications.length ? { findingVerifications: restored.findingVerifications } : {}),
      ...(restored.reviewConflictCount ? { reviewConflicts: restored.reviewConflicts, reviewConflictCount: restored.reviewConflictCount, reviewConflictsTruncated: restored.reviewConflictsTruncated } : {}) };
  },
  async requiredFreshTraversal(filename, run) {
    const history = await this.history(filename);
    const boundaries = [history.keyboardRunConflict?.startedAt, run?.freshTraversalAfter].map(Date.parse).filter(Number.isFinite);
    if (!boundaries.length) return null;
    const boundary = Math.max(...boundaries);
    return run?.status === 'completed' && Date.parse(run.startedAt) > boundary ? null : new Date(boundary).toISOString();
  },
  async savedReview(filename, settings) {
    if (!/^access-lens-[a-f0-9]{64}\.json$/.test(filename || '')) throw this.failure('INVALID_FILENAME');
    if (!settings.directory) return {};
    if (await settings.directory.queryPermission({ mode: 'readwrite' }) !== 'granted') throw this.failure('FOLDER_PERMISSION');
    let file;
    try { file = await (await settings.directory.getFileHandle(filename)).getFile(); }
    catch (error) { if (error.name === 'NotFoundError') return {}; throw error; }
    // A saved report is data, never executable content or a source of UI markup.
    if (file.size > 20 * 1024 * 1024) throw this.failure('INVALID_REPORT');
    const report = JSON.parse(await file.text());
    if (!['2.0', '2.1'].includes(report?.schemaVersion) || !['content-free', 'alternative-text-included'].includes(report?.privacy?.mode)) throw this.failure('INVALID_REPORT');
    this.validateEvidenceFields?.(report);
    return this.reviewChoices(report);
  },
  async loadSiteReport(address) {
    const site = new URL(address);
    if (!['http:', 'https:'].includes(site.protocol)) throw this.failure('INVALID_REPORT');
    const settings = await this.read();
    if (!settings.directory) throw this.failure('NO_FOLDER');
    if (await settings.directory.queryPermission({ mode: 'readwrite' }) !== 'granted') throw this.failure('FOLDER_PERMISSION');
    const sources = { matchingFiles: 0, includedFiles: 0, otherSites: 0, invalid: 0, unreadable: 0, oversized: 0, bytesRead: 0, limitReached: false };
    const collection = accessLensFeatures.siteReportCollection();
    // Sequential reads bound memory and avoid overwhelming the browser's file API.
    for await (const [filename, handle] of settings.directory.entries()) {
      if (handle.kind !== 'file' || !/^access-lens-[a-f0-9]{64}(?: \(\d+\))?\.json$/.test(filename)) continue;
      sources.matchingFiles++;
      let file, text;
      try {
        file = await handle.getFile();
        if (file.size > 20 * 1024 * 1024) { sources.oversized++; continue; }
        sources.bytesRead += file.size;
        text = await file.text();
      } catch { sources.unreadable++; continue; }
      try {
        const raw = JSON.parse(text);
        if (new URL(raw.pagePath).origin !== site.origin) { sources.otherSites++; continue; }
        this.validateEvidenceFields?.(raw);
        const evidence = accessLensFeatures.reportEvidence(raw, filename);
        accessLensFeatures.collectSiteReportRecord(collection, evidence, site.origin); sources.includedFiles++;
      } catch { sources.invalid++; }
    }
    const siteFilename = await accessLensFilename(site.origin + '/', '', {});
    const map = await this.sitemap(siteFilename.slice(12, -5));
    const result = accessLensFeatures.savedSiteReport([], site.origin, map, settings.staleDays, sources, collection);
    const pending = this.pending ? Object.values(await this.pending()) : [];
    result.sources.queuedReports = pending.filter(entry => {
      try { return new URL(entry.report.pagePath).origin === site.origin; } catch { return false; }
    }).length;
    if (result.sources.queuedReports) result.sources.partial = true;
    return result;
  },
  async mergeSavedReview(report, file, preservePrevious, staleDays, resolutionGuard) {
    let previous;
    try {
      const snapshot = await file.getFile();
      // Empty files have no review evidence and can remain after a failed first
      // write. Allow the recovery queue to complete those initial saves.
      if (!snapshot.size) return report;
      if (snapshot.size > 20 * 1024 * 1024) throw new Error('Oversized saved report');
      previous = JSON.parse(await snapshot.text());
      this.validateEvidenceFields?.(previous);
      if (!['2.0', '2.1'].includes(previous?.schemaVersion) || !['content-free','alternative-text-included'].includes(previous?.privacy?.mode) || !Number.isFinite(Date.parse(previous.scannedAt))) throw new Error('Invalid saved report');
    } catch (error) {
      if (error.name === 'NotFoundError') return report;
      throw this.failure('INVALID_SAVED_REPORT');
    }
    if (previous.pagePath !== report.pagePath || previous.pageState?.key !== report.pageState?.key ||
      previous.pageIdentity?.pageKey && report.pageIdentity?.pageKey && previous.pageIdentity.pageKey !== report.pageIdentity.pageKey) throw this.failure('REPORT_CONFLICT');
    if (Date.parse(previous.scannedAt) > Date.parse(report.scannedAt)) throw this.failure('NEWER_REPORT');
    if (preservePrevious) await preservePrevious(previous);
    if (resolutionGuard) this.assertReviewResolution(report, previous, resolutionGuard);
    if (report.scanId && report.scanId === previous.scanId) this.mergeSameScanEvidence(report, this.normalizeEvidence(previous), staleDays);
    // The file is reread immediately before writing, not only when the panel opens.
    // Require dated, known decisions so externally edited files remain reviewable.
    if (globalThis.accessLensWorkflow) {
      let disk, incoming;
      try {
        const validate = value => {
          for (const [id] of accessLensWorkflow.checklist) {
            const check = value.manualChecks?.[id];
            if (check && (!['not-tested','pass','fail','not-applicable'].includes(check.status) || !Number.isFinite(Date.parse(check.checkedAt)) || id.startsWith('scope-') && check.status === 'not-applicable')) throw new Error('Invalid decision');
          }
          return this.reviewChoices(value);
        };
        disk = validate(previous); incoming = validate(report);
      } catch { throw this.failure('INVALID_SAVED_REPORT'); }
      const checklist = { ...incoming.checklist };
      for (const [id, check] of Object.entries(disk.checklist)) checklist[id] = this.mergeReview(checklist[id], check);
      report.manualChecks = checklist;
      if (incoming.findingVerifications || disk.findingVerifications) report.findingVerifications = accessLensWorkflow.mergeVerifications(incoming.findingVerifications, disk.findingVerifications);
      if (disk.keyboardTest) {
        const current = report.keyboardTest;
        if (!current || Date.parse(disk.keyboardTest.startedAt) > Date.parse(current.startedAt) ||
          disk.keyboardTest.id === current.id && Date.parse(disk.keyboardTest.assessment?.checkedAt) >= Date.parse(current.assessment?.checkedAt || 0)) report.keyboardTest = disk.keyboardTest;
      }
    }
    return report;
  },
  reviewChoices(report) {
    const checklist = {};
    for (const [id] of accessLensWorkflow.checklist) {
      const check = report.manualChecks?.[id];
      if (!check || !['not-tested', 'pass', 'fail', 'not-applicable'].includes(check.status) || !Number.isFinite(Date.parse(check.checkedAt))) continue;
      if (id.startsWith('scope-') && check.status === 'not-applicable') continue;
      let applicabilityDecision;
      if (check.applicabilityDecision) {
        applicabilityDecision = accessLensApplicabilityDecision(check.applicabilityDecision,id);
        const source = accessLensWorkflow.applicabilitySources?.[applicabilityDecision.suggestionId];
        if (check.status !== 'not-applicable' || !source?.criteria?.includes(id)) throw this.failure('INVALID_REPORT');
      }
      checklist[id] = { status: check.status, checkedAt: new Date(check.checkedAt).toISOString(),
        ...(check.elementReviews && /^[1-4]\.\d+\.\d+$/.test(id) ? { elementReviews: accessLensElementReviews(check.elementReviews) } : {}),
        ...(check.attribution !== undefined ? { attribution: accessLensAttribution(check.attribution) } : {}),
        ...(applicabilityDecision ? { applicabilityDecision } : {}) };
    }
    const run = report.keyboardTest;
    const keyboardTest = run && typeof run.id === 'string' && run.id.length <= 100 &&
      ['completed', 'interrupted'].includes(run.status) && Array.isArray(run.entries) && run.entries.length <= 201 &&
      (!run.assessment || run.assessment.status === 'not-reviewed' || ['pass', 'fail'].includes(run.assessment.status) && run.assessment.runId === run.id && Number.isFinite(Date.parse(run.assessment.checkedAt))) && Number.isFinite(Date.parse(run.startedAt)) &&
      run.entries.every(entry => Array.isArray(entry.target) && entry.target.length <= 30 &&
        entry.target.every(part => typeof part === 'string' && part.length <= 4000 && /^(?:[a-z*]+:nth-child\(\d+\))(?: > [a-z*]+:nth-child\(\d+\))*$/.test(part)) &&
        Array.isArray(entry.flags) && entry.flags.every(flag => ['document-boundary', 'frame-requires-separate-review', 'not-visibly-rendered', 'outside-viewport', 'center-may-be-covered', 'repeated-focus', 'no-obvious-focus-indicator', 'sampled-focus-covered', 'sampled-focus-partially-covered', 'focus-visibility-uncertain'].includes(flag)))
      ? { id: run.id, status: run.status, startedAt: run.startedAt,
          ...(run.freshTraversalAfter !== undefined ? { freshTraversalAfter: accessLensFreshTraversalAfter(run) } : {}), finishedAt: Number.isFinite(Date.parse(run.finishedAt)) ? run.finishedAt : undefined,
          scannedAt: Number.isFinite(Date.parse(run.scannedAt)) ? run.scannedAt : undefined,
          pageStateKey: /^[a-f0-9]{64}$/.test(run.pageStateKey || '') ? run.pageStateKey : undefined,
          mode: 'tab-traversal', stepsPerDirection: Number.isSafeInteger(run.stepsPerDirection) ? Math.min(100, Math.max(1, run.stepsPerDirection)) : 20,
          reason: ['step-limit-reached','stopped-by-user','frame-boundary','focus-left-document','driver-unavailable','driver-disconnected','debugger-canceled','page-navigated','browser-or-worker-restarted','time-limit','disabled-in-settings'].includes(run.reason) ? run.reason : 'driver-unavailable',
          reviewRequired: true, limitations: ['Earlier recorded traversal only. Revalidate against the current page; complete keyboard interaction still requires human review.'],
          repeatedFocus: (Array.isArray(run.repeatedFocus) ? run.repeatedFocus : []).filter(step => Number.isSafeInteger(step) && step >= 0 && step <= 200),
          ...(run.assessment ? { assessment: { status: run.assessment.status, checkedAt: run.assessment.checkedAt, runId: run.id,
            ...(run.assessment.attribution !== undefined ? { attribution: accessLensAttribution(run.assessment.attribution) } : {}) } } : {}),
          entries: run.entries.map(entry => ({
            target: entry.target, flags: entry.flags,
            ...(entry.visibility?.method === 'grid-hit-testing' && ['sampledPoints','visiblePoints','coveredPoints','unknownPoints','outsideViewportPoints'].every(key => Number.isInteger(entry.visibility[key]) && entry.visibility[key] >= 0 && entry.visibility[key] <= 49) ? {visibility:{method:'grid-hit-testing',...Object.fromEntries(['sampledPoints','visiblePoints','coveredPoints','unknownPoints','outsideViewportPoints'].map(key=>[key,entry.visibility[key]]))}} : {}),
            direction: ['forward', 'reverse', 'initial'].includes(entry.direction) ? entry.direction : 'initial',
            key: ['Tab', 'Shift+Tab', 'Start'].includes(entry.key) ? entry.key : 'Start',
            step: Number.isSafeInteger(entry.step) ? entry.step : 0,
            elapsedMs: Number.isFinite(entry.elapsedMs) ? entry.elapsedMs : 0,
            boundary: entry.boundary === true, documentFocused: entry.documentFocused === true,
            rectangle: entry.rectangle ? Object.fromEntries(['x','y','width','height'].map(key => [key, Number.isFinite(entry.rectangle[key]) ? entry.rectangle[key] : 0])) : null,
            indicator: entry.indicator ? { outlineStyle: ['none','solid','dotted','dashed','double','groove','ridge','inset','outset','auto'].includes(entry.indicator.outlineStyle) ? entry.indicator.outlineStyle : 'none', outlineWidth: Number.isFinite(entry.indicator.outlineWidth) ? entry.indicator.outlineWidth : 0, boxShadowPresent: entry.indicator.boxShadowPresent === true } : null
          })) } : undefined;
    return { checklist, keyboardTest, ...(report.findingVerifications ? { findingVerifications: accessLensFindingVerifications(report.findingVerifications) } : {}),
      ...(Number.isFinite(Date.parse(report.scannedAt)) ? { sourceScannedAt: report.scannedAt } : {}),
      ...(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(report.scanId || '') ? { sourceScanId: report.scanId } : {}) };
  },
  async sitemap(site, update, clear = false) {
    const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
    if (!hash(site)) throw new Error('Invalid site key.');
    const db = await this.database();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('preferences', 'readwrite');
        const store = tx.objectStore('preferences'), key = 'sitemap:' + site;
        const request = store.get(key);
        let result;
        request.onsuccess = () => {
          result = clear ? { nodes: {} } : request.result || { nodes: {} };
          for (const node of (update?.nodes || []).slice(0, 1000)) {
            if (!hash(node.id) || (node.parent !== null && !hash(node.parent))) continue;
            if (!result.nodes[node.id] && Object.keys(result.nodes).length >= 2000) continue;
            const existing = result.nodes[node.id] || { states: {} };
            result.nodes[node.id] = { ...existing, id: node.id, parent: node.parent, linked: existing.linked || node.linked === true,
              dateAdded: existing.dateAdded || new Date().toISOString() };
            // Retain readable paths for exports across visits, without query or
            // fragment values, credentials, titles, or link text.
            if (typeof node.path === 'string' && node.path.startsWith('/') && !node.path.startsWith('//')) {
              try { result.nodes[node.id].path = new URL(node.path, 'https://sitemap.invalid').pathname; } catch {}
            }
          }
          if (hash(update?.page) && hash(update?.state) && result.nodes[update.page]) {
            const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
            const node = result.nodes[update.page];
            const previousScan = Date.parse(node.states[update.state]?.scannedAt);
            if (Number.isFinite(Date.parse(update.scannedAt)) && Date.parse(update.scannedAt) < previousScan) {
              store.put(result, key); return;
            }
            node.attempts ||= {};
            if (update.status === 'scanning') for (const [key, attempt] of Object.entries(node.attempts)) {
              if (['excluded', 'paused'].includes(attempt.status)) delete node.attempts[key];
            }
            const statuses = ['scanning', 'failed', 'queued', 'saved', 'interrupted', 'excluded', 'scanned', 'paused'];
            const status = statuses.includes(update.status) ? update.status : 'scanned';
            node.attempts[update.state] = { status, at: new Date().toISOString() };
            if (typeof update.violations === 'number') node.states[update.state] = {
              violations: count(update.violations), review: count(update.review), manualFailures: count(update.manualFailures),
              scannedAt: Number.isFinite(Date.parse(update.scannedAt)) ? new Date(update.scannedAt).toISOString() : new Date().toISOString(),
              limited: Boolean(update.limited),
              manualStale: count(update.manualStale),
              wcagPending: Number.isSafeInteger(update.wcagPending) ? count(update.wcagPending) : 60,
              rules: Object.fromEntries(Object.entries(update.rules || {}).filter(([id]) => /^[a-z][a-z0-9-]{0,100}$/.test(id)).map(([id, value]) => [id, count(value)])),
              patterns: (update.patterns || []).filter(pattern => hash(pattern.key) && /^[a-z][a-z0-9-]{0,100}$/.test(pattern.rule)).slice(0, 1000)
            };
          }
          const page = result.nodes[update?.page];
          if (page && typeof update?.violations === 'number') {
            const states = Object.values(page.states || {});
            if (states.length && states.every(state => !state.violations && !state.manualFailures && !state.review && !state.manualStale && !(state.wcagPending ?? 60) && !state.limited)) {
              page.complianceAt = states.map(state => state.scannedAt).sort().at(-1);
            }
          }
          store.put(result, key);
        };
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Sitemap update failed.'));
      });
    } finally { db.close(); }
  },
  async clearHistory() {
    const db = await this.database();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('preferences', 'readwrite');
        const cursor = transaction.objectStore('preferences').openCursor();
        cursor.onsuccess = () => {
          const entry = cursor.result;
          if (!entry) return;
          if (String(entry.key).startsWith('history:')) entry.delete();
          entry.continue();
        };
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });
    } finally { db.close(); }
  },
  folderReadmeText() {
    return `# Access Lens evidence folder

This folder contains accessibility scan evidence and reviewer decisions. Files describe recorded page states, not a certification that an entire site conforms to WCAG. Optional fields depend on the extension version and which tools ran. Read each file's **schemaVersion** and **tool.version** before importing it.

## Files in this folder

HASH and ID in the filename patterns below stand for the identifiers in actual filenames.

| File | Purpose |
| --- | --- |
| access-lens-HASH.json | Latest saved report for a page/state identity. Later saves can replace this working report after preserving earlier evidence. The hash is an identifier, not an authentication signature. |
| sitemap.json | Recorded page/state coverage, links and attempt summaries. Includes recorded pages only; it is not proof of a complete crawl. |
| access-lens-history/access-lens-ID.jsonl | One page's history: each line is a preserved snapshot wrapper (report and event summaries) from one save. Lines are only appended. |
| access-lens-history/snapshot-ID.json, scan-ID.json | Older single-snapshot files written by earlier versions. Still read; no longer created. |
| access-lens-history/bundle-ID.json | Compact preserved evidence: shared technical payloads, review states, snapshots and events. |
| readme.md | This field guide is replaced whenever its SHA-256 hash differs from the guide bundled with the extension. |

Times such as **scannedAt**, **recordedAt**, **finishedAt**, **checkedAt** and **observedAt** are ISO 8601 timestamps, normally UTC (ending in Z). Times shown in the extension may be localized. Missing optional fields mean not recorded, not a zero result or a pass.

## Page-report fields (scan schema 2.1; legacy 2.0 is also readable)

| Field | Meaning |
| --- | --- |
| schemaVersion | Format version of this report, distinct from the extension version. |
| tool | Scanner identity/version and engine metadata. These describe the evaluation tool, not the scanned application's build. |
| scanId | Unique identifier for this scan. Decisions, observations and verification records refer to it. |
| scannedAt | Time of the page-rule scan. Later measurements and decisions have their own timestamps. |
| pagePath | Recorded origin and pathname. Credentials, query values and fragment values are removed. Hashed filenames do not hide the pathname inside the report. |
| pageIdentity | Identity settings: pageKey, queryKeysUsed, hashRouteUsed and routeValuesExported. Route values are not exported. |
| pageState | State key, slot, and observed counts of dialogs, selectedTabs and expandedControls. A slot distinguishes explicitly recorded states; it does not enumerate all possible states. |
| attribution | Optional self-declared scan auditor. Null/missing means unknown. See attribution below. |
| scope | Stated document/standard scope and limitations. Embedded frames and closed shadow roots require separate review. |
| privacy | Declared content handling, including mode, alternativeTextIncluded, structuralLocatorsOnly, pagePathIncluded and queryAndFragmentIncluded. |
| summary | Rule and element counts for the result buckets. Rule checks, element occurrences, unique elements and criterion counts are different measures. |
| results | The page-rule results, grouped as violations, incomplete, passes and inapplicable. |
| inventory | Informational features, alerts, structure, aria and order groups. Presence counts are not accessibility passes. |
| completeness | Measured scope, exclusions, limits, asset readiness, DOM changes and durationMs. completed-for-scope refers only to the recorded scope. |
| scanPasses | First/second-pass provenance: engines, considered/attempted/resolved checks, continuations and limitations. |
| contrastAnalysis | Contrast candidate/resolution counts, viewport sweep coverage and interruption information. |
| supplementalChecks | Bounded layout, interaction, content-inventory and reviewer-helper evidence. |
| textSpacingTest | Text-spacing run, settings, observations, overrideProblems, limits and restoration-related outcome. |
| keyboardTest | Recorded keyboard traversal, focus/visibility observations and an optional human assessment. |
| manualChecks | Reviewer decisions keyed by criterion or scope-check ID. |
| wcagCoverage | Derived criterion/scope coverage and pending-review summary. It does not replace the underlying findings or reviewer records. |
| comparison | New, remaining and noLongerDetected findings compared with the earlier baseline. No longer detected is not the same as verified fixed. |
| findingVerifications | Explicit reviewer confirmations/withdrawals about particular earlier findings. Recurring failures remain visible. |

## Result buckets and rule/element records

- **violations**: the automated engine detected a failing rule condition.
- **incomplete**: a measurement was unresolved or needs human review; it is not a confirmed failure.
- **passes**: that automated rule condition passed for the tested elements/state. This is not a whole-criterion or whole-page pass.
- **inapplicable**: the rule had no matching targets. This alone does not establish criterion-wide N/A.

Each rule includes **id**, **help**, **description**, **impact**, **tags** and **nodes**. Tags map rule evidence to WCAG criteria; one rule can map to multiple criteria. **impact** is the engine's severity classification.

A node's **target** is a structural locator array. A single item is a DOM selector path; additional items cross supported open shadow roots. Locators describe a particular DOM state and can become stale. **locatorAvailable: false** means no usable structural target was preserved. Rescan a changed page to refresh locations.

Node flags such as **elementType**, **role**, **focusable**, **disabled**, **labelPresent**, **labelReferencePresent**, **descriptionReferencePresent** and **altPresent** record structure/presence. **states** records constrained ARIA states. **relationships** records parent/label/ARIA-reference targets and reference resolution. **measurements** contains numeric/style observations, not page text.

Rule checks inside **any**, **all** and **none** contain check IDs, impact and supported measurement/provenance fields. **secondPass** explains whether additional measurement was attempted and whether it resolved the original gap. Contrast data can include **fgColor**, **bgColor**, **contrastRatio**, **expectedContrastRatio**, unsupported-effect reasons, occlusion, text-run summaries and optional numeric/color diagnostics. Colors use the recorded measurement representation; ratios are contrast ratios. No persisted screenshot is required to interpret these numeric results.

## Status values: read them in context

| Value | Meaning |
| --- | --- |
| completed / completed-for-scope | The run finished within its measured scope, including its stated limits. Not an automatic WCAG pass. |
| limited | Useful evidence was collected, but a limit, verification gap or contextual review remains. |
| interrupted | The run stopped before finishing. Retained observations may be partial. |
| unavailable | A required driver/capability was missing, or a focus-dependent check was deferred to a full scan. Read reason. |
| needs-review / incomplete | More interpretation or measurement is required; no failure is assumed. |
| no-indicators-detected | That bounded inventory found no indicators. It does not establish complete absence. |
| not-tested | No reviewer decision/evaluation is recorded for that part. Automated evidence may still exist. |
| pass / fail | A recorded reviewer decision, or the documented outcome of a particular measurement. The containing field determines the scope. |
| not-applicable | A recorded manual decision or supported automatic applicability result for the scanned DOM state. See its provenance. |
| needs-revalidation | An earlier decision/evidence is stale, belongs to an older scan, or predates relevant new measurements. |
| scope-limited | A decision is recorded, but the necessary page/scope review remains incomplete. |

**reason** explains a status, for example a budget limit, style override that could not be verified, lost focus, viewport restoration problem, or requires-focused-scan. **truncated: true** means some candidates/elements were not retained or inspected. **observationLimit** and **elementLimit** are the selected budgets; zero removes that particular budget. **inspectedElements** / **sampledElements** report the measured population. An observation count is not necessarily a distinct-element count.

The 16 additional automatic check groups are batches, separate from the configured page-rule scan. Dialog, feedback and reviewer-helper observations can be collected later. A group count is not the total number of individual rules or element checks.

## Supplemental evidence

**supplementalChecks.automaticRun** contains startedAt, finishedAt, overall status, and **tests** entries with id, status and reason. **guidedChecks** lists interactions/reviews that remain outside that automatic batch.

**supplementalChecks.checks** contains records with id, name, criteria, recordedAt/finishedAt, optional runId/scanId, status, reason, bounds, **reviewRequired** and **completeEnumeration**. **observations** is an array of target + measurements records. **reviewRequired: true** and **completeEnumeration: false** explicitly retain the need for review.

Measurement fields vary by test. Common groups are:

- Layout: viewportWidth, left/right, horizontal/vertical clipping, excessX/excessY, beforeExcessX/Y, afterExcessX/Y, hiddenAfterLayout and twoDimensionalCandidate. Geometry is in CSS pixels unless a field explicitly says otherwise. A table/map exception candidate is not an accepted exception.
- Text settings: expectedPx, actualPx, property, settings and overrideProblems. font-relative spacing settings are documented in the run; numeric applied/expected values are measurements, not text content.
- CSS reading order: cssOrder and tabIndex identify reordered candidates. They do not decide whether the resulting sequence is meaningful.
- Media/animation: presence, controls, muted/paused/autoplay, track readiness/errors, cue counts, durationSeconds, durationMs, iterations/infinite and reduced-motion flags. Presence does not prove alternative/caption accuracy or flash safety.
- Links/forms/structure: native/declared roles, field state, error/description-reference presence and resolution, live-region flags, visibility, stateChanged and phase. These do not contain field values or message text.
- Orientation/stylesheets: inspectedRules, orientationRules, hidingRules, rotatingRules and unreadableSheets.
- Page-set/process: pagesCompared, navigation/identification/help/heading differences, journeyStep, phase and replayApproved. Replaying a selected checkpoint does not establish process completeness.

Special runs can include **stateMeasurements**, **dialogMeasurements**, **target**, **popupTarget**, **triggerTarget**, **selectionSource**, **initialPopupVisible**, **windowMs**, **zoomFactor**, **originalZoomFactor** and **zoomRestored**. Their **phase** and **step** identify the observation within the interaction. Focus, visibility and Escape observations require contextual review; a completed sequence is not a criterion approval.

**automaticApplicability** records source, scope, status, reasonCode, recordedAt and criteria. Current DOM-based results can mark media criteria N/A when no media is observed, or 1.3.5 N/A when no input fields are observed, subject to scope/limits and conflicting evidence. They apply only to the scanned state and do not fabricate a human decision. **applicabilityInvalidatedAt** marks subsequent page changes; **applicabilityReopened** lists reopened criteria. Rescan if a click or later load adds relevant content.

**applicabilitySuggestions** are unconfirmed suggestions with an ID, reasonCode, scope and requiresAuditorConfirmation flag. Older **applicabilityScope** records preserve an auditor's scope confirmation. Suggestions and automatic observations have different provenance.

**samplingPlans** preserve explicit representative-sample approvals: id, familyId, groupId, scanId/pageKey/stateKey, approvedAt, source, scope, attribution and members with structural target, variant and selected. A sample is not proof that every variant/state works.

## Reviewer-assistance records

Checks named **review-helper-ID** store evidence for the nine remaining review helpers. They keep **reviewRequired: true** and **completeEnumeration: false**; collecting a helper does not approve its criterion/scope.

- **phase: review-summary**: structural candidate count, embeddedFrames, openShadowRoots, savedPageCount, visitedStateCount, pendingStateCount, processStepCount, checkpointCount and supportObservationCount as relevant. These describe loaded/observed records, not all possible pages/states.
- **phase: structure-candidate**: target, visible, headingLevel/headingLevelJump, label/name/reference presence, declared-shortcut/access-key presence, and supported media/control flags. Read headings, labels and instructions on the live page; their text is not stored.
- Global listener counts: keyboardListenerCount, motionListenerCount and orientationListenerCount, with listenerInventoryAvailable. Counts can include tooling and do not prove a particular shortcut or device behavior. Handler-property flags distinguish property presence from a full integration test.
- **phase: shortcut-observation**: observedCharacterEvents, preventedCharacterEvents, focusChangeEvents and domChangeEvents. Editable-field typing is ignored, characters are not stored, and the observer sends no input. Effects require the reviewer's interpretation.
- **phase: support-result**: browserFamily, assistiveTechnology, reviewOutcome and observedAt. These are selected controlled values for a manually tested combination, not proof that the extension operated that assistive technology. Newer observations update the same combination; equally dated conflicting outcomes can remain visible for re-testing.

The five scope IDs are **scope-pages**, **scope-processes**, **scope-support**, **scope-interference** and **scope-set**. The individual helper criteria are **1.3.3**, **2.1.4**, **2.4.6** and **2.5.4**. A final reviewer decision is stored separately in manualChecks.

## Manual decisions, attribution and verification

**manualChecks** maps criterion IDs (for example 1.4.10) and scope IDs to **status**, **checkedAt** and **attribution**. Older compatibility checklist keys can also occur. A manual pass does not clear an automated failure.

**elementReviews** optionally records reviewId, scanId, target, status, checkedAt, attribution and a constrained notApplicableReason. An element decision does not approve the whole criterion. **applicabilityDecision** preserves suggestionId, reasonCode and the supporting scanId for an explicitly confirmed suggestion.

**attribution** is either unknown/null or contains auditorId, firstName, lastName, identityType: self-declared and authenticated: false. These disclosed reviewer names are an exception to technical content-free evidence; they are not authenticated identities or application-user accounts.

**findingVerifications** ties an explicit confirmation/withdrawal to a specific finding and its source scan, with a decision time/actor. **verified-fixed** is a reviewer confirmation, not an automatic consequence of noLongerDetected. Original evidence and recurring failures remain meaningful.

## Keyboard traversal

**keyboardTest** identifies the run, startedAt/finishedAt, scannedAt/pageStateKey, mode, stepsPerDirection, status, reason, limitations and reviewRequired. **entries** records step, elapsedMs, direction, structural target, boundary, documentFocused, flags, rectangle, indicator and optional visibility sampling counts. Visibility may contain method, sampledPoints, visiblePoints, coveredPoints, unknownPoints and outsideViewportPoints. These are hit-test observations, not a pixel-perfect occlusion measurement.

Recorded traversal key names are constrained to **Start**, **Tab** and **Shift+Tab**. Separate shortcut observation stores counts only. **assessment** is the human keyboard-review decision with checkedAt, runId and attribution. **freshTraversalAfter** indicates a required fresh traversal after conflicting/ambiguous earlier evidence.

## Derived WCAG coverage

**wcagCoverage** includes standard, level, total, counts, criteria, scopeChecks, keyboardEvidence, scope, reviewComplete and conformanceEstablished. Each criterion contains id/level/name/reference/instruction, method, rule IDs by result bucket, supplemental evidence summaries, elementCoverage, manual decision and derived status. Some also include automaticApplicability or applicabilitySuggestion.

**elementCoverage** distinguishes ruleElementChecks, uniqueLocatedTargets, uniqueCandidateTargets, uniqueObservedTargets, unlocated checks, unavailable node lists, additionalCandidateChecks and candidateEnumerationLimited. **completeAutomatedCoverage: false** and **relevantElementEnumeration: not-established** prevent these counts being mistaken for complete criterion evaluation.

**reviewComplete** describes the recorded decisions and scope requirements. **conformanceEstablished** remains false: an automated result summary is not a WCAG conformance claim. Preserve the underlying evidence when interpreting coverage.

## Sitemap and site-summary fields

**sitemap.json** uses schemaVersion 1.0, generatedAt, coverage, nodes and limitations. Nodes can contain id, parent, path, linked, dateAdded, states and attempts. IDs and state keys are hashes; path is the recorded pathname. States summarize recorded scans, pending review, manual/automated findings, rules/patterns and freshness. Attempts can record interrupted/failed/excluded visits without a completed scan.

**complianceAt** is a historical recorded-review milestone computed from recorded states. It can retain an earlier time after later issues appear and does not establish current WCAG conformance. Unvisited/unrecorded states remain outside the map's evidence.

A separately exported site-review report has reportType **site-review**, sitePath, generatedAt, source/coverage summaries and grouped page/state findings. Source-limit and partial flags describe missing, unreadable, oversized, queued or excluded data.

## Preserved snapshots and compact bundles

Folder history stores these wrappers in one **access-lens-history/access-lens-ID.jsonl** file per page, one wrapper per line, appended on each save. A **preserved-snapshot** wrapper contains schemaVersion 1.0, reportType, id, filename, recordedAt, report, events and optional sourceSnapshotIds. **report** is the complete supported scan record described above. **sourceSnapshotIds** links transformed/migrated staging copies to their source identities; original folder files are not silently rewritten.

A **compact-preserved-evidence** bundle uses schemaVersion 2.0 or 3.0 and contains **bundleId**, **payloads**, **snapshots**, **events**, and (for 3.0) **values**:

- payloads entries pair payloadId with shared technical report data. Identical technical data can be stored once.
- snapshots entries contain id, filename, recordedAt, payloadId, reviewState and optional sourceSnapshotIds.
- reviewState holds manualChecks, wcagCoverage, findingVerifications and keyboardAssessment where recorded, separate from shared technical payloads.
- values is a typed shared-value dictionary used by the packed 3.0 format. Use Access Lens's supported expansion/validation tooling rather than treating packed values as an ordinary page report.
- events describe preserved scan/review/assessment/verification evidence using eventId, eventType, occurredAt, snapshot/scan references and the relevant constrained payload. Their event type determines which optional fields appear.

Snapshot, payload and bundle IDs are content identifiers used for consistency/read-back verification. They are not digital signatures authenticating a person. Keep latest reports, the sitemap and preserved history together when transferring an evidence folder.

## Privacy and interpretation

New technical evidence is content-free: structure, constrained flags, counts, supported measurements and reviewer choices are retained instead of page text, field values, pressed shortcut characters, sensor readings, credentials or raw screenshots. The scanner can analyze content transiently to perform its checks. Page addresses and optional self-declared auditor names remain as described above. Older files may declare a different privacy mode; their schema/privacy metadata must be read rather than assumed to match newer files.

For every finding, use its scan/state identity, time, source, limits and review provenance together. Missing fields, zero candidates, an inapplicable rule, a limited run or an old decision must not be silently converted into a full-page pass.
`;
  },
  async ensureFolderReadme(directory) {
    const write=async()=>{
      try{
        let handle,filename='readme.md',created=false;
        for(const name of ['readme.md','README.md']){
          try{handle=await directory.getFileHandle(name);filename=name;break;}catch(error){if(error.name!=='NotFoundError')throw error;}
        }
        if(!handle&&typeof directory.entries==='function')for await(const [name,entry] of directory.entries())if(name.toLowerCase()==='readme.md'){if(entry.kind!=='file')throw new Error();handle=entry;filename=name;break;}
        if(!handle){handle=await directory.getFileHandle(filename,{create:true});created=true;}
        const existing=await(await handle.getFile()).text(),current=this.folderReadmeText();
        const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),byte=>byte.toString(16).padStart(2,'0')).join('');
        if(await hash(existing)===await hash(current))return {existing:true};
        let stream;
        try{
          stream=await handle.createWritable();await stream.write(current);await stream.close();
          return created?{created:true}:{updated:true};
        }catch(error){
          await stream?.abort().catch(()=>{});
          // Remove only our failed, empty first-write placeholder so retry can
          // create the guide. A pre-existing empty README returned above.
          try{if(created&&!(await handle.getFile()).size)await directory.removeEntry(filename);}catch{}
          throw error;
        }
      }catch{throw this.failure('README_WRITE');}
    };
    const operation=(this.folderReadmeSave||Promise.resolve()).catch(()=>{}).then(()=>globalThis.navigator?.locks?.request?navigator.locks.request('access-lens-folder-readme',write):write());
    this.folderReadmeSave=operation;
    try{return await operation;}finally{if(this.folderReadmeSave===operation)delete this.folderReadmeSave;}
  },
  async saveSitemap(site) {
    // All sites share one filename. Serialize writes and read the latest map
    // inside the lock so overlapping scan completions cannot write stale data.
    const operation = (this.sitemapSave || Promise.resolve()).catch(() => {}).then(() => this.writeSitemap(site));
    this.sitemapSave = operation;
    try { return await operation; }
    finally { if (this.sitemapSave === operation) delete this.sitemapSave; }
  },
  async writeSitemap(site) {
    const settings = await this.read();
    if (!settings.directory) return { download: true };
    if (await settings.directory.queryPermission({ mode: 'readwrite' }) !== 'granted') throw this.failure('FOLDER_PERMISSION');
    const report = accessLensFeatures.sitemapExport(await this.sitemap(site), settings.staleDays);
    await this.ensureFolderReadme(settings.directory);
    const file = await settings.directory.getFileHandle('sitemap.json', { create: true });
    const stream = await file.createWritable();
    try {
      await stream.write(JSON.stringify(report, null, 2));
      await stream.close();
    } catch (error) {
      await stream.abort().catch(() => {});
      throw error;
    }
    return { saved: true };
  },
  async save(report, automatic = false, filename, resolutionGuard) {
    const settings = await this.read();
    if (automatic && !settings.autoSave) return { skipped: true };
    if (!settings.directory) {
      if (automatic) throw this.failure('NO_FOLDER');
      return { download: true };
    }
    if (await settings.directory.queryPermission({ mode: 'readwrite' }) !== 'granted') {
      throw this.failure('FOLDER_PERMISSION');
    }
    if (!['2.0', '2.1'].includes(report?.schemaVersion) || !['content-free', 'alternative-text-included'].includes(report?.privacy?.mode)) {
      throw this.failure('INVALID_REPORT');
    }
    // Only a hashed page identifier is accepted, never a caller-provided path.
    if (!/^access-lens-[a-f0-9]{64}\.json$/.test(filename || '')) {
      throw this.failure('INVALID_FILENAME');
    }
    let file;
    try { file = await settings.directory.getFileHandle(filename); }
    catch (error) {
      if (error.name !== 'NotFoundError') throw error;
      file = await settings.directory.getFileHandle(filename, { create: true });
    }
    if (!this.retainSnapshot) throw this.failure('HISTORY_UNAVAILABLE');
    await this.retainSnapshot(report, filename);
    await this.mergeSavedReview(report, file, previous => this.retainSnapshot(previous, filename), settings.staleDays, resolutionGuard);
    if (globalThis.accessLensWorkflow?.coverage) report.wcagCoverage = accessLensWorkflow.coverage(report, settings.staleDays);
    await this.retainSnapshot(report, filename);
    await this.ensureFolderReadme(settings.directory);
    const stream = await file.createWritable();
    try {
      await stream.write(JSON.stringify(report, null, 2));
      await stream.close();
    } catch (error) {
      await stream.abort().catch(() => {});
      throw error;
    }
    return { saved: true };
  }
};
