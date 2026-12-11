const { test, expect } = require('@playwright/test');
const path = require('node:path');

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  for (const file of ['export.js','workflow.js','features.js','save-settings.js','recovery.js','compact-evidence.js']) await page.addScriptTag({ path: path.resolve(file) });
  await page.evaluate(() => {
    window.filename = `access-lens-${'a'.repeat(64)}.json`;
    window.report = { schemaVersion: '2.1', scanId: crypto.randomUUID(), scannedAt: new Date().toISOString(),
      pagePath: location.origin + '/synthetic', privacy: { mode: 'content-free' },
      summary: { violations: { rules: 1, elements: 1 } },
      results: { violations: [{ id: 'image-alt', nodes: [{ target: ['img:nth-child(1)'] }] }], incomplete: [], passes: [], inapplicable: [] } };
  });
});

test('unsupported nested fields and unexpected containers reject the whole report without exposing their content', async ({ page }) => {
  const result = await page.evaluate(() => {
    const variants = [
      value => { value.summary.unexpectedDiagnostic = 'PRIVATE_SENTINEL'; },
      value => { value.summary.violations.rules = { note: 'PRIVATE_SENTINEL' }; },
      value => { value.summary.violations.rules = 'PRIVATE_SENTINEL'; },
      value => { value.results.violations[0].nodes[0].reviewNote = 'PRIVATE_SENTINEL'; },
      value => { value.results.violations[0].nodes[0].any = [{ id: 'color-contrast', measurements: { width: 20, note: 'PRIVATE_SENTINEL' } }]; },
      value => { value.manualChecks = { '1.1.1': { status: 'fail', checkedAt: report.scannedAt, reviewerNotes: 'PRIVATE_SENTINEL' } }; },
      value => { value.manualChecks = { PRIVATE_SENTINEL: { status: 'pass' } }; },
      value => { value.manualChecks = { '1.99.99': { status: 'pass' } }; },
      value => { value.wcagCoverage = { counts: { PRIVATE_SENTINEL: 1 } }; },
      value => { value.keyboardTest = { entries: [{ target: ['button:nth-child(1)'], indicator: { outlineStyle: 'solid', diagnostic: 'PRIVATE_SENTINEL' } }] }; },
      value => { value.results.violations[0].nodes[0].any = [{ contrastDebug: { histogram: [{ color: '#000000', note: 'PRIVATE_SENTINEL' }] } }]; },
      value => { value.scope = { limitations: [{ note: 'PRIVATE_SENTINEL' }] }; },
      value => { value.summary = []; },
      value => { value.summary = { unknown: undefined }; }
    ];
    return variants.map(change => {
      const value = structuredClone(report); change(value);
      const original = JSON.stringify(value);
      try { accessLensSettings.normalizeEvidence(value); return { rejected: false }; }
      catch (error) { return { rejected: true, unchanged: original === JSON.stringify(value), error: accessLensSettings.saveError(error) }; }
    });
  });
  expect(result).toHaveLength(14);
  for (const item of result) expect(item).toMatchObject({ rejected: true, unchanged: true, error: { code: 'UNSAFE_EVIDENCE' } });
  expect(JSON.stringify(result)).not.toContain('PRIVATE_SENTINEL');
});

test('rejected save neither replaces preserved evidence nor authorizes a download, including cached coverage', async ({ page }) => {
  const result = await page.evaluate(async () => {
    await accessLensSettings.retainSnapshot(report, filename);
    const before = JSON.stringify(await accessLensSettings.read('evidence-snapshots'));
    const incoming = structuredClone(report); incoming.wcagCoverage = { unsupportedNote: 'PRIVATE_SENTINEL' };
    const original = JSON.stringify(incoming);
    const response = await accessLensSettings.saveRecoverable(incoming, false, filename);
    return { response, unchanged: before === JSON.stringify(await accessLensSettings.read('evidence-snapshots')),
      inputUnchanged: original === JSON.stringify(incoming), pending: await accessLensSettings.read('pending-saves') };
  });
  expect(result).toMatchObject({ response: { code: 'UNSAFE_EVIDENCE', queued: false }, unchanged: true, inputUnchanged: true, pending: {} });
  expect(result.response.download).toBeUndefined();
});

