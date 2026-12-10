const { test, expect } = require('@playwright/test');
const path = require('node:path');

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  for (const file of ['workflow.js','features.js','export.js','save-settings.js','recovery.js']) await page.addScriptTag({ path: path.resolve(file) });
  await page.evaluate(() => {
    // Report-only filesystem mocks; guide creation/update has real-folder tests.
    accessLensSettings.ensureFolderReadme=async()=>({existing:true});
    window.makeSavedReport = (path, issues = []) => ({
      schemaVersion: '2.0', privacy: { mode: 'alternative-text-included' }, pagePath: location.origin + path,
      scannedAt: new Date().toISOString(), pageState: { key: '0'.repeat(64) },
      completeness: { status: 'completed-for-scope' }, manualChecks: {},
      results: { violations: issues.map(id => ({ id, tags: ['wcag111'], nodes: [{ target: ['main > img'], alternativeText: 'PRIVATE_ALT' }] })), incomplete: [], passes: [{ id: 'document-title', tags: ['wcag242'], nodes: [] }], inapplicable: [] },
      wcagCoverage: { reviewComplete: true, conformanceEstablished: true }
    });
  });
});

test('folder aggregation selects latest scans, merges dated decisions, reports gaps, and excludes other sites and content', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const name = (character, suffix = '') => `access-lens-${character.repeat(64)}${suffix}.json`;
    const old = makeSavedReport('/a', ['image-alt']); old.scannedAt = new Date(Date.now() - 86400000).toISOString();
    old.manualChecks.keyboard = { status: 'fail', checkedAt: new Date(Date.now() + 1000).toISOString() };
    const latest = makeSavedReport('/a'); latest.comparison = { new: [], remaining: [], noLongerDetected: [{}] };
    const b = makeSavedReport('/b?SECRET#PRIVATE', ['image-alt']);
    const c = makeSavedReport('/c', ['image-alt']);
    const foreign = makeSavedReport('/other'); foreign.pagePath = 'https://another.example/';
    const entries = [[name('a'), latest], [name('a',' (1)'), old], [name('b'), b], [name('c'), c], [name('d'), foreign], [name('e'), 'INVALID_JSON']];
    const handles = entries.map(([filename, report]) => [filename, { kind: 'file', getFile: async () => new File([typeof report === 'string' ? report : JSON.stringify(report)], filename) }]);
    handles.push([name('f'), { kind: 'file', getFile: async () => { throw new Error('PRIVATE_PATH'); } }]);
    handles.push([name('1'), { kind: 'file', getFile: async () => ({ size: 21 * 1024 * 1024 }) }]);
    handles.push(['sitemap.json', { kind: 'file', getFile: async () => { throw new Error('Must not read unrelated JSON'); } }]);
    accessLensSettings.read = async () => ({ directory: { queryPermission: async () => 'granted', entries: async function* () { yield* handles; } } });
    accessLensSettings.pending = async () => ({ queued: { report: latest } });
    accessLensSettings.sitemap = async () => ({ nodes: { unscanned: { id: 'unscanned', linked: true, path: '/not-visited', states: {} }, a: { id: 'a', linked: true, path: '/a', states: {} } } });
    return accessLensSettings.loadSiteReport(location.origin);
  });
  expect(result.summary).toMatchObject({ pages: 3, states: 3, pagesWithAutomatedIssues: 2, pagesWithNoDetectedViolations: 1, pagesWithManualFailures: 1, knownUnscannedPages: 1, noLongerDetected: 1, recordedReviewComplete: 0 });
  expect(result.sources).toMatchObject({ includedFiles: 4, otherSites: 1, invalid: 1, unreadable: 1, oversized: 1, duplicateSnapshots: 1, partial: true, queuedReports: 1 });
  expect(result.rules[0]).toMatchObject({ id: 'image-alt', occurrences: 2 });
  expect(result.possibleSharedFixes).toHaveLength(1);
  expect(result.pages[0].states[0].manualChecks.keyboard.status).toBe('fail');
  expect(result.conformanceEstablished).toBe(false);
  expect(JSON.stringify(result)).not.toMatch(/PRIVATE|SECRET|alternativeText|another\.example/);
});

