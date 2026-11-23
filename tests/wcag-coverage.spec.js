const { test, expect } = require('@playwright/test');
const path = require('node:path');

const expected = `1.1.1 1.2.1 1.2.2 1.2.3 1.2.4 1.2.5 1.3.1 1.3.2 1.3.3 1.3.4 1.3.5 1.4.1 1.4.2 1.4.3 1.4.4 1.4.5 1.4.10 1.4.11 1.4.12 1.4.13 2.1.1 2.1.2 2.1.4 2.2.1 2.2.2 2.3.1 2.4.1 2.4.2 2.4.3 2.4.4 2.4.5 2.4.6 2.4.7 2.4.11 2.5.1 2.5.2 2.5.3 2.5.4 2.5.7 2.5.8 3.1.1 3.1.2 3.2.1 3.2.2 3.2.3 3.2.4 3.2.6 3.3.1 3.3.2 3.3.3 3.3.4 3.3.7 3.3.8 4.1.2 4.1.3`.split(' ');
test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.addScriptTag({ path: path.resolve('workflow.js') });
});

test('catalog covers all 55 active WCAG 2.2 A/AA criteria with instructions and references', async ({ page }) => {
  const catalog = await page.evaluate(() => accessLensWorkflow.criteria);
  expect(catalog.map(c => c.id)).toEqual(expected);
  expect(catalog.filter(c => c.level === 'A')).toHaveLength(31);
  expect(catalog.filter(c => c.level === 'AA')).toHaveLength(24);
  for (const criterion of catalog) {
    expect(criterion.instruction.length).toBeGreaterThan(60);
    expect(criterion.url).toMatch(/^https:\/\/www.w3.org\/TR\/WCAG22\/#/);
  }
});

test('automated evidence never passes a criterion alone and cannot be overridden by a manual pass', async ({ page }) => {
  const result = await page.evaluate(() => {
    const report = { scannedAt: new Date().toISOString(), completeness: { status: 'completed-for-scope' }, results: {
      violations: [{ id: 'image-alt', tags: ['wcag111'] }],
      passes: [{ id: 'document-title', tags: ['wcag242'] }],
      incomplete: [{ id: 'color-contrast', tags: ['wcag143'] }]
    }};
    const initial = accessLensWorkflow.coverage(report);
    report.manualChecks = Object.fromEntries(accessLensWorkflow.checklist.map(([id]) => [id, { status: 'pass', checkedAt: new Date().toISOString() }]));
    const reviewed = accessLensWorkflow.coverage(report);
    return { initial, reviewed };
  });
  const get = (coverage, id) => coverage.criteria.find(c => c.id === id);
  expect(get(result.initial, '1.1.1').status).toBe('fail');
  expect(get(result.initial, '2.4.2').status).toBe('not-tested');
  expect(get(result.initial, '1.4.3').status).toBe('needs-review');
  expect(get(result.initial, '3.3.8').method).toBe('manual');
  expect(get(result.reviewed, '1.1.1').status).toBe('fail');
  expect(get(result.reviewed, '1.4.3').status).toBe('pass');
  expect(result.reviewed.reviewComplete).toBe(false);
  expect(result.reviewed.conformanceEstablished).toBe(false);
});

test('completion requires every criterion and scope review; rescans invalidate earlier reviews', async ({ page }) => {
  const result = await page.evaluate(() => {
    const report = { scannedAt: new Date(Date.now() - 1000).toISOString(), completeness: { status: 'limited' }, results: {}, manualChecks: {} };
    for (const c of accessLensWorkflow.criteria) report.manualChecks[c.id] = { status: 'pass', checkedAt: new Date().toISOString() };
    const limited = accessLensWorkflow.coverage(report);
    for (const [id] of accessLensWorkflow.scopeChecks) report.manualChecks[id] = { status: 'pass', checkedAt: new Date().toISOString() };
    const complete = accessLensWorkflow.coverage(report);
    report.scannedAt = new Date(Date.now() + 1000).toISOString();
    const rescanned = accessLensWorkflow.coverage(report);
    return { limited, complete, rescanned };
  });
  expect(result.limited.counts['scope-limited']).toBe(55);
  expect(result.limited.reviewComplete).toBe(false);
  expect(result.complete.reviewComplete).toBe(true);
  expect(result.complete.conformanceEstablished).toBe(false);
  expect(result.rescanned.counts['needs-revalidation']).toBe(55);
  expect(result.rescanned.reviewComplete).toBe(false);
});

test('element coverage distinguishes repeated checks, unique targets, missing locators and limited candidates', async ({ page }) => {
  const result = await page.evaluate(() => {
    const target = ['html:nth-child(1) > body:nth-child(2) > input:nth-child(1)'];
    const report = { scannedAt: new Date().toISOString(), results: {
      passes: [{ id: 'input-purpose-example', tags: ['wcag135'], nodes: [{ target }, { target }] }],
      incomplete: [{ id: 'unresolved-example', tags: ['wcag135'], nodes: [{ target: [], locatorAvailable: false }] }],
      violations: [{ id: 'legacy-example', tags: ['wcag135'] }]
    }, supplementalChecks: { truncated: true, checks: [{ id: 'input-purpose', criteria: ['1.3.5'], observations: [{ target }], truncated: false }] } };
    const before = JSON.stringify(report);
    const coverage = accessLensWorkflow.coverage(report);
    return { criterion: coverage.criteria.find(item => item.id === '1.3.5'), absent: coverage.criteria.find(item => item.id === '1.2.2'), unchanged: before === JSON.stringify(report) };
  });
  expect(result.criterion.elementCoverage).toEqual({ ruleElementChecks: { violations: 0, incomplete: 1, passes: 2, inapplicable: 0 }, uniqueLocatedTargets: 1, uniqueCandidateTargets: 1, uniqueObservedTargets: 1, unlocatedCandidateChecks: 0,
    unlocatedRuleElementChecks: 1, unavailableNodeLists: 1, additionalCandidateChecks: 1, candidateEnumerationLimited: true,
    relevantElementEnumeration: 'not-established', completeAutomatedCoverage: false });
  expect(result.criterion.status).toBe('fail');
  expect(result.absent.status).toBe('not-tested');
  expect(result.absent.elementCoverage.uniqueLocatedTargets).toBe(0);
  expect(result.absent.elementCoverage.completeAutomatedCoverage).toBe(false);
  expect(result.unchanged).toBe(true);
});

test('coverage view records individual criteria and exports their mapped evidence and status', async ({ page }) => {
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','export.js','features.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual');
  await expect(ui.locator('#wcagCoverageSummary')).toContainText('55 criteria');
  await expect(ui.locator('.criterion-evidence')).toHaveCount(55);
  await expect(ui.locator('.criterion-evidence[data-criterion="1.1.1"]')).toContainText('image-alt');
  await ui.locator('[data-check="3.3.8"]').selectOption('pass');
  await expect(ui.locator('.criterion-evidence[data-criterion="3.3.8"]')).toContainText('pass');
  await expect(ui.locator('#wcagCoverageSummary')).toContainText('Review incomplete');
  const pending = page.waitForEvent('download'); await ui.locator('#export').click();
  let data = ''; for await (const chunk of await (await pending).createReadStream()) data += chunk;
  const report = JSON.parse(data);
  expect(report.wcagCoverage.criteria).toHaveLength(55);
  expect(report.wcagCoverage.criteria.find(c => c.id === '3.3.8').manual.status).toBe('pass');
  expect(report.wcagCoverage.reviewComplete).toBe(false);
});

test('text-spacing sampling limits and override problems remain visible in criterion coverage', async ({ page }) => {
  await page.addScriptTag({ path: path.resolve('checks.js') });
  const result = await page.evaluate(async () => {
    document.body.innerHTML = '<main><h1>Spacing scope</h1><p>One</p><p>Two</p><p>Three</p><p>Four</p></main>';
    const elements = accessLensChecks.elements.bind(accessLensChecks);
    accessLensChecks.elements = () => elements(4);
    const spacing = await accessLensChecks.textSpacing({ settle: async () => {} });
    const report = { scannedAt: spacing.startedAt, results: {}, textSpacingTest: spacing,
      supplementalChecks: { truncated: true, checks: [{ id: 'input-purpose', criteria: ['1.3.5'], observations: [], truncated: false }] } };
    const coverage = () => accessLensWorkflow.coverage(report).criteria;
    const limited = coverage();
    report.textSpacingTest = { ...spacing, truncated: false, status: 'interrupted' };
    const interrupted = coverage().find(item => item.id === '1.4.12');
    report.textSpacingTest = { ...spacing, truncated: false, status: 'limited', observations: [], overrideProblems: [{ target: ['html:nth-child(1) > body:nth-child(2) > main:nth-child(1)'] }] };
    const override = coverage().find(item => item.id === '1.4.12');
    report.textSpacingTest = { ...spacing, truncated: false, status: 'completed-for-scope', observations: [], overrideProblems: [] };
    return { spacing, limited: limited.find(item => item.id === '1.4.12'), unrelated: limited.find(item => item.id === '3.3.8'),
      mapped: limited.find(item => item.id === '1.3.5'), interrupted, override, completed: coverage().find(item => item.id === '1.4.12') };
  });
  expect(result.spacing.truncated).toBe(true);
  expect(result.limited.elementCoverage.candidateEnumerationLimited).toBe(true);
  expect(result.interrupted.elementCoverage.candidateEnumerationLimited).toBe(true);
  expect(result.override.elementCoverage.additionalCandidateChecks).toBe(1);
  expect(result.override.status).toBe('needs-review');
  expect(result.override.elementCoverage.candidateEnumerationLimited).toBe(true);
  expect(result.unrelated.elementCoverage.candidateEnumerationLimited).toBe(false);
  expect(result.mapped.elementCoverage.candidateEnumerationLimited).toBe(true);
  expect(result.completed.elementCoverage.candidateEnumerationLimited).toBe(false);
  expect(result.completed.status).toBe('not-tested');
});

test('limited element evidence requires scope review after that evidence before a criterion can pass', async ({ page }) => {
  const result = await page.evaluate(() => {
    const time = Date.now() - 10000;
    const at = offset => new Date(time + offset).toISOString();
    const report = { scannedAt: at(0), completeness: { status: 'completed-for-scope' }, results: {},
      manualChecks: { '1.4.12': { status: 'pass', checkedAt: at(4000) }, 'scope-pages': { status: 'pass', checkedAt: at(1000) } },
      textSpacingTest: { criteria: ['1.4.12'], finishedAt: at(3000), status: 'interrupted', truncated: false, observations: [], overrideProblems: [] } };
    const get = () => accessLensWorkflow.coverage(report).criteria.find(item => item.id === '1.4.12');
    const priorScope = get();
    report.manualChecks['scope-pages'].checkedAt = at(5000);
    const reviewed = get();
    report.textSpacingTest.finishedAt = at(6000);
    const stale = get();
    report.manualChecks['1.4.12'].checkedAt = at(7000);
    const renewedCriterionOnly = get();
    report.manualChecks['1.4.12'].status = 'not-tested';
    const unreviewed = get();
    report.manualChecks['1.4.12'].status = 'fail';
    const failed = get();
    return { priorScope, reviewed, stale, renewedCriterionOnly, unreviewed, failed };
  });
  expect(result.priorScope.status).toBe('scope-limited');
  expect(result.reviewed.status).toBe('pass');
  expect(result.reviewed.elementCoverage.candidateEnumerationLimited).toBe(true);
  expect(result.stale.status).toBe('needs-revalidation');
  expect(result.renewedCriterionOnly.status).toBe('scope-limited');
  expect(result.unreviewed.status).toBe('needs-review');
  expect(result.failed.status).toBe('fail');
});

test('coverage separates rule targets, candidate targets and their deduplicated observed union',async({page})=>{
 const result=await page.evaluate(()=>{
  const one=['input:nth-child(1)'],two=['input:nth-child(2)'],three=['input:nth-child(3)'];
  const report={scannedAt:new Date().toISOString(),results:{passes:[{id:'synthetic',tags:['wcag1412'],nodes:[{target:one},{target:one}]}]},supplementalChecks:{recordedAt:new Date().toISOString(),checks:[{id:'candidate',criteria:['1.4.12'],observations:[{target:one},{target:two},{target:two},{target:[],locatorAvailable:false}],truncated:false}]},textSpacingTest:{criteria:['1.4.12'],finishedAt:new Date().toISOString(),status:'completed-for-scope',observations:[{target:two}],overrideProblems:[{target:three},{target:[],locatorAvailable:false}]}};
  const before=JSON.stringify(report),coverage=accessLensWorkflow.coverage(report).criteria.find(item=>item.id==='1.4.12');
  return {elements:coverage.elementCoverage,status:coverage.status,unchanged:before===JSON.stringify(report)};
 });
 expect(result.elements).toMatchObject({uniqueLocatedTargets:1,uniqueCandidateTargets:3,uniqueObservedTargets:3,unlocatedCandidateChecks:2,additionalCandidateChecks:7});
 expect(result.elements.ruleElementChecks.passes).toBe(2);expect(result.elements.completeAutomatedCoverage).toBe(false);expect(result.status).toBe('needs-review');expect(result.unchanged).toBe(true);
});
