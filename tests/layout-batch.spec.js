const {test,expect}=require('@playwright/test');
const path=require('node:path');

async function setup(page,initialLimits={}){
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(`<style>body{margin:0}p{font-size:16px}#clipped{height:20px;width:180px;overflow:hidden}#flexible{max-width:400px}@media(orientation:portrait){#landscapeContent{display:none}}</style><main><h1>Layout fixture</h1><p id="clipped">Text that needs two lines after its font is enlarged.</p><p id="flexible">Flexible text remains available.</p><button id="landscapeContent">Landscape control</button></main>`);
  const original=page.viewportSize();
  await page.exposeFunction('layoutBridge',async message=>{
    if(message.action==='end'){await page.setViewportSize(original);return {ok:true};}
    const profiles={portrait:{width:600,height:900},landscape:{width:900,height:600},reflow:{width:320,height:800}};
    await page.setViewportSize(profiles[message.profile||'reflow']);return {token:'layout-token'};
  });
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'].map(f=>path.resolve(f))])await page.addScriptTag({path:file});
  await page.evaluate(initialLimits=>{
    window.layoutSavedLimits=initialLimits;
    window.savedReports=[];
    window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if(message.type==='access-lens-layout-limits'){if(message.limits)layoutSavedLimits=structuredClone(message.limits);return {limits:layoutSavedLimits};}
      if(message.type==='access-lens-reflow')return layoutBridge(message);
      if(message.type==='access-lens-save'){savedReports.push(accessLensSettings.normalizeEvidence(message.report));return {skipped:true};}
      return {};
    }}};
  },initialLimits);
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Additional checks');return {ui,original};
}

test('layout batch measures all five stages, restores styles and viewport, preserves safe evidence and revalidates reviews',async({page})=>{
  const {ui,original}=await setup(page);
  await ui.locator('#viewSelect').selectOption('Manual');
  for(const id of ['1.3.4','1.4.4','1.4.10','1.4.12'])await ui.locator(`[data-check="${id}"]`).selectOption('pass');
  await ui.locator('#viewSelect').selectOption('Additional checks');
  const styles=await page.locator('main').evaluate(el=>el.outerHTML);
  await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('.supplemental[data-check="text-resize"]')).toHaveCount(1);
  await expect(ui.locator('#export')).toBeEnabled();
  expect(page.viewportSize()).toEqual(original);
  expect(await page.locator('main').evaluate(el=>el.outerHTML)).toBe(styles);
  await expect.poll(()=>page.evaluate(()=>savedReports.some(r=>r.textSpacingTest && r.supplementalChecks.checks.some(c=>c.id==='text-resize')))).toBe(true);
  const report=await page.evaluate(()=>savedReports.findLast(r=>r.textSpacingTest));
  const checks=report.supplementalChecks.checks;
  for(const id of ['orientation-portrait','orientation-landscape','reflow','text-resize'])expect(checks.find(c=>c.id===id).status).toBe('completed-for-scope');
  expect(checks.find(c=>c.id==='orientation-portrait').observations.some(o=>o.measurements.hiddenAfterLayout)).toBe(true);
  expect(checks.find(c=>c.id==='text-resize').observations.length).toBeGreaterThan(0);
  expect(report.textSpacingTest.status).toBe('completed-for-scope');
  for(const id of ['1.3.4','1.4.4','1.4.10','1.4.12'])expect(report.wcagCoverage.criteria.find(c=>c.id===id).status).toBe('needs-revalidation');
});

test('Escape stops the batch, restores the page and retains interrupted evidence',async({page})=>{
  const {ui,original}=await setup(page);
  const priorLandscape=await page.evaluate(()=>savedReports.at(-1).supplementalChecks.checks.filter(check=>check.id==='orientation-landscape'));
  await page.evaluate(()=>{const reflow=accessLensChecks.reflow.bind(accessLensChecks);accessLensChecks.reflow=options=>reflow({...options,settle:async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))});});
  await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('#export')).toBeEnabled();
  expect(page.viewportSize()).toEqual(original);
  await expect(ui.locator('.supplemental[data-check="orientation-portrait"]')).toHaveCount(1);
  expect(await page.evaluate(()=>savedReports.at(-1).supplementalChecks.checks.filter(check=>check.id==='orientation-landscape'))).toEqual(priorLandscape);
  const status=await page.evaluate(()=>savedReports.at(-1).supplementalChecks.checks.find(c=>c.id==='orientation-portrait').status);
  expect(status).toBe('interrupted');
});


