const {test,expect}=require('@playwright/test');
const path=require('node:path');

test('first scan exposes reflow candidates without capturing text and keeps element navigation in the same test',async({page})=>{
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<!doctype html><html lang="en"><head><title>Structure fixture</title></head><body><main style="margin-left:420px"><h1>Layout</h1><div style="width:700px"><span>PRIVATE_USER_DATA</span></div><div style="width:650px">PRIVATE_OTHER_DATA</div></main></body></html>');
  const original=page.viewportSize();
  await page.exposeFunction('viewportBridge',async(action,profile)=>{await page.setViewportSize(action==='begin'?{width:profile==='reflow'?320:profile==='portrait'?600:900,height:800}:original);return action==='begin'?{token:'viewport-test'}:{ok:true};});
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  await page.evaluate(()=>{window.chrome={runtime:{id:'test',sendMessage:async message=>message.type==='access-lens-debugger-ready'?{ready:true}:message.type==='access-lens-reflow'?viewportBridge(message.action,message.profile):message.type==='access-lens-save'?{download:true}:{}}};});
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#viewSelect')).toHaveValue('Review');
  await expect(ui.locator('[data-page-rule-summary]')).toContainText(/Page-rule scan: \d+ rules reported separately/);
  await expect(ui.locator('#automaticCheckResults h3')).toContainText('groups');
  await expect(ui.locator('[data-automatic-status=completed]')).toContainText('Reflow at 320px');
  await expect(ui.locator('[data-automatic-status=limited] > summary')).toContainText('Limited');
  await expect(ui.locator('[data-automatic-status=interrupted] > summary')).toHaveText('Interrupted (0)');
  expect(page.viewportSize()).toEqual(original);
  await ui.locator('[data-queue="manual"]').click();
  await ui.locator('#reviewTask').selectOption('measurement:reflow');
  await expect(ui.locator('.review-card')).toContainText('Element structure');
  await expect(ui.locator('.review-card')).toContainText('Hidden at the tested size');
  await expect(ui.locator('.review-card')).not.toContainText('PRIVATE_');
  await expect(ui.locator('[data-manual-decision="1.4.10"]')).toBeVisible();
  await ui.getByRole('button',{name:'Next element',exact:true}).click();
  await expect(ui.locator('#reviewTask')).toHaveValue('measurement:reflow');
  await expect(ui.locator('#overlay .marker')).toHaveCount(0);
  await ui.locator('.review-card > details > summary').filter({hasText:'Developer details'}).click();
  await ui.getByRole('button',{name:'Open full evidence',exact:true}).click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Additional checks');
  await expect(ui.locator('.supplemental[data-check="reflow"]')).toHaveAttribute('open','');
  await expect(ui.locator('.element-detail')).not.toContainText('PRIVATE_');
  await expect(ui.locator('#overlay .marker')).toHaveCount(0);
  const card=ui.locator('.supplemental[data-check="reflow"]');
  await card.locator('button.node').last().click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Additional checks');
  await expect(card).toHaveAttribute('open','');
});

test('status accordions preserve every outcome and media absence is automatically N/A for the scanned state',async({page})=>{
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<!doctype html><html lang="en"><head><title>No media</title></head><body><main><h1>Review fixture</h1><p>No media fixture</p></main></body></html>');
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  await page.evaluate(()=>{
    const run=accessLensFeatures.runAutomaticChecks;
    accessLensFeatures.runAutomaticChecks=async function(...args){await run.apply(this,args);const tests=args[0].supplementalChecks.automaticRun.tests;tests.find(test=>test.id==='text-resize').status='limited';tests.find(test=>test.id==='keyboard').status='interrupted';};
  });
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#automaticCheckSummary > summary').click();
  for(const status of ['completed','limited','interrupted','unavailable']){
    const group=ui.locator(`[data-automatic-status="${status}"]`);await expect(group).not.toHaveAttribute('open','');
    await group.locator('summary').click();await expect(group).toHaveAttribute('open','');await expect(group.locator('[data-automatic-check]').first()).toBeVisible();
  }
  await expect(ui.locator('[data-automatic-status=limited] [data-automatic-check=text-resize]')).toHaveCount(1);
  await expect(ui.locator('[data-automatic-status=interrupted] [data-automatic-check=keyboard]')).toHaveCount(1);
  await ui.locator('[data-queue=untested]').click();
  await expect(ui.locator('#reviewTask option[value="criterion:1.2.2"]')).toHaveCount(0);
  await ui.locator('[data-queue=reviewed]').click();await ui.locator('#reviewTask').selectOption('criterion:1.2.2');
  await expect(ui.locator('.review-status')).toHaveText('Automatic N/A — scanned page state');
  await expect(ui.locator('.review-card')).toContainText('No audio or video was found in the scanned DOM');
  const pending=page.waitForEvent('download');await ui.locator('#export').click();
  let data='';for await(const chunk of await(await pending).createReadStream())data+=chunk;
  const report=JSON.parse(data);
  expect(report.manualChecks['1.2.2']).toBeUndefined();
  expect(report.wcagCoverage.criteria.find(item=>item.id==='1.2.2').status).toBe('not-applicable');
  expect(report.supplementalChecks.automaticApplicability[0].scope).toBe('observed-page-state');
  // Adding media invalidates the old applicability; the new scan must reassess it.
  await page.evaluate(()=>document.querySelector('main').insertAdjacentHTML('beforeend','<video controls></video>'));
  await expect(ui.locator('#scanFreshness')).toContainText('Page changed');
  await expect(ui.locator('#reviewTask option[value="criterion:1.2.2"]')).toHaveCount(0);
  await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('[data-queue=reviewed]').click();
  await expect(ui.locator('#reviewTask option[value="criterion:1.2.2"]')).toHaveCount(0);
  await ui.locator('[data-queue=manual]').click();
  await expect(ui.locator('#reviewTask option[value="criterion:1.2.2"]')).toHaveCount(1);

});
