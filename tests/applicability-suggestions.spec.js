const { test, expect } = require('@playwright/test');
const path = require('node:path');
async function scripts(page, files) { for (const file of files) await page.addScriptTag({ path: path.resolve(file) }); }

test('media absence is automatic N/A while present media, conflicting failures and incomplete samples remain reviewable', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await scripts(page, ['checks.js', 'export.js', 'workflow.js']);
  const result = await page.evaluate(() => {
    const snapshot = accessLensChecks.snapshot(), report = { scannedAt: new Date().toISOString(), results: {}, supplementalChecks: snapshot };
    const initial = accessLensWorkflow.coverage(report).criteria.find(item => item.id === '1.2.2');
    report.results.violations = [{ id: 'video-caption', tags: ['wcag122'], nodes: [] }];
    const failing = accessLensWorkflow.coverage(report).criteria.find(item => item.id === '1.2.2');
    const suppressed = [];
    for (const tag of ['video', 'audio', 'iframe', 'canvas', 'synthetic-widget']) {
      const element = document.createElement(tag); document.body.append(element);
      suppressed.push(accessLensChecks.snapshot().applicabilitySuggestions.length === 0); element.remove();
    }
    const host = document.createElement('div'); document.body.append(host); host.attachShadow({ mode: 'open' }).innerHTML = '<video></video>';
    suppressed.push(accessLensChecks.snapshot().applicabilitySuggestions.length === 0); host.remove();
    const original = accessLensChecks.elements; accessLensChecks.elements = () => ({ elements: [], truncated: true });
    suppressed.push(accessLensChecks.snapshot().applicabilitySuggestions.length === 0); accessLensChecks.elements = original;
    return { initial, failing, suppressed };
  });
  expect(result.initial.automaticApplicability.scope).toBe('observed-page-state');
  expect(result.initial.status).toBe('not-applicable');
  expect(result.initial.manual.status).toBe('not-tested');
  expect(result.failing.status).toBe('fail'); expect(result.failing.applicabilitySuggestion).toBeUndefined();
  expect(result.suppressed).toEqual(Array(7).fill(true));
});

test('automatic media N/A survives normalization and saving without a fabricated reviewer decision', async ({page}) => {
  await page.goto('http://127.0.0.1:4178');
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  await scripts(page,['export.js','save-settings.js','workflow.js','features.js','recovery.js','checks.js','inspection.js','content.js']);
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('[data-queue=reviewed]').click();await ui.locator('#reviewTask').selectOption('criterion:1.2.2');
  await expect(ui.locator('.review-status')).toContainText('Automatic N/A');
  const event=page.waitForEvent('download');await ui.locator('#export').click();
  let text='';for await(const chunk of await(await event).createReadStream())text+=chunk;
  const report=JSON.parse(text);
  const observed=await page.evaluate(async report=>{
    const normalized=accessLensSettings.normalizeEvidence(report);
    const filename=await accessLensFilename(location.href,report.pageState.key);
    await accessLensSettings.retainSnapshot(normalized,filename);
    return {normalized,history:await accessLensSettings.history(filename),coverage:accessLensWorkflow.coverage(normalized)};
  },report);
  expect(observed.normalized.supplementalChecks.automaticApplicability[0].source).toBe('automatic-dom-scan');
  expect(observed.coverage.criteria.find(item=>item.id==='1.2.2').status).toBe('not-applicable');
  expect(observed.history.checklist?.['1.2.2']).toBeUndefined();
  expect(report.manualChecks['1.2.2']).toBeUndefined();
});