test('200% text probe distinguishes laboratory clipped and flexible specimens and restores their fonts',async({page})=>{
  for(const mode of ['clipped','flexible']){
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/extended/resize-${mode}.html`);
    await page.addScriptTag({path:path.resolve('checks.js')});
    const result=await page.evaluate(async()=>{
      const sample=document.querySelector('#sample'),before=getComputedStyle(sample).fontSize;
      let during;
      const check=await accessLensChecks.textSpacing({resizeText:true,settle:async()=>{during=getComputedStyle(sample).fontSize;}});
      const target=accessLensChecks.target(document.querySelector('#case-target'));
      return {before,during,after:getComputedStyle(sample).fontSize,status:check.status,found:check.observations.some(o=>JSON.stringify(o.target)===JSON.stringify(target))};
    });
    expect(parseFloat(result.during)).toBe(parseFloat(result.before)*2);
    expect(result.after).toBe(result.before);
    expect(result.status).toBe('completed-for-scope');
    expect(result.found).toBe(mode==='clipped');
  }
});

test('portrait probe discovers laboratory orientation-hidden content without flagging the unrestricted specimen',async({page})=>{
  const size=page.viewportSize();
  await page.exposeFunction('portraitViewport',()=>page.setViewportSize({width:600,height:900}));
  await page.exposeFunction('originalViewport',()=>page.setViewportSize(size));
  for(const mode of ['landscape-only','both-orientations']){
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/orientation/${mode}.html`);
    await page.addScriptTag({path:path.resolve('checks.js')});
    const result=await page.evaluate(async()=>{
      const target=accessLensChecks.target(document.querySelector('#case-target'));
      const check=await accessLensChecks.reflow({profile:'portrait',resize:portraitViewport,restore:originalViewport});
      return {status:check.status,hidden:check.observations.some(o=>JSON.stringify(o.target)===JSON.stringify(target)&&o.measurements.hiddenAfterLayout)};
    });
    expect(result.status).toBe('completed-for-scope');expect(result.hidden).toBe(mode==='landscape-only');
    expect(page.viewportSize()).toEqual(size);
  }
});


test('batch results open automatically, explain observations and link to the measured element',async({page})=>{
  const {ui}=await setup(page);await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('#layoutBatchResults')).toBeFocused();
  await expect(ui.locator('#layoutBatchResults')).toBeInViewport();
  await expect(ui.locator('#layoutBatchOutcome')).toContainText('Batch finished: 5 of 5 checks');
  await expect(ui.locator('[data-layout-stage]')).toHaveCount(5);
  const portrait=ui.locator('[data-layout-stage="orientation-portrait"]');
  await expect(portrait.locator('.layout-stage-outcome')).toContainText('Review');
  await portrait.locator('details > summary').filter({hasText:'Locate'}).click();
  await portrait.getByRole('button',{name:'Locate Portrait layout observation 1',exact:true}).click();
  await expect(ui.locator('#overlay .highlight')).toHaveCount(1);
  await ui.getByRole('button',{name:'Expand sidebar',exact:true}).click();
  await ui.locator('[data-workspace="Test tools"]').click();await ui.locator('#toolSearch').fill('layout');
  await ui.locator('[data-open-tool="layout"]').click();await expect(ui.locator('#layoutBatchResults')).toBeFocused();
  await expect(ui.locator('#layoutResultsTitle')).toBeInViewport();
  await ui.locator('aside').screenshot({path:'test-results/layout-results.png'});
});

