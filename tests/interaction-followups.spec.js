const {test,expect}=require('@playwright/test');
const path=require('node:path');
async function setup(page){
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<!doctype html><html lang="en"><head><title>Follow-up fixture</title></head><body><main style="margin-left:420px"><h1>Follow-up fixture</h1><form><input id="field" required><button type="button" id="trigger">Reveal content</button><div id="status" role="status" hidden></div></form><section id="revealed" hidden><button type="button">New control</button></section></main></body></html>');
  await page.evaluate(()=>{document.querySelector('#trigger').onclick=()=>{document.querySelector('#field').setAttribute('aria-invalid','true');document.querySelector('#field').setAttribute('aria-describedby','status');const status=document.querySelector('#status');status.hidden=false;status.textContent='PRIVATE_STATUS_CONTENT';document.querySelector('#revealed').hidden=false;};});
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js','automation.js','dialog.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  await page.evaluate(()=>{window.saved=[];window.calls=[];window.rulePasses=0;window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};calls.push({type:message.type,action:message.action});if(message.type==='access-lens-save'){saved.push(accessLensSettings.normalizeEvidence(message.report));return {skipped:true};}return {};}}};const axePass=accessLensFeatures.runAxe;accessLensFeatures.runAxe=async function(...args){rulePasses++;return axePass.apply(this,args);};});
  await page.addScriptTag({path:path.resolve('content.js')});const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();return ui;
}

test('review keeps the active task above summaries and page-change notices compact',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  const ui=await setup(page);
  await expect(ui.locator('#scanMode')).toBeHidden();
  await expect(ui.locator('#scanFreshness')).toBeHidden();
  await expect(ui.locator('#automaticCheckSummary')).not.toHaveAttribute('open','');
  const card=await ui.locator('.review-card').boundingBox();
  expect(card.y).toBeLessThan(330);
  await page.evaluate(()=>document.querySelector('main').insertAdjacentHTML('beforeend','<p>Changed</p>'));
  await expect(ui.locator('#followupCheckQueue')).toBeVisible();
  const banner=await ui.locator('#followupCheckQueue').boundingBox();
  expect(banner.height).toBeLessThan(45);
  expect((await ui.locator('.review-card').boundingBox()).y).toBeLessThan(375);
  await ui.locator('aside').screenshot({path:'test-results/compact-review.png'});
});

test('user feedback is observed without reading text or values and revealed content is queued',async({page})=>{
  const ui=await setup(page);
  await page.locator('#field').fill('PRIVATE_TYPED_VALUE');await page.locator('#trigger').click();
  await expect(ui.locator('#followupCheckQueue')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>saved.some(report=>report.supplementalChecks.checks.some(check=>check.id==='form-feedback')))).toBe(true);
  const result=await page.evaluate(()=>{const report=saved.at(-1);return {report,check:report.supplementalChecks.checks.find(check=>check.id==='form-feedback')};});
  expect(result.check.observations.some(item=>item.measurements.phase==='invalid-field'&&item.measurements.descriptionReferenceResolved)).toBe(true);
  expect(result.check.observations.some(item=>item.measurements.phase==='content-update'&&item.measurements.liveRegionPresent)).toBe(true);
  expect(JSON.stringify(result)).not.toContain('PRIVATE_');
  expect(await page.locator('#field').inputValue()).toBe('PRIVATE_TYPED_VALUE');
  await ui.locator('[data-queue=manual]').click();await ui.locator('#reviewTask').selectOption('measurement:form-feedback');
  await expect(ui.locator('.review-status')).toContainText('Interaction observation');
  await ui.locator('#scanDetails > summary').click();await ui.locator('#scanMode').selectOption('background');await ui.locator('#scanChangedState').click();
  await expect(ui.locator('#export')).toBeEnabled();await expect(ui.locator('#followupCheckQueue')).toBeHidden();
  expect(await page.evaluate(()=>rulePasses)).toBe(2);
});

test('retrying one limited check preserves all other stage results and does not rerun page rules',async({page})=>{
  const ui=await setup(page);const before=await page.evaluate(()=>({report:saved.at(-1),passes:rulePasses}));
  await page.evaluate(()=>{calls=[];});
  await ui.locator('#automaticCheckSummary > summary').click();
  await ui.locator('[data-automatic-status=limited] > summary').click();
  await ui.locator('[data-retry-automatic=reflow]').click();
  await expect(ui.locator('#scan')).toBeEnabled();
  await expect.poll(()=>page.evaluate(()=>saved.length)).toBeGreaterThan(1);
  const after=await page.evaluate(()=>({report:saved.at(-1),passes:rulePasses,calls}));
  expect(after.passes).toBe(before.passes);expect(after.report.scanId).toBe(before.report.scanId);
  expect(after.report.supplementalChecks.automaticRun.tests.filter(test=>test.id!=='reflow')).toEqual(before.report.supplementalChecks.automaticRun.tests.filter(test=>test.id!=='reflow'));
  expect(after.report.supplementalChecks.automaticRun.tests).toHaveLength(16);
  expect(after.calls.filter(call=>call.type==='access-lens-reflow'&&call.action==='begin')).toHaveLength(1);
  expect(after.calls.some(call=>['access-lens-keyboard','access-lens-state-contrast','access-lens-browser-zoom'].includes(call.type))).toBe(false);
  await expect(ui.locator('#scanNotice')).toContainText('Reflow at 320px: limited.');
});