test('saved evidence recalculates stale and limited review status and separates state files', async ({ page }) => {
  const result = await page.evaluate(() => {
    const report = makeSavedReport('/a'); report.scannedAt = new Date(Date.now() - 9 * 86400000).toISOString(); report.completeness.status = 'limited';
    for (const [id] of accessLensWorkflow.checklist) report.manualChecks[id] = { status: 'pass', checkedAt: new Date(Date.now() - 10 * 86400000).toISOString() };
    const first = accessLensFeatures.reportEvidence(report, `access-lens-${'a'.repeat(64)}.json`);
    const second = accessLensFeatures.reportEvidence({ ...report, scannedAt: new Date().toISOString(), manualChecks: {} }, `access-lens-${'b'.repeat(64)}.json`);
    return accessLensFeatures.savedSiteReport([first, second], location.origin);
  });
  expect(result.summary).toMatchObject({ pages: 1, states: 2, staleStates: 1, limitedStates: 2, recordedReviewComplete: 0 });
  expect(result.pages[0].states[0].manual.needsRevalidation).toBeGreaterThan(0);
  expect(result.criteria.find(row => row.id === '1.1.1').counts['needs-revalidation']).toBe(1);
});

test('saving rereads external decisions, protects newer scans, and queues malformed file conflicts', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const filename = `access-lens-${'a'.repeat(64)}.json`;
    const incoming = makeSavedReport('/a');
    incoming.manualChecks.keyboard = { status: 'pass', checkedAt: new Date(Date.now() - 1000).toISOString() };
    let disk = structuredClone(incoming), writes = 0;
    disk.manualChecks.keyboard = { status: 'fail', checkedAt: new Date().toISOString() };
    disk.manualChecks['1.1.1'] = { status: 'pass', checkedAt: new Date().toISOString() };
    const read = accessLensSettings.read.bind(accessLensSettings);
    const settings = { autoSave: true, directory: { queryPermission: async () => 'granted', getFileHandle: async () => ({
      getFile: async () => new File([typeof disk === 'string' ? disk : JSON.stringify(disk)], filename),
      createWritable: async () => ({ write: async data => { disk = JSON.parse(data); writes++; }, close: async () => {} })
    }) } };
    accessLensSettings.read = key => key ? read(key) : Promise.resolve(settings);
    const saved = await accessLensSettings.saveRecoverable(incoming, false, filename);
    const merged = structuredClone(disk);
    disk.scannedAt = new Date(Date.now() + 5000).toISOString();
    const newer = await accessLensSettings.saveRecoverable(incoming, false, filename);
    disk = 'broken JSON';
    const invalid = await accessLensSettings.flushOne(filename);
    await accessLensSettings.write(new Date(Date.now() + 500).toISOString(), 'saved-at:' + filename);
    incoming.manualChecks.keyboard.checkedAt = new Date(Date.now() + 2000).toISOString();
    await accessLensSettings.enqueue(incoming, filename);
    const oldInspector = await accessLensSettings.flushOne(filename);
    return { saved, merged, newer, invalid, oldInspector, writes, pending: Object.keys(await accessLensSettings.pending()).length };
  });
  expect(result.saved).toMatchObject({ saved: true, review: { checklist: { keyboard: { status: 'fail' } } } });
  expect(result.merged.manualChecks['1.1.1'].status).toBe('pass');
  expect(result.merged.wcagCoverage.conformanceEstablished).toBe(false);
  expect(result.newer).toMatchObject({ queued: true, code: 'NEWER_REPORT' });
  expect(result.invalid).toMatchObject({ queued: true, code: 'INVALID_SAVED_REPORT' });
  expect(result.oldInspector).toMatchObject({ queued: true, code: 'NEWER_REPORT' });
  expect(result.writes).toBe(1); expect(result.pending).toBe(1);
});

test('readable HTML escapes file data and shows manual evidence and coverage without scripts', async ({ page }) => {
  const html = await page.evaluate(() => {
    const evidence = accessLensFeatures.reportEvidence(makeSavedReport('/a'), `access-lens-${'a'.repeat(64)}.json`);
    const report = accessLensFeatures.savedSiteReport([evidence], location.origin);
    report.sitePath = '<script>window.injected=true</script>';
    return accessLensFeatures.siteReportHTML(report);
  });
  await page.setContent(html);
  await expect(page.getByRole('heading', { name: 'Site accessibility review' })).toBeVisible();
  await expect(page.getByText('Recorded evidence only.', { exact: false })).toBeVisible();
  await expect(page.locator('script')).toHaveCount(0);
  await expect(page.locator('main')).toContainText('<script>window.injected=true</script>');
  await page.getByText('Manual decisions and review dates', { exact: true }).click();
  await expect(page.getByRole('table')).toBeVisible();
});