test('zero observations are visible and unavailable stages cannot look like successful checks',async({page})=>{
  const {ui}=await setup(page);
  await page.evaluate(()=>{
    accessLensChecks.reflow=async({profile,restore})=>{await restore();return {id:profile==='reflow'?'reflow':'orientation-'+profile,name:profile,criteria:['1.4.10'],recordedAt:new Date().toISOString(),finishedAt:new Date().toISOString(),status:profile==='landscape'?'limited':'completed-for-scope',reason:profile==='landscape'?'viewport-unavailable':'measured',observations:[],inspectedElements:10,truncated:false};};
    accessLensChecks.textSpacing=async({resizeText})=>({id:resizeText?'text-resize':'text-spacing',name:'Text test',criteria:[resizeText?'1.4.4':'1.4.12'],startedAt:new Date().toISOString(),finishedAt:new Date().toISOString(),status:'completed-for-scope',observations:[],overrideProblems:[],sampledElements:10,truncated:false});
  });
  await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('#layoutBatchResults')).toBeInViewport();
  await expect(ui.locator('#layoutBatchOutcome')).toContainText('Batch finished: 5 of 5 checks attempted. 4 complete, 1 limited');
  await expect(ui.locator('[data-layout-stage="landscape"]')).toHaveCount(0);
  await expect(ui.locator('[data-layout-stage="orientation-landscape"]')).toContainText('Limited measurement');
  await expect(ui.locator('#layoutBatchLimitReasons')).toContainText('The requested viewport was unavailable');
  await expect(ui.locator('[data-layout-stage="orientation-portrait"] .layout-stage-outcome')).toHaveText('No indicators found');
  await expect(ui.locator('[data-layout-scan-summary="orientation-portrait"]')).toContainText('No layout indicators found');
  await expect(ui.locator('#layoutBatchResults')).toContainText('does not establish a WCAG pass');
});

test('an interrupted rerun shows unrun stages instead of silently mixing in the previous batch',async({page})=>{
  const {ui}=await setup(page);await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('#layoutBatchOutcome')).toContainText('Batch finished');
  await page.evaluate(()=>{const reflow=accessLensChecks.reflow.bind(accessLensChecks);accessLensChecks.reflow=options=>reflow({...options,settle:async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))});});
  await ui.locator('#rerunLayoutBatch').click();await expect(ui.locator('#layoutBatchResults')).toBeFocused();
  await expect(ui.locator('#layoutBatchOutcome')).toContainText('Batch stopped: 1 of 5 checks attempted. 0 complete, 0 limited, 1 interrupted');
  await expect(ui.locator('[data-layout-stage="orientation-portrait"] .layout-stage-outcome')).toContainText('Interrupted');
  for(const id of ['orientation-landscape','reflow','text-resize','text-spacing'])await expect(ui.locator(`[data-layout-stage="${id}"] .layout-stage-outcome`)).toHaveText('Not run in this attempt');
  // The original successful stage evidence remains saved; it is simply not
  // presented as if it came from the interrupted attempt.
  const report=await page.evaluate(()=>savedReports.at(-1));
  expect(report.supplementalChecks.checks.find(c=>c.id==='text-resize').status).toBe('completed-for-scope');
});


test('long control labels do not create horizontal scrolling in the results panel',async({page})=>{
  const {ui}=await setup(page);await page.setViewportSize({width:320,height:800});
  await page.locator('#landscapeContent').evaluate(el=>{el.textContent='LongControlLabel'.repeat(30);});
  await ui.locator('#runLayoutBatch').click();await expect(ui.locator('#layoutBatchOutcome')).toContainText('Batch finished');
  const size=await ui.locator('.results').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
  expect(size.scroll).toBeLessThanOrEqual(size.width+1);
  await expect(ui.locator('#layoutBatchOutcome')).toContainText('not confirmed WCAG failures');
});