test('a retry on a changed page refreshes the scan instead of blocking the recheck',async({page})=>{
  const ui=await setup(page);
  const before=await page.evaluate(()=>({scanId:saved.at(-1).scanId,passes:rulePasses}));
  await page.evaluate(()=>document.querySelector('main').insertAdjacentHTML('beforeend','<p>New page state</p>'));
  await expect(ui.locator('#scanFreshness')).toContainText('Page changed');
  await ui.locator('#automaticCheckSummary > summary').click();
  await ui.locator('[data-automatic-status=limited] > summary').click();
  const retry=ui.locator('[data-retry-automatic=reflow]');
  await expect(retry).toHaveText('Scan changed state and recheck');
  await retry.click();
  await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#scanFreshness')).toHaveAttribute('data-freshness','current');
  const after=await page.evaluate(()=>({report:saved.at(-1),passes:rulePasses}));
  expect(after.passes).toBe(before.passes+1);
  expect(after.report.scanId).not.toBe(before.scanId);
  expect(after.report.supplementalChecks.automaticRun.tests).toHaveLength(16);
});

test('follow-up observation can be paused and background mode queues dialogs without sending input',async({page})=>{
  const ui=await setup(page);await ui.locator('#scanDetails > summary').click();await ui.locator('#scanMode').selectOption('background');
  await page.evaluate(()=>{const dialog=document.createElement('div');dialog.id='modal';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.innerHTML='<button>Close dialog</button>';document.querySelector('main').append(dialog);});
  await expect(ui.locator('#testQueuedDialog')).toBeVisible();
  expect(await page.evaluate(()=>calls.some(call=>call.type==='access-lens-dialog'))).toBe(false);
  await ui.locator('#followupEnabled').uncheck();
  await expect(ui.locator('#followupCheckQueue')).toBeHidden();
  const count=await page.evaluate(()=>saved.length);await page.locator('#trigger').click();
  await expect(ui.locator('#followupCheckQueue')).toBeHidden();expect(await page.evaluate(()=>saved.length)).toBe(count);
});

test('automatic feedback evidence never reads textContent or input values',async({page})=>{
  await page.goto('http://127.0.0.1:4178');await page.setContent('<main><input id="field" required aria-invalid="true" aria-describedby="message"><div id="message" role="status" hidden>PRIVATE_MESSAGE</div></main>');
  await page.addScriptTag({path:path.resolve('checks.js')});
  const evidence=await page.evaluate(()=>{
    const text=Object.getOwnPropertyDescriptor(Node.prototype,'textContent'),value=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
    try{
      Object.defineProperty(Node.prototype,'textContent',{...text,get(){throw new Error('Text must not be read');}});
      Object.defineProperty(HTMLInputElement.prototype,'value',{...value,get(){throw new Error('Value must not be read');}});
      const before=accessLensChecks.feedbackStructure(),message=document.querySelector('#message');message.hidden=false;
      const result=accessLensChecks.feedbackStructureEvidence(before,new Set([message,document.querySelector('#field')]));
      return {observations:result.observations,truncated:result.truncated};
    }finally{Object.defineProperty(Node.prototype,'textContent',text);Object.defineProperty(HTMLInputElement.prototype,'value',value);}
  });
  expect(evidence.observations.some(item=>item.measurements.phase==='invalid-field')).toBe(true);
  expect(evidence.observations.some(item=>item.measurements.newlyVisible&&item.measurements.liveRegionPresent)).toBe(true);
  expect(JSON.stringify(evidence)).not.toContain('PRIVATE_MESSAGE');
});

test('feedback in an open shadow root added after the scan is observed structurally',async({page})=>{
  const ui=await setup(page);
  await page.evaluate(()=>{const host=document.createElement('section');host.id='new-shadow';host.attachShadow({mode:'open'}).innerHTML='<div role="status" id="shadow-status" hidden></div>';document.querySelector('main').append(host);});
  await expect(ui.locator('#followupCheckQueue')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>saved.length)).toBeGreaterThan(1);
  await page.evaluate(()=>{const status=document.querySelector('#new-shadow').shadowRoot.querySelector('#shadow-status');status.hidden=false;status.textContent='PRIVATE_SHADOW_UPDATE';});
  await expect.poll(()=>page.evaluate(()=>saved.at(-1).supplementalChecks.checks.find(check=>check.id==='form-feedback')?.observations.some(item=>item.target.length>1&&item.measurements.liveRegionPresent))).toBe(true);
  expect(await page.evaluate(()=>JSON.stringify(saved.at(-1)))).not.toContain('PRIVATE_SHADOW_UPDATE');
});
