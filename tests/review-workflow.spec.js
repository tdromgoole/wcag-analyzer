const {test,expect}=require('@playwright/test');
const path=require('node:path');

async function setup(page){
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<!doctype html><html lang="en"><head><title>Review workflow</title></head><body><main class="stable" style="margin-left:420px"><h1>Review workflow</h1><p>PRIVATE_PAGE_TEXT</p><img src="/laboratory/assets/mountain.svg" width="60" height="40"><img src="/laboratory/assets/mountain.svg" width="60" height="40"><img src="/laboratory/assets/mountain.svg" width="60" height="40"></main></body></html>');
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  await page.evaluate(()=>{
    const run=accessLensFeatures.runAutomaticChecks;
    window.selectedRetries=[];
    accessLensFeatures.runAutomaticChecks=async function(report,options){selectedRetries.push(options.only);await run.call(this,report,options);const resize=report.supplementalChecks.automaticRun.tests.find(test=>test.id==='text-resize');resize.status='limited';resize.reason='style-overrides-unverified';};
  });
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();return ui;
}

test('measurement failures become recovery tasks with an isolated retry and concrete instructions',async({page})=>{
  const ui=await setup(page);
  await ui.locator('[data-queue=manual]').click();await ui.locator('#reviewTask').selectOption('recovery:text-resize');
  await expect(ui.locator('.review-card')).toHaveAttribute('data-outcome','measurement-incomplete');
  await expect(ui.locator('.review-card')).toContainText('tool limitation, not a confirmed accessibility failure');
  await expect(ui.locator('.review-card')).toContainText('verify that the requested settings take effect');
  await expect(ui.locator('[data-recover-measurement=text-resize]')).toBeInViewport();
  await ui.locator('aside').screenshot({path:'test-results/review-recovery.png'});
  await ui.locator('[data-recover-measurement=text-resize]').click();
  await expect(ui.locator('#scan')).toBeEnabled();
  expect(await page.evaluate(()=>selectedRetries.at(-1))).toEqual(['text-resize']);
  await expect(ui.locator('#reviewTask')).toHaveValue('recovery:text-resize');
});

test('identical and synchronously restored mutations keep results current while real changes explain their scope',async({page})=>{
  const ui=await setup(page);
  await page.evaluate(()=>{const main=document.querySelector('main'),paragraph=document.querySelector('main p'),text=paragraph.firstChild;main.setAttribute('class','stable');main.setAttribute('class','temporary');main.setAttribute('class','stable');text.data=text.data;paragraph.textContent=paragraph.textContent;});
  await page.waitForTimeout(100);
  await expect(ui.locator('#scanFreshness')).toHaveAttribute('data-freshness','current');
  await expect(ui.locator('#followupCheckQueue')).toBeHidden();
  await page.locator('main p').evaluate(element=>element.textContent='Changed content');
  await expect(ui.locator('#scanFreshness')).toHaveAttribute('data-freshness','changed');
  await expect(ui.locator('#pageChangeReasons')).toBeVisible();
  await ui.locator('#pageChangeReasons > summary').click();
  await expect(ui.locator('#pageChangeReasons')).toContainText('Content added, removed or reordered');
  await expect(ui.locator('#pageChangeReasons')).toContainText('Other findings may also be affected');
  await expect(ui.locator('#pageChangeReasons')).not.toContainText('PRIVATE_');
});

test('repeated groups navigate members without recording or copying a decision',async({page})=>{
  const ui=await setup(page);await ui.locator('#reviewTask').selectOption('issue:image-alt');
  await ui.locator('aside').screenshot({path:'test-results/review-task.png'});
  await ui.locator('#reviewRepeatedGroups > summary').click();
  await expect(ui.locator('#reviewRepeatedGroups')).toContainText('no result is copied');
  await ui.locator('[data-review-group="0"]').click();
  await expect(ui.locator('.element-navigation')).toContainText('Element 2 of 3');
  await expect(ui.locator('[data-review-group="0"]')).toBeFocused();
  await expect(ui.locator('.task-decisions')).not.toHaveAttribute('open','');
  await ui.locator('.task-decisions > summary').click();
  await expect(ui.locator('.task-decisions')).toContainText('whole criterion');
  await expect(ui.locator('[data-manual-decision="1.1.1"]')).toHaveValue('not-tested');
});