test('unsupported staged and pending reports stop export and archival without rewriting their originals', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const bad = structuredClone(report); bad.summary.unexpectedDiagnostic = 'PRIVATE_SENTINEL';
    const snapshots = { entries: { legacy: { id: 'legacy', filename, report: bad, bytes: 1 } } };
    const pending = { entries: { [filename]: { token: 'original', report: bad, bytes: 1 } } };
    await accessLensSettings.write(snapshots, 'evidence-snapshots');
    await accessLensSettings.write(pending, 'pending-saves');
    const errors = [];
    for (const operation of [() => accessLensSettings.preservedEvidence(), () => accessLensSettings.compactEvidence(), () => accessLensSettings.pending()]) {
      try { await operation(); errors.push(null); } catch (error) { errors.push(accessLensSettings.saveError(error)); }
    }
    return { errors, snapshotsUnchanged: JSON.stringify(await accessLensSettings.read('evidence-snapshots')) === JSON.stringify(snapshots),
      pendingUnchanged: JSON.stringify(await accessLensSettings.read('pending-saves')) === JSON.stringify(pending) };
  });
  expect(result.snapshotsUnchanged).toBe(true); expect(result.pendingUnchanged).toBe(true);
  expect(result.errors.map(error => error.code)).toEqual(['UNSAFE_EVIDENCE','UNSAFE_EVIDENCE','UNSAFE_EVIDENCE']);
  expect(JSON.stringify(result.errors)).not.toContain('PRIVATE_SENTINEL');
});

test('unsupported saved-file content is excluded from reads and prevents replacement on save', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const bad = structuredClone(report); bad.summary.unexpectedDiagnostic = 'PRIVATE_SENTINEL';
    const original = JSON.stringify(bad); let fileText = original, writes = 0;
    const handle = { kind: 'file', getFile: async () => new File([fileText], filename),
      createWritable: async () => { writes++; return { write: async value => { fileText = value; }, close: async () => {} }; } };
    const settings = { autoSave: true, directory: { queryPermission: async () => 'granted',
      getFileHandle: async () => handle, entries: async function* () { yield [filename, handle]; } } };
    const read = accessLensSettings.read.bind(accessLensSettings);
    accessLensSettings.read = key => key ? read(key) : Promise.resolve(settings);
    accessLensSettings.sitemap = async () => ({ nodes: {} });
    let readError;
    try { await accessLensSettings.savedReview(filename, settings); } catch (error) { readError = accessLensSettings.saveError(error); }
    const site = await accessLensSettings.loadSiteReport(location.origin);
    const save = await accessLensSettings.saveRecoverable(report, false, filename);
    return { readError, site, save, unchanged: original === fileText, writes };
  });
  expect(result.readError.code).toBe('UNSAFE_EVIDENCE');
  expect(result.site.sources).toMatchObject({ invalid: 1, includedFiles: 0, partial: true });
  expect(result.save).toMatchObject({ queued: true, code: 'INVALID_SAVED_REPORT' });
  expect(result.unchanged).toBe(true); expect(result.writes).toBe(0);
  expect(JSON.stringify(result)).not.toContain('PRIVATE_SENTINEL');
});

test('a correctly hashed compact payload with an unsupported nested field is rejected without changing staging', async ({ page }) => {
  const result = await page.evaluate(async () => {
    await accessLensSettings.retainSnapshot(report, filename);
    const before = JSON.stringify(await accessLensSettings.read('evidence-snapshots'));
    // Build a fully consistent legacy fixture under the old field policy.
    // All payload/snapshot/event/bundle hashes must be valid so a hash failure
    // cannot accidentally make this a passing field-validation regression.
    const legacy = structuredClone(report); legacy.summary.unexpectedDiagnostic = 'PRIVATE_SENTINEL';
    const validate = accessLensSettings.validateEvidenceFields;
    let bundle;
    try {
      accessLensSettings.validateEvidenceFields = () => {};
      const identity = await accessLensSettings.snapshotIdentity(legacy, filename);
      bundle = await accessLensSettings.compactEvidence([{ id: identity.id, filename, report: identity.snapshot,
        bytes: identity.bytes, recordedAt: report.scannedAt }]);
      await accessLensSettings.expandCompactBundle(bundle);
    } finally { accessLensSettings.validateEvidenceFields = validate; }
    let code;
    try { await accessLensSettings.expandCompactBundle(bundle); } catch (error) { code = error.code; }
    return { code, unchanged: before === JSON.stringify(await accessLensSettings.read('evidence-snapshots')) };
  });
  expect(result).toEqual({ code: 'UNSAFE_EVIDENCE', unchanged: true });
});