test('a failed initial write can retry the empty file it created', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const report = makeSavedReport('/new'), filename = `access-lens-${'a'.repeat(64)}.json`;
    let disk = '', fail = true;
    const read = accessLensSettings.read.bind(accessLensSettings);
    const directory = { queryPermission: async () => 'granted', getFileHandle: async () => ({
      getFile: async () => new File([disk], filename),
      createWritable: async () => ({ write: async data => { if (fail) throw new Error('Write interrupted'); disk = data; }, close: async () => {}, abort: async () => {} })
    }) };
    accessLensSettings.read = key => key ? read(key) : Promise.resolve({ directory });
    const first = await accessLensSettings.saveRecoverable(report, false, filename);
    fail = false;
    const retried = await accessLensSettings.flushQueue(true);
    return { first, retried, report: JSON.parse(disk) };
  });
  expect(result.first.queued).toBe(true);
  expect(result.retried).toEqual({ saved: 1, remaining: 0 });
  expect(result.report.pagePath).toContain('/new');
});

test('folder permissions fail visibly and all oversized files are disclosed', async ({ page }) => {
  const result = await page.evaluate(async () => {
    accessLensSettings.read = async () => ({});
    let missing; try { await accessLensSettings.loadSiteReport(location.origin); } catch (error) { missing = error.code; }
    const directory = { queryPermission: async () => 'denied' };
    accessLensSettings.read = async () => ({ directory });
    let denied; try { await accessLensSettings.loadSiteReport(location.origin); } catch (error) { denied = error.code; }
    directory.queryPermission = async () => 'granted';
    directory.entries = async function* () { for (let index = 0; index < 2001; index++) yield [`access-lens-${index.toString(16).padStart(64, '0')}.json`, { kind: 'file', getFile: async () => ({ size: 21 * 1024 * 1024 }) }]; };
    accessLensSettings.sitemap = async () => ({ nodes: {} }); accessLensSettings.pending = async () => ({});
    const report = await accessLensSettings.loadSiteReport(location.origin);
    return { missing, denied, sources: report.sources };
  });
  expect(result.missing).toBe('NO_FOLDER'); expect(result.denied).toBe('FOLDER_PERMISSION');
  expect(result.sources).toMatchObject({ matchingFiles: 2001, oversized: 2001, limitReached: false, partial: true });
});

test('upgraded report identity accepts legacy copies and keeps configured routes separate', async ({ page }) => {
  const result = await page.evaluate(() => {
    const report = makeSavedReport('/app');
    const name = `access-lens-${'a'.repeat(64)}.json`;
    const legacy = accessLensFeatures.reportEvidence(report, name);
    const current = accessLensFeatures.reportEvidence({ ...report, pageIdentity: { pageKey: 'b'.repeat(64) } }, name.replace('.json', ' (1).json'));
    const route = accessLensFeatures.reportEvidence({ ...report, pageIdentity: { pageKey: 'c'.repeat(64) } }, `access-lens-${'d'.repeat(64)}.json`);
    return accessLensFeatures.savedSiteReport([legacy, current, route], location.origin);
  });
  expect(result.summary).toMatchObject({ pages: 2, states: 2 });
  expect(result.sources.duplicateSnapshots).toBe(1);
});