test('layout limits default to 100, accept larger per-stage budgets and retain every instance in grouped results and JSON',async({page})=>{
  const {ui}=await setup(page);
  await expect(ui.locator('#viewSelect option[value="Repeated components"]')).toHaveCount(0);
  await ui.locator('#layoutBatchConfig summary').click();
  for(const id of ['orientation-portrait','orientation-landscape','reflow','text-resize','text-spacing'])await expect(ui.locator(`#layout-${id}-observationLimit`)).toHaveValue('100');
  await page.evaluate(()=>{
    const list=document.createElement('div');list.id='cards';
    list.innerHTML=Array.from({length:150},(_,i)=>`<article><h2><a href="#">Card ${i}</a></h2><p style="width:1000px">${i===136?'Very long content '.repeat(50):'Short description'}</p></article>`).join('');document.querySelector('main').replaceChildren(list);
    const original=accessLensChecks.reflow.bind(accessLensChecks);
    accessLensChecks.reflow=options=>options.profile==='reflow'?original(options):Promise.resolve({id:'orientation-'+options.profile,name:options.profile,criteria:['1.3.4'],recordedAt:new Date().toISOString(),status:'completed-for-scope',observations:[]});
    accessLensChecks.textSpacing=async options=>({id:options.resizeText?'text-resize':'text-spacing',name:'text',criteria:[options.resizeText?'1.4.4':'1.4.12'],startedAt:new Date().toISOString(),finishedAt:new Date().toISOString(),status:'completed-for-scope',overrideProblems:[],limitations:[],observations:[],observationLimit:options.observationLimit,elementLimit:options.elementLimit});
  });
  await ui.locator('#layout-reflow-observationLimit').fill('250');
  await ui.locator('#layout-reflow-elementLimit').fill('0');
  await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('#layoutBatchResults')).toBeFocused();
  const stage=ui.locator('[data-layout-stage="reflow"]');
  await expect(stage).toContainText('Review 150 observation(s)');
  await expect(stage.locator('details details > summary')).toHaveCount(2);
  await expect(stage.locator('details details > summary').filter({hasText:'long'})).toContainText('1 observation(s)');
  await expect(stage.locator('[data-layout-observation]')).toHaveCount(150);
  await expect.poll(()=>page.evaluate(()=>savedReports.some(r=>r.supplementalChecks.checks.some(c=>c.id==='reflow'&&c.observationLimit===250)))).toBe(true);
  const stored=await page.evaluate(()=>savedReports.findLast(r=>r.supplementalChecks.checks.some(c=>c.id==='reflow'&&c.observationLimit===250)));
  const reflow=stored.supplementalChecks.checks.find(c=>c.id==='reflow');
  expect(reflow.observations).toHaveLength(150);expect(reflow.elementLimit).toBe(0);expect(reflow.truncated).toBe(false);
  expect(stored.supplementalChecks.checks.find(c=>c.id==='layout-components').observations).toHaveLength(150);
  await ui.locator('aside').screenshot({path:'test-results/layout-repeated-results.png'});
});

test('small and unlimited observation budgets apply to reflow and both text probes without a hidden 100 cap',async({page})=>{
  await setup(page);
  const result=await page.evaluate(async()=>{
    document.querySelector('main').innerHTML=Array.from({length:140},()=>'<p style="width:800px;height:20px;overflow:hidden;font-size:16px">Long text to clip after enlargement or spacing changes.</p>').join('');
    const run=observationLimit=>accessLensChecks.reflow({observationLimit,elementLimit:0,resize:async()=>layoutBridge({profile:'reflow'}),restore:async()=>layoutBridge({action:'end'}),settle:async()=>{}});
    const small=await run(2),large=await run(150),all=await run(0);
    const textSmall=await accessLensChecks.textSpacing({resizeText:true,observationLimit:2,elementLimit:0,settle:async()=>{}});
    const textAll=await accessLensChecks.textSpacing({resizeText:true,observationLimit:0,elementLimit:0,settle:async()=>{}});
    const spacing=await accessLensChecks.textSpacing({observationLimit:0,elementLimit:10,settle:async()=>{}});
    return {small,large,all,textSmall,textAll,spacing};
  });
  expect(result.small.observations).toHaveLength(2);expect(result.small.reason).toBe('observation-limit');
  expect(result.large.observations).toHaveLength(140);expect(result.large.truncated).toBe(false);
  expect(result.all.observations).toHaveLength(140);expect(result.all.truncated).toBe(false);
  expect(result.textSmall.observations).toHaveLength(2);expect(result.textSmall.truncated).toBe(true);
  expect(result.textAll.observations).toHaveLength(140);expect(result.textAll.truncated).toBe(false);
  expect(result.spacing.reason).toBe('element-limit');expect(result.spacing.sampledElements).toBeLessThanOrEqual(10);
});

test('invalid limits prevent a batch from starting instead of silently keeping a prior budget',async({page})=>{
  const {ui}=await setup(page);await ui.locator('#layoutBatchConfig summary').click();
  const previousSaves=await page.evaluate(()=>savedReports.length);
  await ui.locator('#layout-reflow-observationLimit').fill('-1');await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('#layout-reflow-observationLimit')).toBeFocused();
  expect(await page.evaluate(()=>savedReports.length)).toBe(previousSaves);
  await ui.locator('#layout-reflow-observationLimit').fill('1');await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('#layoutBatchResults')).toBeVisible();
});


