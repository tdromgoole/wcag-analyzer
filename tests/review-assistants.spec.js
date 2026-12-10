const {test,expect}=require('@playwright/test');
const path=require('node:path');
const ids=['scope-pages','scope-processes','scope-support','scope-interference','scope-set','1.3.3','2.1.4','2.4.6','2.5.4'];
const files=['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js','automation.js'];
async function load(page){
 await page.goto('http://127.0.0.1:4178');
 await page.setContent('<!doctype html><html lang="en"><head><title>Review helper fixture</title></head><body><main style="margin-left:420px"><h1>PRIVATE_HEADING</h1><h3>PRIVATE_SUBHEADING</h3><p>PRIVATE_INSTRUCTION</p><label for="field">PRIVATE_LABEL</label><input id="field" value="PRIVATE_VALUE"><button id="action" aria-keyshortcuts="q" accesskey="r">PRIVATE_ACTION</button><details><summary>Expand</summary><p>Hidden instruction</p></details><div id="status" role="status"></div></main></body></html>');
 for(const file of [require.resolve('axe-core/axe.min.js'),...files.map(file=>path.resolve(file))])await page.addScriptTag({path:file});
 await page.evaluate(()=>{window.saved=[];window.messages=[];window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
  messages.push({type:message.type,action:message.action});
  if(message.type==='access-lens-save'){saved.push(accessLensSettings.normalizeEvidence(message.report));return {skipped:true};}
  if(message.type==='access-lens-control-discovery'&&message.action==='inventory')return {inventory:{status:'completed-for-scope',keyboardListenerCount:2,motionListenerCount:1,orientationListenerCount:1}};
  if(message.type==='access-lens-journey')return {journey:{active:false,steps:[{action:'manual-click'},{action:'scan'}]}};
  if(message.type==='access-lens-sitemap')return {nodes:{}};
  return {};
 }}};});
 await page.addScriptTag({path:path.resolve('content.js')});const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();return ui;
}
async function open(ui,id){await ui.locator('[data-workspace="Test tools"]').click();await ui.locator(`[data-open-tool="review-${id}"]`).click();await expect(ui.locator(`[data-review-assistant="${id}"]`)).toBeVisible();}

test('all nine review tools collect evidence in place without approving criteria or storing page text',async({page})=>{
 const ui=await load(page);
 for(const id of ids){
  await open(ui,id);await ui.locator(`[data-collect-review-assist="${id}"]`).click();
  await expect(ui.locator(`[data-review-assist-summary="${id}"]`)).toBeVisible();
  await expect(ui.locator(`[data-review-assistant="${id}"]`)).toBeVisible();
  if(id.startsWith('scope-'))await expect(ui.locator('[data-queue=manual]')).toHaveAttribute('aria-pressed','true');
 }
 const reports=await page.evaluate(()=>saved),last=reports.at(-1);
 for(const id of ids){expect(last.supplementalChecks.checks.some(check=>check.id==='review-helper-'+id)).toBe(true);expect(last.manualChecks[id]?.status).not.toBe('pass');}
 expect(JSON.stringify(last)).not.toContain('PRIVATE_');
 await open(ui,'2.4.6');
 await ui.locator('[data-review-assist-target="2.4.6"]').selectOption('1');
 await ui.locator('[data-locate-review-assist="2.4.6"]').click();
 await expect(ui.locator('#viewSelect')).toHaveValue('Review');
 await expect(ui.locator('.element-detail')).not.toContainText('PRIVATE_');
});

test('browser and AT matrix upserts observed combinations without claiming support approval',async({page})=>{
 const ui=await load(page);await open(ui,'scope-support');
 await ui.getByLabel('Browser',{exact:true}).selectOption('Edge');await ui.getByLabel('Assistive technology',{exact:true}).selectOption('NVDA');await ui.getByLabel('Observed result',{exact:true}).selectOption('Works in tested tasks');
 await ui.locator('[data-record-support-combination="scope-support"]').click();
 await expect(ui.locator('[data-support-matrix]')).toContainText('NVDA');await expect(ui.locator('[data-support-matrix]')).toContainText('Works in tested tasks');
 await ui.getByLabel('Observed result',{exact:true}).selectOption('Issue observed');await ui.locator('[data-record-support-combination="scope-support"]').click();
 await expect(ui.locator('[data-support-matrix]')).toContainText('Issue observed');await expect(ui.locator('[data-support-matrix] tr')).toHaveCount(2);
 const result=await page.evaluate(()=>{const report=saved.at(-1),check=report.supplementalChecks.checks.find(check=>check.id==='review-helper-scope-support');const invalid=structuredClone(report);invalid.supplementalChecks.checks.find(item=>item.id===check.id).observations.find(item=>item.measurements.phase==='support-result').measurements.browserFamily='PRIVATE_BROWSER';let rejected=false;try{accessLensSettings.normalizeEvidence(invalid);}catch{rejected=true;}return {rows:check.observations.filter(item=>item.measurements.phase==='support-result'),decision:report.manualChecks['scope-support'],rejected};});
 expect(result.rows).toHaveLength(1);expect(result.decision?.status).not.toBe('pass');expect(result.rejected).toBe(true);
 await page.setViewportSize({width:320,height:700});await expect(ui.locator('[data-support-matrix]')).toBeVisible();
 const overflow=await ui.locator('[data-review-assistant="scope-support"]').evaluate(element=>element.scrollWidth>element.clientWidth+1);expect(overflow).toBe(false);
 await ui.locator('[data-support-matrix]').scrollIntoViewIfNeeded();await ui.locator('aside').screenshot({path:'test-results/review-assistant-matrix.png'});
});