test('input-purpose N/A uses the scanned DOM and rejects present fields, embedded content and incomplete sampling',async({page})=>{
 await page.goto('http://127.0.0.1:4178');await scripts(page,['checks.js','export.js','workflow.js']);
 const result=await page.evaluate(()=>{
  const absent=()=>accessLensChecks.snapshot().automaticApplicability.some(item=>item.reasonCode==='no-input-fields-in-scanned-dom');
  const snapshot=accessLensChecks.snapshot(),report={scannedAt:new Date().toISOString(),results:{},supplementalChecks:snapshot};
  const initial=accessLensWorkflow.coverage(report).criteria.find(item=>item.id==='1.3.5'),suppressed=[];
  for(const html of ['<input type="text">','<input hidden>','<select></select>','<textarea></textarea>','<div contenteditable></div>','<div role="textbox"></div>','<iframe></iframe>']){
   const wrapper=document.createElement('div');wrapper.innerHTML=html;document.body.append(wrapper);suppressed.push(!absent());wrapper.remove();
  }
  const host=document.createElement('div');document.body.append(host);host.attachShadow({mode:'open'}).innerHTML='<input>';suppressed.push(!absent());host.remove();
  const elements=accessLensChecks.elements;accessLensChecks.elements=()=>({elements:[],truncated:true});suppressed.push(!absent());accessLensChecks.elements=elements;
  report.results.violations=[{id:'autocomplete-valid',tags:['wcag135'],nodes:[]}];const failed=accessLensWorkflow.coverage(report).criteria.find(item=>item.id==='1.3.5');
  let rejected=false;try{accessLensAutomaticApplicability([...snapshot.automaticApplicability,snapshot.automaticApplicability[0]]);}catch{rejected=true;}
  return {initial,suppressed,failed,rejected};
 });
 expect(result.initial.status).toBe('not-applicable');expect(result.initial.manual.status).toBe('not-tested');
 expect(result.suppressed).toEqual(Array(9).fill(true));expect(result.failed.status).toBe('fail');expect(result.rejected).toBe(true);
});

test('input-purpose automatic N/A survives compact storage and is reassessed when a field is added',async({page})=>{
 await page.goto('http://127.0.0.1:4178');await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 await scripts(page,['export.js','save-settings.js','workflow.js','features.js','recovery.js','compact-evidence.js','checks.js','inspection.js','content.js']);
 const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
 await ui.locator('[data-queue=reviewed]').click();await ui.locator('#reviewTask').selectOption('criterion:1.3.5');
 await expect(ui.locator('.review-card')).toContainText('No input fields were found');
 const pending=page.waitForEvent('download');await ui.locator('#export').click();let text='';for await(const chunk of await(await pending).createReadStream())text+=chunk;const report=JSON.parse(text);
 const restored=await page.evaluate(async report=>{const normalized=accessLensSettings.normalizeEvidence(report);await accessLensSettings.retainSnapshot(normalized,await accessLensFilename(location.href,report.pageState.key));const compact=await accessLensSettings.compactEvidence();const entries=await accessLensSettings.expandCompactBundle(compact);return accessLensWorkflow.coverage(entries[0].report).criteria.find(item=>item.id==='1.3.5');},report);
 expect(restored.status).toBe('not-applicable');expect(restored.manual.status).toBe('not-tested');
 await page.locator('main').evaluate(el=>{const input=document.createElement('input');input.type='email';el.append(input);});await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
 await ui.locator('[data-queue=reviewed]').click();await expect(ui.locator('#reviewTask option[value="criterion:1.3.5"]')).toHaveCount(0);
 await ui.locator('[data-queue=manual]').click();await expect(ui.locator('#reviewTask option[value="criterion:1.3.5"]')).toHaveCount(1);
});

test('applicability confirmations remain bound to their supporting scan regardless of review timestamp',async({page})=>{
 await page.goto('http://127.0.0.1:4178');await scripts(page,['workflow.js']);
 const result=await page.evaluate(()=>{
  const now=Date.now(),scanId=crypto.randomUUID(),oldScan=crypto.randomUUID(),outcomes=[];
  for(const [id,suggestionId]of [['1.2.2','native-media-absence'],['1.3.5','input-absence']]){
   const manual={status:'not-applicable',checkedAt:new Date(now+60000).toISOString(),applicabilityDecision:{suggestionId,reasonCode:'auditor-confirmed-not-applicable',scanId:oldScan}};
   const report={scanId,scannedAt:new Date(now-1000).toISOString(),completeness:{status:'completed-for-scope'},results:{},manualChecks:{[id]:manual}};
   const get=()=>accessLensWorkflow.coverage(report).criteria.find(criterion=>criterion.id===id).status;
   const prior=get();manual.applicabilityDecision.scanId=scanId;const current=get();delete manual.applicabilityDecision;const legacy=get();outcomes.push({prior,current,legacy});
  }
  const malformed={scanId,scannedAt:new Date().toISOString(),results:{},supplementalChecks:{checks:[],applicabilitySuggestions:[null,{id:'input-absence',criteria:['1.3.5'],reasonCode:'no-input-fields-observed',requiresAuditorConfirmation:true,scope:'unknown'}]}};
  return {outcomes,malformed:accessLensWorkflow.coverage(malformed).criteria.find(item=>item.id==='1.3.5').applicabilitySuggestion};
 });
 expect(result.outcomes).toEqual(Array(2).fill({prior:'needs-revalidation',current:'not-applicable',legacy:'not-applicable'}));expect(result.malformed).toBeUndefined();
});