test('saved layout preferences load into the existing batch and edits are sent back for future runs',async({page})=>{
  const {ui}=await setup(page,{reflow:{observationLimit:275,elementLimit:0}});
  await ui.locator('#layoutBatchConfig summary').click();
  await expect(ui.locator('#layout-reflow-observationLimit')).toHaveValue('275');
  await expect(ui.locator('#layout-reflow-elementLimit')).toHaveValue('0');
  await expect(ui.locator('#layout-text-spacing-observationLimit')).toHaveValue('100');
  await ui.locator('#layout-text-spacing-observationLimit').fill('350');
  await expect.poll(()=>page.evaluate(()=>layoutSavedLimits['text-spacing']?.observationLimit)).toBe(350);
  await ui.locator('aside').screenshot({path:'test-results/layout-limits.png'});
});


test('unlimited measurements explain non-budget limits and expose review recording at the top',async({page})=>{
  const {ui}=await setup(page);
  await page.evaluate(()=>{
    const original=accessLensChecks.textSpacing.bind(accessLensChecks);
    accessLensChecks.textSpacing=async options=>({...await original({...options,observationLimit:0,elementLimit:0}),status:'limited',truncated:false,reason:'style-overrides-unverified'});
  });
  await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('#layoutBatchLimitReasons')).toContainText('a larger limit will not fix this');
  await expect(ui.locator('#layoutBatchLimitReasons')).toContainText('Text at 200%');
  await expect(ui.locator('[data-layout-review]')).toHaveCount(4);
  await expect(ui.locator('#layoutBatchLimitReasons p').filter({hasText:'temporary text changes'})).toHaveCount(1);
  await expect(ui.locator('[data-layout-guide="1.4.4"]')).toContainText('200%');
  await expect(ui.locator('[data-layout-guide="1.4.12"]')).toContainText('0.12em');
  await expect(ui.locator('[data-layout-guide="1.4.12"]')).toContainText('leave the result Not tested');
  await ui.locator('[data-manual-decision="1.4.12"]').selectOption('fail');
  await ui.locator('[data-save-review="1.4.12"]').click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Additional checks');
  await expect.poll(()=>page.evaluate(()=>savedReports.some(report=>report.manualChecks?.['1.4.12']?.status==='fail'))).toBe(true);
});


test('collapsed manual review sections still show each automated outcome and retain recorded decisions',async({page})=>{
  const {ui}=await setup(page);
  await ui.locator('#runLayoutBatch').click();
  const orientation=ui.locator('[data-layout-guide="1.3.4"]');
  await expect(orientation.locator('[data-manual-status]')).toContainText('Manual review pending');
  await expect(orientation.locator('[data-layout-scan-summary="orientation-portrait"]')).toContainText('observation(s) need review');
  await expect(orientation.locator('[data-layout-scan-summary="orientation-landscape"]')).toContainText('observation(s) need review');
  await expect(orientation.locator('[data-layout-scan-summary="orientation-portrait"]')).toContainText('hidden after resizing');
  await expect(orientation.locator('[data-layout-scan-summary]')).toHaveCount(2);
  await expect(orientation.locator('.layout-instructions')).not.toHaveAttribute('open');
  await expect(orientation.locator('[data-layout-scan-summary="orientation-portrait"]')).toBeVisible();
  await orientation.locator('[data-manual-decision]').selectOption('fail');await orientation.locator('[data-save-review]').click();
  await expect.poll(()=>page.evaluate(()=>savedReports.some(report=>report.manualChecks?.['1.3.4']?.status==='fail'))).toBe(true);
  await ui.locator('#viewSelect').selectOption('Additional checks');
  await expect(ui.locator('[data-layout-guide="1.3.4"] [data-manual-status]')).toContainText('Manual review: Fail');
  await expect(ui.locator('[data-layout-scan-summary="orientation-portrait"]')).toContainText('observation(s) need review');
  await ui.locator('aside').screenshot({path:'test-results/layout-scan-and-review.png'});
});