test('site report panel reads the folder, refreshes external edits, and exports JSON and readable HTML', async ({ page }) => {
  await page.evaluate(() => {
    window.folderSnapshot = makeSavedReport('/reviewed');
    folderSnapshot.supplementalChecks = {checks:[],automaticRun:{startedAt:folderSnapshot.scannedAt,finishedAt:folderSnapshot.scannedAt,status:'limited',tests:[{id:'reflow',status:'completed'},{id:'keyboard',status:'unavailable'}]}};
    folderSnapshot.manualChecks.keyboard = { status: 'fail', checkedAt: new Date().toISOString() };
    const filename = `access-lens-${'a'.repeat(64)}.json`;
    const settings = { directory: { queryPermission: async () => 'granted', entries: async function* () {
      yield [filename, { kind: 'file', getFile: async () => new File([JSON.stringify(folderSnapshot)], filename) }];
    } } };
    accessLensSettings.read = async () => settings;
    accessLensSettings.sitemap = async () => ({ nodes: {} });
    window.chrome = { runtime: { id: 'test-extension', sendMessage: async message => {
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if (message.type === 'access-lens-site-report') return accessLensSettings.loadSiteReport(message.address);
      if (message.type === 'access-lens-history') return { enabled: false };
      if (message.type === 'access-lens-sitemap') return { nodes: {} };
      return { skipped: true };
    } } };
  });
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#scan')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Site report');
  await expect(ui.locator('#savedSiteReportSummary')).toContainText('1 saved pages');
  await expect(ui.locator('.results')).toContainText('Manual: 1 pages with failures');
  await expect(ui.locator('#savedAutomationSummary')).toContainText('1 limited or interrupted batches');
  await ui.locator('.results > details.rule > summary').click();
  await ui.locator('.saved-automation-results > summary').click();
  await expect(ui.locator('.saved-automation-results')).toContainText('Keyboard traversal: unavailable');
  const downloadReport = async (label) => {
    const pending = page.waitForEvent('download'); await ui.getByText(label, { exact: true }).click();
    let data = ''; for await (const chunk of await (await pending).createReadStream()) data += chunk;
    return data;
  };
  const json = JSON.parse(await downloadReport('Export site report JSON'));
  expect(json.reportType).toBe('site-review');
  expect(json.pages[0].states[0].manualChecks.keyboard.status).toBe('fail');
  expect(json.pages[0].states[0].automation.tests).toContainEqual({id:'keyboard',status:'unavailable'});
  const html = await downloadReport('Export site report HTML');
  expect(html).toContain('Manual decisions and review dates');
  expect(html).toContain('Automatic checks and measurement evidence');
  await page.evaluate(() => { folderSnapshot.manualChecks.keyboard = { status: 'pass', checkedAt: new Date().toISOString() }; folderSnapshot.supplementalChecks.automaticRun.tests[1].status='completed'; folderSnapshot.supplementalChecks.automaticRun.status='completed'; });
  await ui.locator('#refreshSiteReport').click();
  await expect(ui.locator('.results')).toContainText('Manual: 0 pages with failures');
  await expect(ui.locator('#savedAutomationSummary')).toContainText('0 limited or interrupted batches');
  const exported = await page.context().newPage();
  await exported.setContent(html);
  await expect(exported.getByRole('heading', { name: 'Site accessibility review' })).toBeVisible();
  await exported.screenshot({ path: 'test-results/site-report-html.png', fullPage: true });
  await exported.close();
});

test('site reporting retains scan-scoped element failures and spacing limits after reducing disk evidence',async({page})=>{
 const result=await page.evaluate(()=>{
  const scannedAt=new Date(Date.now()-10000).toISOString(),checkedAt=new Date().toISOString();
  const report={schemaVersion:'2.1',privacy:{mode:'content-free'},pagePath:location.origin+'/elements',scanId:crypto.randomUUID(),scannedAt,completeness:{status:'completed-for-scope'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},manualChecks:{}};
  report.manualChecks['2.1.1']={status:'pass',checkedAt,elementReviews:[{reviewId:crypto.randomUUID(),scanId:report.scanId,target:['html:nth-child(1) > body:nth-child(2) > button:nth-child(1)'],status:'fail',checkedAt,attribution:null}]};
  report.manualChecks['1.4.12']={status:'pass',checkedAt};
  report.textSpacingTest={finishedAt:scannedAt,status:'interrupted',truncated:false,observations:[],overrideProblems:[]};
  const evidence=accessLensFeatures.reportEvidence(report,`access-lens-${'f'.repeat(64)}.json`);
  return accessLensFeatures.savedSiteReport([evidence],location.origin);
 });
 expect(result.summary.pagesWithManualFailures).toBe(1);
 expect(result.criteria.find(item=>item.id==='2.1.1').counts.fail).toBe(1);
 expect(result.criteria.find(item=>item.id==='1.4.12').counts['scope-limited']).toBe(1);
});