test('progress defines its units and rescanning preserves the selected remaining element',async({page})=>{
  const ui=await setup(page);await ui.locator('#reviewTask').selectOption('issue:image-alt');
  await ui.getByRole('button',{name:'Next element',exact:true}).click();
  await page.locator('main img').first().evaluate(element=>element.alt='Mountain');
  await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#reviewTask')).toHaveValue('issue:image-alt');
  await expect(ui.locator('.element-navigation')).toContainText('Element 1 of 2');
  await expect(ui.locator('#rescanOutcome > summary')).toContainText('1 no longer detected');
  await ui.locator('#rescanOutcome > summary').click();
  await expect(ui.locator('#rescanOutcome')).toContainText('Returned to the same recorded element location');
  await expect(ui.locator('#rescanOutcome')).toContainText('disappearance alone does not prove');
  await ui.locator('#reviewProgress > summary').click();
  await expect(ui.locator('#reviewProgress')).toContainText('cannot be added into an audit completion percentage');
  await expect(ui.locator('[data-queue=automated]')).toHaveAttribute('aria-description','automated rules');
  await ui.locator('aside').screenshot({path:'test-results/review-workflow.png'});
});

test('optional local usability sessions export only task outcomes, timing and aggregate actions',async({page})=>{
  const ui=await setup(page);
  await ui.locator('#scanDetails > summary').click();await ui.locator('#usabilitySession > summary').click();
  await ui.locator('#usabilityMode').selectOption('Keyboard only');await ui.locator('#startUsability').click();
  await ui.locator('[data-queue=manual]').click();
  await ui.locator('#reviewTask').selectOption('recovery:text-resize');
  await ui.locator('#startUsability').click();await ui.locator('#usabilityOutcome').selectOption('assisted');
  const pending=page.waitForEvent('download');await ui.locator('#exportUsability').click();
  let data='';for await(const chunk of await(await pending).createReadStream())data+=chunk;
  const report=JSON.parse(data);
  expect(report.outcome).toBe('assisted');expect(report.inputMethod).toBe('Keyboard only');expect(report.durationMs).toBeGreaterThan(0);
  expect(report.counts.navigation).toBe(1);expect(report.counts['selection-changes']).toBe(1);
  expect(report).not.toHaveProperty('clock');expect(report).not.toHaveProperty('pagePath');expect(data).not.toContain('PRIVATE_');
  await expect(ui.locator('#usabilitySessionStatus')).toContainText('Session finished');
  await ui.locator('#usabilityTask,#usabilityMode').evaluateAll(controls=>{for(const control of controls){const option=document.createElement('option');option.value='PRIVATE_SENTINEL';option.textContent='Injected option';control.append(option);control.value=option.value;}});
  await ui.locator('#startUsability').click();await ui.locator('#startUsability').click();
  await ui.locator('#usabilityOutcome').evaluate(control=>{const option=document.createElement('option');option.value='PRIVATE_SENTINEL';control.append(option);control.value=option.value;});
  const sanitizedDownload=page.waitForEvent('download');await ui.locator('#exportUsability').click();
  let sanitized='';for await(const chunk of await(await sanitizedDownload).createReadStream())sanitized+=chunk;
  expect(JSON.parse(sanitized)).toMatchObject({task:'not-recorded',inputMethod:'not-recorded',outcome:'not-recorded'});expect(sanitized).not.toContain('PRIVATE_');
});

test('local usability results distinguish failed report saves from recovered folder saves',async({page})=>{
  const ui=await setup(page);
  await ui.locator('#scanDetails > summary').click();await ui.locator('#usabilitySession > summary').click();
  await ui.locator('#usabilityTask').selectOption('recover-save');await ui.locator('#startUsability').click();
  await page.evaluate(()=>{window.failSave=true;window.chrome={runtime:{id:'test',sendMessage:async message=>message.type==='access-lens-save'?(failSave?{error:'Synthetic failure'}:{saved:true}):{}}};});
  await ui.locator('#export').click();await expect(ui.locator('#saveStatus')).toContainText('Could not save');
  await page.evaluate(()=>{failSave=false;});await ui.locator('#export').click();await expect(ui.locator('#saveStatus')).toContainText('saved to your selected folder');
  await ui.locator('#startUsability').click();await ui.locator('#usabilityOutcome').selectOption('completed');
  const pending=page.waitForEvent('download');await ui.locator('#exportUsability').click();
  let data='';for await(const chunk of await(await pending).createReadStream())data+=chunk;
  const report=JSON.parse(data);expect(report.task).toBe('recover-save');expect(report.counts['save-errors']).toBe(1);expect(report.counts['folder-saves']).toBe(1);expect(data).not.toContain('Synthetic failure');
});