test('one card per layout criterion keeps observations, decisions, progress and technical details together',async({page})=>{
  const {ui}=await setup(page);await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('.layout-review-card')).toHaveCount(4);
  const orientation=ui.locator('[data-layout-guide="1.3.4"]');
  await expect(orientation.locator('[data-layout-stage]')).toHaveCount(2);
  await expect(orientation.locator('.layout-technical[open]')).toHaveCount(0);
  await expect(ui.locator('#additionalTechnicalEvidence')).not.toHaveAttribute('open');
  await expect(ui.locator('#layoutReviewProgress')).toContainText('0 of 4');
  await ui.locator('#continueLayoutReview').click();
  await expect(orientation.locator('[data-manual-decision]')).toBeFocused();
  await orientation.locator('[data-manual-decision]').selectOption('fail');
  await orientation.locator('[data-save-review]').click();
  await expect(orientation.locator('[data-manual-status]')).toHaveText('Manual review: Fail');
  await expect(ui.locator('#layoutReviewProgress')).toContainText('1 of 4');
  await ui.locator('#continueLayoutReview').click();await expect(ui.locator('[data-manual-decision="1.4.10"]')).toBeFocused();
  await ui.locator('aside').screenshot({path:'test-results/layout-unified-cards.png'});
});

test('scan freshness is visible and changing page content requests a rescan without triggering one',async({page})=>{
  const {ui}=await setup(page);
  await expect(ui.locator('#scanFreshness')).toHaveAttribute('data-freshness','current');
  await page.locator('#flexible').evaluate(el=>el.textContent='Changed after scanning');
  await expect(ui.locator('#scanFreshness')).toContainText('Page changed — scan again');
  await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#scanFreshness')).toHaveAttribute('data-freshness','current');
});


test('inline review reports save failures in its own card and keeps evidence available for retry',async({page})=>{
  const {ui}=await setup(page);await ui.locator('#runLayoutBatch').click();
  const before=await page.evaluate(()=>structuredClone(savedReports.at(-1).results));
  await page.evaluate(()=>{const send=chrome.runtime.sendMessage;chrome.runtime.sendMessage=message=>message.type==='access-lens-save'?Promise.resolve({error:'Synthetic folder failure'}):send(message);});
  const card=ui.locator('[data-layout-guide="1.4.10"]');await card.locator('[data-manual-decision]').selectOption('pass');await card.locator('[data-save-review]').click();
  await expect(card.locator('.inline-review-status')).toContainText('saving failed');
  await expect(card.locator('[data-save-review]')).toBeEnabled();
  await expect(ui.locator('#viewSelect')).toHaveValue('Additional checks');
  await expect(ui.getByRole('button',{name:'Retry save',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>savedReports.at(-1).results)).toEqual(before);
});


test('an in-place manual pass never clears an existing automated failure for the same criterion',async({page})=>{
  const {ui}=await setup(page);
  await page.evaluate(()=>{const meta=document.createElement('meta');meta.name='viewport';meta.content='width=device-width,user-scalable=no';document.head.append(meta);});
  await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#runLayoutBatch').click();await expect(ui.locator('#layoutBatchResults')).toBeVisible();
  const card=ui.locator('[data-layout-guide="1.4.4"]');await card.locator('[data-manual-decision]').selectOption('pass');await card.locator('[data-save-review]').click();
  await expect(card.locator('.inline-review-status')).toHaveText('Review recorded.');
  const stored=await page.evaluate(()=>savedReports.at(-1));
  expect(stored.manualChecks['1.4.4'].status).toBe('pass');
  expect(stored.results.violations.some(rule=>rule.id==='meta-viewport')).toBe(true);
  expect(stored.wcagCoverage.criteria.find(item=>item.id==='1.4.4').status).toBe('fail');
  await expect(card.locator('.layout-known-failures')).toContainText('A manual Pass does not clear these findings');
  await card.getByRole('button',{name:'Review detected issues',exact:true}).click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Review');
  await expect(ui.locator('#reviewTask')).toHaveValue('issue:meta-viewport');
});

test('a route change without DOM changes visibly marks the prior scan as outdated',async({page})=>{
  const {ui}=await setup(page);await page.evaluate(()=>history.pushState({},'', '/different-view'));
  await expect(ui.locator('#scanFreshness')).toContainText('Page changed — scan again');
  await expect(ui.locator('#export')).toBeEnabled();
});