test('configured layout limits survive normalization and site projection without a hidden observation cutoff',async({page})=>{
  const result=await page.evaluate(()=>{
    const observations=Array.from({length:140},(_,i)=>({target:[`p:nth-child(${i+1})`],measurements:{horizontal:true}}));
    report.supplementalChecks={recordedAt:report.scannedAt,checks:[{id:'reflow',criteria:['1.4.10'],recordedAt:report.scannedAt,finishedAt:report.scannedAt,status:'completed-for-scope',truncated:false,observationLimit:200,elementLimit:0,observations}]};
    report.textSpacingTest={id:'text-spacing',criteria:['1.4.12'],startedAt:report.scannedAt,finishedAt:report.scannedAt,status:'completed-for-scope',truncated:false,observationLimit:0,elementLimit:0,observations,overrideProblems:[]};
    const normalized=accessLensSettings.normalizeEvidence(report);
    return {normalized,projected:accessLensFeatures.reportEvidence(normalized,filename).report};
  });
  for(const report of [result.normalized,result.projected]){
    expect(report.supplementalChecks.checks[0].observations).toHaveLength(140);
    expect(report.supplementalChecks.checks[0].truncated).toBe(false);
    expect(report.textSpacingTest.observations).toHaveLength(140);
    expect(report.textSpacingTest.truncated).toBe(false);
    expect(report.textSpacingTest.observationLimit).toBe(0);
  }
});

test('scans with interactive controls preserve keyboard review flags and save to the selected folder', async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector('main').innerHTML = '<button>Review control</button><div role="button" tabindex="0">Custom control</div>';
  });
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js', 'checks.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const result = await page.evaluate(async () => {
    const results = await accessLensFeatures.runAxe(document);
    const exported = accessLensExport({ results, inventory: accessLensInventory(), scannedAt: results.timestamp });
    const filename = await accessLensFilename(location.href);
    let fileText = '';
    const handle = { getFile: async () => new File([fileText], filename),
      createWritable: async () => ({ write: async value => { fileText = value; }, close: async () => {} }) };
    const settings = { autoSave: true, directory: { queryPermission: async () => 'granted', getFileHandle: async name => name === filename ? handle : { getFile: async () => new File([''], name), createWritable: async () => ({ write: async () => {}, close: async () => {} }) } } };
    const read = accessLensSettings.read.bind(accessLensSettings);
    accessLensSettings.read = key => key ? read(key) : Promise.resolve(settings);
    const response = await accessLensSettings.saveRecoverable(exported, true, filename);
    const saved = fileText ? JSON.parse(fileText) : null;
    const observations = saved?.supplementalChecks.checks.find(check => check.id === 'keyboard-interaction').observations;
    const rejected = [];
    for (const field of ['keyboardAccessReviewRequired', 'focusVisibilityReviewRequired']) {
      const invalid = structuredClone(exported);
      invalid.supplementalChecks.checks.find(check => check.id === 'keyboard-interaction').observations[0].measurements[field] = 'PRIVATE_SENTINEL';
      try { accessLensSettings.normalizeEvidence(invalid); } catch (error) { rejected.push(error.code); }
    }
    return { response, observations, rejected, pending: await accessLensSettings.pending() };
  });
  expect(result.response).toMatchObject({ saved: true });
  expect(result.observations).toHaveLength(2);
  for (const observation of result.observations) expect(observation.measurements).toMatchObject({ keyboardAccessReviewRequired: true, focusVisibilityReviewRequired: true });
  expect(result.rejected).toEqual(['UNSAFE_EVIDENCE', 'UNSAFE_EVIDENCE']);
  expect(result.pending).toEqual({});
});