test('shortcut observation counts effects but ignores editable typing and never stores characters',async({page})=>{
 const ui=await load(page);await open(ui,'2.1.4');
 await page.evaluate(()=>{document.addEventListener('keydown',event=>{if(event.target.matches('input,textarea'))return;if(event.key==='q'){event.preventDefault();document.querySelector('#status').setAttribute('data-updated','true');document.querySelector('#action').focus();}});});
 await ui.locator('[data-watch-review-shortcuts="2.1.4"]').click();await expect(ui.locator('#shortcutObservationNotice')).toBeVisible();
 await page.locator('h1').click();await page.keyboard.press('q');
 await page.locator('#field').fill('PRIVATE_TYPED_DATA');await page.locator('#field').press('q');
 await ui.getByRole('button',{name:'Finish shortcut observation',exact:true}).click();
 await expect(ui.locator('[data-shortcut-observation-result]')).toContainText('Character-key events outside editable fields: 1');
 const result=await page.evaluate(()=>saved.at(-1).supplementalChecks.checks.find(check=>check.id==='review-helper-2.1.4'));
 expect(result.observations.find(item=>item.measurements.phase==='shortcut-observation').measurements.preventedCharacterEvents).toBe(1);
 expect(JSON.stringify(result)).not.toContain('PRIVATE_');expect(result.observations.every(item=>!Object.hasOwn(item.measurements,'key'))).toBe(true);
});

test('review assistants can inventory structure without reading textContent or input values',async({page})=>{
 await page.goto('http://127.0.0.1:4178');await page.setContent('<main><h1>PRIVATE_HEADING</h1><h3>PRIVATE_HEADING_2</h3><label for="field">PRIVATE_LABEL</label><input id="field" value="PRIVATE_VALUE"><p>PRIVATE_INSTRUCTION</p><button aria-keyshortcuts="q">PRIVATE_BUTTON</button></main>');
 for(const file of files.map(file=>path.resolve(file)))await page.addScriptTag({path:file});
 const result=await page.evaluate(ids=>{
  const text=Object.getOwnPropertyDescriptor(Node.prototype,'textContent'),value=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  try{
   Object.defineProperty(Node.prototype,'textContent',{...text,get(){throw new Error('Text read');}});Object.defineProperty(HTMLInputElement.prototype,'value',{...value,get(){throw new Error('Value read');}});
   const report={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:new Date().toISOString(),pagePath:location.href,privacy:{mode:'content-free'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:{checks:[]}};
   for(const id of ids)report.supplementalChecks.checks.push(accessLensChecks.reviewAssistant(id,{report}));
   return accessLensSettings.normalizeEvidence(report);
  }finally{Object.defineProperty(Node.prototype,'textContent',text);Object.defineProperty(HTMLInputElement.prototype,'value',value);}
 },ids);
 expect(result.supplementalChecks.checks).toHaveLength(9);expect(JSON.stringify(result)).not.toContain('PRIVATE_');
 expect(result.supplementalChecks.checks.find(check=>check.id==='review-helper-2.4.6').observations.some(item=>item.measurements.headingLevelJump)).toBe(true);
});

test('same-scan recovery preserves helper evidence and merges matrix combinations by their observation time',async({page})=>{
 const ui=await load(page);await open(ui,'scope-support');await ui.getByLabel('Observed result',{exact:true}).selectOption('Works in tested tasks');await ui.locator('[data-record-support-combination="scope-support"]').click();await expect(ui.locator('[data-support-matrix]')).toBeVisible();
 const result=await page.evaluate(()=>{
  const base=saved.at(-1),current=structuredClone(base),previous=structuredClone(base),id='review-helper-scope-support';
  const row=current.supplementalChecks.checks.find(check=>check.id===id).observations.find(item=>item.measurements.phase==='support-result');
  const time=Date.parse(row.measurements.observedAt),at=offset=>new Date(time+offset).toISOString();
  row.measurements.observedAt=at(2);row.measurements.reviewOutcome='Issue observed';
  const old=previous.supplementalChecks.checks.find(check=>check.id===id);old.finishedAt=at(10);
  old.observations.push({target:['html:nth-child(1)'],measurements:{phase:'support-result',browserFamily:'Edge',assistiveTechnology:'NVDA',reviewOutcome:'Works in tested tasks',observedAt:at(3)}});
  accessLensSettings.mergeSameScanEvidence(current,previous,7);accessLensSettings.normalizeEvidence(current);
  const merged=current.supplementalChecks.checks.find(check=>check.id===id).observations.filter(item=>item.measurements.phase==='support-result');
  const stale=structuredClone(base);stale.supplementalChecks.checks=stale.supplementalChecks.checks.filter(check=>check.id!==id);accessLensSettings.mergeSameScanEvidence(stale,current,7);
  let rejected=false;const bad=structuredClone(current);bad.supplementalChecks.checks.find(check=>check.id===id).scanId=crypto.randomUUID();try{accessLensSettings.normalizeEvidence(bad);}catch{rejected=true;}
  return {merged,preserved:stale.supplementalChecks.checks.find(check=>check.id===id),rejected};
 });
 expect(result.merged).toHaveLength(2);expect(result.merged.find(item=>item.measurements.browserFamily==='Chrome').measurements.reviewOutcome).toBe('Issue observed');expect(result.merged.some(item=>item.measurements.browserFamily==='Edge'&&item.measurements.assistiveTechnology==='NVDA')).toBe(true);expect(result.preserved).toBeDefined();expect(result.rejected).toBe(true);
});
