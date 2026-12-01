const {test,expect}=require('@playwright/test');
const path=require('node:path');
const contract=require('../laboratory/sampling-contract.json');
const base='http://127.0.0.1:4178/laboratory/fixtures/sampling/';
async function open(page,name){await page.goto(base+name+'.html');}
async function scanner(page){for(const file of [require.resolve('axe-core/axe.min.js'),...['workflow.js','features.js','checks.js','inspection.js','export.js','save-settings.js','recovery.js','keyboard.js'].map(name=>path.resolve(name))])await page.addScriptTag({path:file});}
async function scan(page){return page.evaluate(async()=>{const results=await accessLensFeatures.runAxe(document);const report=accessLensExport({results,inventory:accessLensInventory(),scannedAt:results.timestamp});return accessLensSettings.normalizeEvidence(report);});}
const shape=page=>page.locator('#case-target').evaluate(table=>{const visit=element=>[element.localName,...[...element.children].map(visit)];return JSON.stringify(visit(table));});

test('sampling contract is discoverable and every variant starts unevaluated without pass propagation',async({page,request})=>{
  const manifest=require('../laboratory/manifest.json');
  expect(contract.fixtureVersion).toBe(manifest.fixtureVersion);
  expect(contract.requirements).toMatchObject({groupingIsSuggestionOnly:true,untestedInstancesInheritPass:false,preserveEveryObservedDefect:true,representationIsNotTestEvidence:true,completeSelectedProcesses:true});
  for(const item of contract.cases){
    expect(item.initialReviewDisposition).toBe('not-evaluated');expect(item.contentChecksRequired).toBe(true);
    expect((await request.get('http://127.0.0.1:4178/laboratory/'+item.fixture)).status()).toBe(200);
    expect(manifest.cases.some(c=>c.id===item.id)).toBe(true);
  }
  await open(page,'workspace');await expect(page.getByRole('heading',{name:'Repeated components and sampling',exact:true})).toBeVisible();
  await expect(page.locator('.scenario-list a')).toHaveCount(contract.cases.length);
});

test('identical table structure can contain different data, an unnamed control, clipping or an obstructed control',async({page})=>{
  await open(page,'standard');const original=await shape(page),originalText=await page.locator('.record-text').first().textContent();
  for(const variant of ['repeat','missing-label','clipped-long-text','overlay']){
    await open(page,variant);expect(await shape(page)).toBe(original);
    if(variant==='repeat')expect(await page.locator('.record-text').first().textContent()).not.toBe(originalText);
  }
});

test('empty, long and clipped content produce distinct review conditions in the same component family',async({page})=>{
  await open(page,'empty');await expect(page.locator('tbody')).toContainText('No records match');await expect(page.locator('tbody input')).toHaveCount(0);await expect(page.locator('#next')).toBeDisabled();
  for(const [variant,clipped] of [['long-text',false],['clipped-long-text',true]]){
    await open(page,variant);await scanner(page);
    const measured=await page.locator('.record-text').first().evaluate(element=>accessLensChecks.clipping(element));
    expect(measured.horizontal).toBe(clipped);
  }
});

test('sorting, pagination and row selection actually change data, metadata and status feedback',async({page})=>{
  await open(page,'standard');await expect(page.locator('tbody tr').first().locator('td').nth(1)).toHaveText('R003');
  await page.locator('#sort').focus();await page.keyboard.press('Enter');
  await expect(page.locator('th[aria-sort]')).toHaveAttribute('aria-sort','ascending');
  await expect(page.locator('tbody tr').first().locator('td').nth(1)).toHaveText('R001');
  await page.locator('#next').focus();await page.keyboard.press('Enter');
  await expect(page.locator('tbody tr').first().locator('td').nth(1)).toHaveText('P2-R001');
  await expect(page.locator('#select-first')).toHaveAccessibleName('Select P2-R001');
  await page.locator('#select-first').focus();await page.keyboard.press('Space');await expect(page.locator('#feedback')).toHaveText('1 rows selected.');
});