test('explicit whole-criterion review removes repeated candidate work only until newer evidence arrives',async({page})=>{
  const ui=await setup(page);
  await page.evaluate(()=>{
    const run=accessLensFeatures.runAutomaticChecks;
    accessLensFeatures.runAutomaticChecks=async function(report,options){
      await run.call(this,report,options);
      report.supplementalChecks.checks.push({id:'orientation-portrait',name:'Portrait sample',criteria:['1.3.4'],recordedAt:new Date().toISOString(),status:'completed-for-scope',reviewRequired:true,completeEnumeration:false,observations:[{target:accessLensChecks.target(document.querySelector('main img')),measurements:{hiddenAfterLayout:true}}]});
    };
  });
  await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('[data-queue=untested]').click();await ui.locator('#reviewTask').selectOption('scope:scope-pages');
  await ui.locator('[data-manual-decision="scope-pages"]').selectOption('pass');await ui.locator('[data-save-review="scope-pages"]').click();
  await ui.locator('[data-queue=manual]').click();await ui.locator('#reviewTask').selectOption('measurement:orientation-portrait');
  await ui.locator('[data-manual-decision="1.3.4"]').selectOption('pass');await ui.locator('[data-save-review="1.3.4"]').click();
  await expect(ui.locator('#reviewTask option[value="measurement:orientation-portrait"]')).toHaveCount(0);
  await ui.locator('[data-queue=reviewed]').click();await ui.locator('#reviewTask').selectOption('criterion:1.3.4');
  await expect(ui.locator('.review-status')).toHaveText('Recorded pass');
  await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('[data-queue=manual]').click();
  await expect(ui.locator('#reviewTask option[value="measurement:orientation-portrait"]')).toHaveCount(1);
});

test('sampling discovery prevents draft edits while saving and restores controls after failure',async({page})=>{
  const ui=await setup(page);
  await page.evaluate(()=>document.querySelector('main').insertAdjacentHTML('beforeend','<article><h2>Card</h2><a href="/card">Action</a></article><article><h2>Card</h2><a href="/card">Action</a></article>'));
  await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Additional checks');
  await page.evaluate(()=>{window.delaySave=true;window.chrome={runtime:{id:'test',sendMessage:async message=>message.type==='access-lens-save'&&delaySave?new Promise(resolve=>{window.releaseDiscovery=()=>resolve({skipped:true});}):{skipped:true}}};});
  await ui.locator('#discoverSamplingPopulation').click();
  await expect(ui.locator('#discoverSamplingPopulation')).toBeDisabled();
  await expect(ui.locator('#componentSampling [data-approve-population]').first()).toBeDisabled();
  await expect.poll(()=>page.evaluate(()=>typeof releaseDiscovery)).toBe('function');
  await page.evaluate(()=>{delaySave=false;releaseDiscovery();});
  await expect(ui.locator('#discoverSamplingPopulation')).toBeEnabled();
  await expect(ui.locator('#componentSampling [data-approve-population]').first()).toBeEnabled();
  await page.evaluate(()=>{window.originalDiscovery=accessLensChecks.repeatedComponents;accessLensChecks.repeatedComponents=()=>{throw new Error('Synthetic discovery failure');};});
  await ui.locator('#discoverSamplingPopulation').click();
  await expect(ui.locator('#componentSampling')).toContainText('Earlier evidence was retained');
  await expect(ui.locator('#discoverSamplingPopulation')).toBeEnabled();
  await page.evaluate(()=>{accessLensChecks.repeatedComponents=originalDiscovery;});await ui.locator('#discoverSamplingPopulation').click();
  await expect(ui.locator('#discoverSamplingPopulation')).toBeEnabled();
  await expect(ui.locator('#componentSampling')).not.toContainText('Earlier evidence was retained');
});
