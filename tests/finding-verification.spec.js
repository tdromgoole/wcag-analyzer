const {test,expect}=require('@playwright/test');const path=require('node:path');
async function download(page,ui){const pending=page.waitForEvent('download');await ui.locator('#export').click();let text='';for await(const chunk of await(await pending).createReadStream())text+=chunk;return JSON.parse(text);}
async function setup(page){
 await page.goto('http://127.0.0.1:4178');
 for(const file of [require.resolve('axe-core/axe.min.js'),...['inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
 await page.evaluate(async()=>{await accessLensSettings.write({rememberHistory:true});window.chrome={runtime:{id:'verification-test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
  if(message.type==='access-lens-history')return accessLensSettings.history(message.filename,message.next);
  if(message.type==='access-lens-save')return accessLensSettings.saveRecoverable(message.report,message.automatic,message.filename,undefined,false,message.decisionsChanged);
  if(message.type==='access-lens-attribution')return {attribution:null};
  if(message.type==='access-lens-sitemap')return {nodes:{}};return {};
 }}};});
 await page.addScriptTag({path:path.resolve('content.js')});
 const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();return ui;
}
test('a specific historical finding needs explicit confirmation, preserves withdrawal and cannot clear recurrence',async({page})=>{
 const ui=await setup(page),initial=await download(page,ui);
 await page.locator('img').evaluate(el=>el.alt='Synthetic mountain');await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
 await ui.locator('#viewSelect').selectOption('Manual');await ui.locator('[data-check="1.1.1"]').selectOption('pass');
 let report=await download(page,ui);expect(report.findingVerifications).toBeUndefined();
 await ui.locator('#viewSelect').selectOption('Changes');
 await ui.locator('[data-verify-finding="image-alt"]').click();await expect(ui.locator('#verificationHeading')).toBeFocused();
 report=await download(page,ui);const verified=report.findingVerifications[0];
 expect(verified).toMatchObject({sourceScanId:initial.scanId,verificationScanId:report.scanId,rule:'image-alt',status:'verified-fixed',attribution:null});
 expect(verified.findingId).toMatch(/^[a-f0-9]{64}$/);expect(report.manualChecks['1.1.1'].status).toBe('pass');
 await ui.locator('[data-withdraw-verification]').click();await expect(ui.locator('#verificationHeading')).toBeFocused();
 report=await download(page,ui);expect(report.findingVerifications[0]).toMatchObject({status:'withdrawn',verificationId:verified.verificationId});
 await ui.locator('[data-verify-finding="image-alt"]').click();await expect(ui.locator('#verificationHeading')).toBeFocused();
 await page.locator('img').evaluate(el=>el.removeAttribute('alt'));await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
 await expect(ui.locator('.results')).toContainText('A matching failure is detected now');
 report=await download(page,ui);expect(report.wcagCoverage.criteria.find(c=>c.id==='1.1.1').status).toBe('fail');
 const preserved=await page.evaluate(()=>accessLensSettings.preservedEvidence());
 const events=preserved.events.filter(event=>event.eventType==='finding-verification-evidence-preserved');
 expect(events.some(event=>event.status==='verified-fixed')).toBe(true);expect(events.some(event=>event.status==='withdrawn')).toBe(true);
 const restored=await page.evaluate(async()=>{const entries=Object.values(await accessLensSettings.retainedSnapshots());return accessLensSettings.history(entries[0].filename);});
 expect(restored.findingVerifications[0].findingId).toBe(verified.findingId);
});

test('finding verification validation and merging reject unsafe records and retain newest explicit decision',async({page})=>{
 await page.goto('http://127.0.0.1:4178');for(const file of ['export.js','workflow.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(file)});
 const result=await page.evaluate(async()=>{
  const now=Date.now(),sourceScanId=crypto.randomUUID(),target=['html:nth-child(1) > body:nth-child(2) > img:nth-child(1)'];
  const record={verificationId:crypto.randomUUID(),findingId:await accessLensWorkflow.findingId(sourceScanId,'image-alt',target),sourceScanId,sourceScannedAt:new Date(now-10000).toISOString(),verificationScanId:crypto.randomUUID(),rule:'image-alt',target,status:'verified-fixed',checkedAt:new Date(now-1000).toISOString(),attribution:null};
  const withdrawn={...record,status:'withdrawn',checkedAt:new Date(now).toISOString()};const rejected=[];
  for(const bad of [{...record,target:['#PRIVATE_ID']},{...record,note:'PRIVATE_TEXT'},{...record,verificationScanId:sourceScanId},{...record,findingId:'bad'}]){try{accessLensFindingVerifications([bad]);rejected.push(false);}catch{rejected.push(true);}}
  let unsafe=false;try{accessLensSettings.normalizeEvidence({findingVerifications:[{...record,sourceMetadata:'PRIVATE_SOURCE'}]});}catch{unsafe=true;}
  return {merged:accessLensWorkflow.mergeVerifications([withdrawn],[record]),rejected,unsafe};
 });expect(result.merged).toHaveLength(1);expect(result.merged[0].status).toBe('withdrawn');expect(result.rejected).toEqual([true,true,true,true]);expect(result.unsafe).toBe(true);
});

test('saved reporting exposes explicit historical confirmations separately from criterion decisions',async({page})=>{
 await page.goto('http://127.0.0.1:4178');for(const file of ['export.js','workflow.js','features.js'])await page.addScriptTag({path:path.resolve(file)});
 const result=await page.evaluate(async()=>{
  const sourceScanId=crypto.randomUUID(),scanId=crypto.randomUUID(),target=['html:nth-child(1) > body:nth-child(2) > img:nth-child(1)'],now=Date.now();
  const record={verificationId:crypto.randomUUID(),findingId:await accessLensWorkflow.findingId(sourceScanId,'image-alt',target),sourceScanId,sourceScannedAt:new Date(now-10000).toISOString(),verificationScanId:scanId,rule:'image-alt',target,status:'verified-fixed',checkedAt:new Date(now).toISOString(),attribution:null};
  const report={schemaVersion:'2.1',privacy:{mode:'content-free'},pagePath:location.origin+'/verified',scanId,scannedAt:new Date(now-1000).toISOString(),completeness:{status:'completed-for-scope'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},manualChecks:{},findingVerifications:[record]};
  const evidence=accessLensFeatures.reportEvidence(report,`access-lens-${'c'.repeat(64)}.json`),saved=accessLensFeatures.savedSiteReport([evidence],location.origin);
  return {saved,html:accessLensFeatures.siteReportHTML(saved)};
 });
 expect(result.saved.pages[0].states[0].findingVerifications[0].status).toBe('verified-fixed');
 expect(result.saved.summary.recordedReviewComplete).toBe(0);
 expect(result.html).toContain('Verified fixed by explicit auditor confirmation');expect(result.html).toContain('Historical auditor confirmations only');
});

test('older preserved findings remain selectable after later comparisons no longer contain them',async({page})=>{
 const ui=await setup(page),initial=await download(page,ui);
 await page.locator('img').evaluate(el=>el.alt='Synthetic mountain');await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
 await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
 let report=await download(page,ui);expect(report.comparison.noLongerDetected.some(item=>item.rule==='image-alt')).toBe(false);
 await ui.locator('#viewSelect').selectOption('Changes');await ui.locator('#loadHistoricalFindings').click();
 await expect(ui.locator('#historicalFindingsHeading')).toBeFocused();
 const old=ui.locator('[data-historical-finding]').filter({hasText:'image-alt'}).first();
 await expect(old).toContainText(initial.scannedAt);
 await old.locator('[data-verify-historical-finding]').click();await expect(ui.locator('#verificationHeading')).toBeFocused();
 report=await download(page,ui);expect(report.findingVerifications[0]).toMatchObject({sourceScanId:initial.scanId,rule:'image-alt',status:'verified-fixed'});
 expect(report.manualChecks['1.1.1']?.status).not.toBe('pass');
});

test('historical finding selection deduplicates snapshots, isolates page/state and discloses caps and unsupported sources',async({page})=>{
 await page.goto('http://127.0.0.1:4178');for(const file of ['export.js','workflow.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(file)});
 const result=await page.evaluate(async()=>{
  const at=new Date().toISOString(),scanId=crypto.randomUUID(),filename=`access-lens-${'a'.repeat(64)}.json`;
  const report={schemaVersion:'2.1',privacy:{mode:'content-free'},scanId,scannedAt:at,results:{violations:[{id:'image-alt',nodes:Array.from({length:101},(_,index)=>({target:[`img:nth-child(${index+1})`]}))}]}};
  const legacy={...report,scanId:undefined,scannedAt:new Date(Date.now()+1).toISOString()};
  const selected=await accessLensSettings.findingCandidates([report,structuredClone(report),legacy],100);
  await accessLensSettings.retainSnapshot(report,filename);
  await accessLensSettings.retainSnapshot({...report,scanId:crypto.randomUUID()},`access-lens-${'b'.repeat(64)}.json`);
  const history=await accessLensSettings.history(filename);
  return {selected,history};
 });
 expect(result.selected.findings).toHaveLength(100);expect(result.selected.limited).toBe(true);expect(result.selected.unsupportedSources).toBe(true);
 expect(new Set(result.selected.findings.map(item=>item.findingId)).size).toBe(100);
 expect(result.history.historicalFindings.findings).toHaveLength(100);
 expect(new Set(result.history.historicalFindings.findings.map(item=>item.sourceScanId)).size).toBe(1);
});