test('error and retry states expose real alert feedback without assuming announcement quality',async({page})=>{
  await open(page,'error');await expect(page.locator('#error-message')).toBeHidden();await scanner(page);
  await page.evaluate(()=>{window.done=new AbortController();window.feedback=accessLensChecks.watchFeedback({finishSignal:done.signal});});
  await page.locator('#show-error').click();await expect(page.locator('#error-message')).toBeVisible();
  const observed=await page.evaluate(async()=>{done.abort();return feedback;});
  expect(observed.observations.some(o=>o.measurements.liveRegionPresent&&o.measurements.newlyVisible)).toBe(true);
  await page.locator('#retry').click();await expect(page.locator('#error-message')).toBeHidden();await expect(page.locator('#feedback')).toContainText('Page 1');
});

test('production scanner detects an instance-specific label defect beyond the first hundred rows',async({page})=>{
  await open(page,'many-rows');await scanner(page);const ordinary=await scan(page);
  expect(ordinary.results.violations.some(r=>r.id==='button-name')).toBe(false);
  await open(page,'late-defect');await expect(page.locator('tbody tr')).toHaveCount(240);await scanner(page);
  const report=await scan(page),rule=report.results.violations.find(r=>r.id==='button-name');
  expect(rule.nodes).toHaveLength(1);
  const row=await page.evaluate(target=>{let element=document;for(const selector of target)element=element.querySelector(selector);return element.closest('tr').dataset.labRow;},rule.nodes[0].target);
  expect(Number(row)).toBe(137);
  expect(report.wcagCoverage.criteria.find(c=>c.id==='4.1.2').status).toBe('fail');
  expect(JSON.stringify(report)).not.toMatch(/records-table-v1|data-lab-family|data-lab-row|Synthetic trail record/);
});

test('same-shaped controls can have different sampled focus visibility because of surrounding layout',async({page})=>{
  for(const [variant,covered] of [['standard',false],['overlay',true]]){
    await open(page,variant);await scanner(page);await page.locator('#first-review').focus();
    const measured=await page.locator('#first-review').evaluate(element=>accessLensKeyboard.visibility(element));
    expect(measured.sampledPoints).toBe(49);
    if(covered)expect(measured.coveredPoints).toBe(49);else expect(measured.visiblePoints).toBe(49);
  }
});

test('a review of the baseline does not approve a distinct content instance or erase its defect',async({page})=>{
  await open(page,'standard');await scanner(page);const baseline=await scan(page);
  const approved=await page.evaluate(report=>{report.manualChecks={'1.3.1':{status:'pass',checkedAt:new Date().toISOString()},'scope-pages':{status:'pass',checkedAt:new Date().toISOString()}};return accessLensWorkflow.coverage(report).criteria.find(c=>c.id==='1.3.1').status;},baseline);
  expect(approved).toBe('pass');
  await open(page,'repeat');await scanner(page);const repeat=await scan(page);
  expect(repeat.wcagCoverage.criteria.find(c=>c.id==='1.3.1').status).not.toBe('pass');
  await open(page,'missing-label');await scanner(page);const defective=await scan(page);
  expect(defective.results.violations.find(r=>r.id==='button-name').nodes).toHaveLength(1);
  expect(defective.wcagCoverage.criteria.find(c=>c.id==='4.1.2').status).toBe('fail');
});

test('selected processes include validation, selection, review and confirmation rather than the starting view alone',async({page})=>{
  await open(page,'process-start');await page.locator('#continue').click();
  await expect(page.locator('#error-message')).toContainText('Select a synthetic record');await expect(page).toHaveURL(base+'process-start.html');
  await page.locator('tbody tr').nth(1).locator('input').check();await page.locator('#continue').click();
  await expect(page).toHaveURL(base+'process-review.html');await expect(page.locator('#selected-record')).toContainText('R002');
  await page.locator('#confirm').focus();await page.keyboard.press('Enter');await expect(page.locator('#feedback')).toHaveText('Synthetic record review complete.');
  expect(await page.evaluate(()=>sessionStorage.getItem('sampling-lab-selection'))).toBeNull();
  await page.reload();await expect(page.locator('#confirm')).toBeDisabled();
});