test('saved reporting preserves supporting scan provenance when recalculating applicability freshness',async({page})=>{
 const result=await page.evaluate(()=>{
  const report=makeSavedReport('/applicability');report.schemaVersion='2.1';report.scanId=crypto.randomUUID();report.completeness.status='completed-for-scope';
  report.manualChecks['1.3.5']={status:'not-applicable',checkedAt:new Date(Date.now()+60000).toISOString(),applicabilityDecision:{suggestionId:'input-absence',reasonCode:'auditor-confirmed-not-applicable',scanId:crypto.randomUUID()}};
  const saved=()=>accessLensFeatures.savedSiteReport([accessLensFeatures.reportEvidence(report,`access-lens-${'a'.repeat(64)}.json`)],location.origin);
  const old=saved();report.manualChecks['1.3.5'].applicabilityDecision.scanId=report.scanId;const current=saved();return{old,current};
 });
 expect(result.old.criteria.find(item=>item.id==='1.3.5').counts['needs-revalidation']).toBe(1);
 expect(result.current.criteria.find(item=>item.id==='1.3.5').counts['not-applicable']).toBe(1);
 expect(result.old.pages[0].states[0].manualChecks['1.3.5'].applicabilityDecision.suggestionId).toBe('input-absence');
});

test('saved coverage counts structural review targets and discloses unsupported locators and clipped lists',async({page})=>{
 const result=await page.evaluate(()=>{
  const report=makeSavedReport('/coverage-targets');
  report.results.passes=[{id:'synthetic',tags:['wcag1412'],nodes:[{target:['main > p:nth-child(1)']},{target:['#PRIVATE_ID']}]}];
  report.supplementalChecks={recordedAt:report.scannedAt,truncated:false,checks:[{id:'candidate',criteria:['1.4.12'],observations:[{target:['main > p:nth-child(1)'],html:'PRIVATE_HTML'},{target:['main > p:nth-child(2)']},{target:['.PRIVATE_CLASS'],value:'PRIVATE_VALUE'}],truncated:false}]};
  report.textSpacingTest={criteria:['1.4.12'],finishedAt:report.scannedAt,status:'completed-for-scope',observations:[],overrideProblems:[{target:['main > p:nth-child(3)']}]};
  const evidence=accessLensFeatures.reportEvidence(report,`access-lens-${'e'.repeat(64)}.json`),saved=accessLensFeatures.savedSiteReport([evidence],location.origin);
  const normal=saved.pages[0].states[0].criteria.find(item=>item.id==='1.4.12').elementCoverage;
  report.supplementalChecks.checks[0].observations=Array.from({length:101},()=>({target:['main > p:nth-child(2)']}));
  const limited=accessLensWorkflow.coverage(accessLensFeatures.reportEvidence(report,`access-lens-${'e'.repeat(64)}.json`).report).criteria.find(item=>item.id==='1.4.12').elementCoverage;
  return {normal,limited,projection:JSON.stringify(evidence),html:accessLensFeatures.siteReportHTML(saved)};
 });
 expect(result.normal).toMatchObject({uniqueLocatedTargets:1,uniqueCandidateTargets:3,uniqueObservedTargets:3,unlocatedRuleElementChecks:1,unlocatedCandidateChecks:1,additionalCandidateChecks:4});
 expect(result.limited.candidateEnumerationLimited).toBe(true);expect(result.projection).not.toMatch(/PRIVATE_/);
 expect(result.html).toContain('Observed element coverage');expect(result.html).toContain('Missing locators do not mean no relevant elements');expect(result.html).not.toMatch(/PRIVATE_/);
});


test('all 897 views are included beyond the former total byte limit', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const directory = { queryPermission: async () => 'granted', entries: async function* () {
      for (let index = 0; index < 897; index++) {
        const filename = `access-lens-${index.toString(16).padStart(64, '0')}.json`;
        yield [filename, { kind: 'file', getFile: async () => ({ size: 200 * 1024,
          text: async () => JSON.stringify(makeSavedReport('/view/' + index)) }) }];
      }
    } };
    accessLensSettings.read = async () => ({ directory });
    accessLensSettings.pending = async () => ({});
    accessLensSettings.sitemap = async () => ({ nodes: {} });
    const report = await accessLensSettings.loadSiteReport(location.origin);
    return { summary: report.summary, sources: report.sources };
  });
  expect(result.summary).toMatchObject({ pages: 897, states: 897 });
  expect(result.sources).toMatchObject({ includedFiles: 897, partial: false, limitReached: false });
  expect(result.sources.bytesRead).toBeGreaterThan(100 * 1024 * 1024);
});

test('new automation evidence survives saved-site projection and HTML without forwarding page content or cached claims',async({page})=>{
  const result=await page.evaluate(()=>{
    const report=makeSavedReport('/automation');report.schemaVersion='2.1';report.scanId=crypto.randomUUID();
    report.automation={privateText:'PRIVATE_CACHED',status:'completed'};
    report.supplementalChecks={automaticRun:{status:'completed',tests:[{id:'reflow',status:'completed',reason:'PRIVATE_REASON'},{id:'keyboard',status:'unavailable'}]},checks:[
      {id:'alternative-patterns',status:'completed-for-scope',criteria:['1.1.1'],observations:Array.from({length:3},()=>({target:['main > img'],measurements:{alternativePattern:1},text:'PRIVATE_ALT_TEXT'}))},
      {id:'media-readiness',status:'limited',criteria:['1.2.2'],observations:[{target:['main > video'],measurements:{trackLoadErrors:1},message:'PRIVATE_MEDIA'}]},
      {id:'page-set-comparison',status:'completed-for-scope',criteria:['3.2.3'],observations:[{target:['html'],measurements:{pagesCompared:2,navigationDifferences:1,identificationDifferences:0,helpDifferences:1,headingDifferences:0,titleRepeated:true,privateName:'PRIVATE_NAME'}}]},
      {id:'process-journey',status:'completed-for-scope',criteria:[],observations:[{target:['html'],measurements:{journeyStep:1,replayApproved:true}}]}
    ]};
    const original=JSON.stringify(report),first=accessLensFeatures.reportEvidence(report,`access-lens-${'a'.repeat(64)}.json`),legacy=accessLensFeatures.reportEvidence(makeSavedReport('/legacy'),`access-lens-${'b'.repeat(64)}.json`);
    const site=accessLensFeatures.savedSiteReport([first,legacy],location.origin);
    return {site,html:accessLensFeatures.siteReportHTML(site),unchanged:original===JSON.stringify(report)};
  });
  expect(result.unchanged).toBe(true);expect(result.site.conformanceEstablished).toBe(false);
  expect(result.site.summary).toMatchObject({statesWithAutomaticBatch:1,statesWithIncompleteAutomaticBatch:1,statesWithoutAutomaticBatch:1});
  const automation=result.site.pages.find(page=>page.pagePath.endsWith('/automation')).states[0].automation;
  expect(automation.status).toBe('limited');expect(automation.counters).toMatchObject({alternativeImages:3,alternativePatterns:1,mediaElements:1,mediaWithTrackErrors:1,journeyCheckpoints:1,replayedCheckpoints:1});
  expect(automation.pageComparison).toMatchObject({pagesCompared:2,navigationDifferences:1,helpDifferences:1,titleRepeated:true});
  expect(result.html).toContain('Keyboard traversal</th><td>unavailable');expect(result.html).toContain('without a recorded expanded batch');
  expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});

test('legacy measurements do not invent a batch and interrupted or duplicate stage evidence cannot claim completion',async({page})=>{
  const result=await page.evaluate(()=>{
    const report=makeSavedReport('/legacy-automation');report.automation={batchRecorded:true,status:'completed',tests:[{id:'PRIVATE_ID',status:'completed'}]};
    const cached=accessLensFeatures.reportEvidence(report,`access-lens-${'c'.repeat(64)}.json`).report.automation;
    report.supplementalChecks={checks:[{id:'reflow',status:'completed-for-scope',criteria:['1.4.10'],observations:[]}]};
    const legacy=accessLensFeatures.automationEvidence(report);
    report.supplementalChecks.automaticRun={status:'running',tests:[{id:'reflow',status:'completed'}]};
    const interrupted=accessLensFeatures.automationEvidence(report);
    report.supplementalChecks.automaticRun={status:'completed',tests:[{id:'reflow',status:'completed'},{id:'reflow',status:'unavailable'},{id:'PRIVATE_ID',status:'completed'}]};
    const ambiguous=accessLensFeatures.automationEvidence(report);
    return {cached,legacy,interrupted,ambiguous};
  });
  expect(result.cached).toBeUndefined();expect(result.legacy).toMatchObject({batchRecorded:false,status:'not-recorded',tests:[]});
  expect(result.interrupted.status).toBe('interrupted');
  expect(result.ambiguous).toMatchObject({status:'limited',unsupportedEntries:2,tests:[{id:'reflow',status:'unavailable'}]});
  expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});
