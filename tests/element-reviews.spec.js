const {test,expect}=require('@playwright/test');
const path=require('node:path');
const files=names=>names.map(name=>path.resolve(name));
async function download(page,ui){const pending=page.waitForEvent('download');await ui.locator('#export').click();let text='';for await(const chunk of await(await pending).createReadStream())text+=chunk;return JSON.parse(text);}

test('optional element reviews preserve attribution/history, block failures and never approve a criterion',async({page})=>{
 await page.goto('http://127.0.0.1:4178');
 for(const file of [require.resolve('axe-core/axe.min.js'),...files(['inspection.js','export.js','workflow.js','features.js','checks.js','save-settings.js','recovery.js'])])await page.addScriptTag({path:file});
 await page.evaluate(()=>{window.elementAuditor=null;window.chrome={runtime:{id:'test-extension',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
  if(message.type==='access-lens-history')return accessLensSettings.history(message.filename,message.next);
  if(message.type==='access-lens-save')return accessLensSettings.saveRecoverable(message.report,message.automatic,message.filename,undefined,false,message.decisionsChanged);
  if(message.type==='access-lens-attribution')return {attribution:window.elementAuditor};
  if(message.type==='access-lens-sitemap')return {nodes:{}};
  return {};
 }}};});
 await page.addScriptTag({path:path.resolve('content.js')});
 const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
 await ui.locator('#viewSelect').selectOption('Manual');
 const details=ui.locator('[data-element-criterion="2.1.1"]');await details.locator('summary').click();
 const decision=details.locator('[data-element-review="2.1.1"]').first();
 await decision.selectOption('pass');await expect(decision).toBeEnabled();
 let report=await download(page,ui);
 expect(report.manualChecks['2.1.1'].status).toBe('not-tested');
 expect(report.wcagCoverage.criteria.find(c=>c.id==='2.1.1').status).toBe('needs-review');
 const first=report.manualChecks['2.1.1'].elementReviews[0];
 expect(first.attribution).toBeNull();expect(first.scanId).toBe(report.scanId);
 await page.evaluate(()=>{window.elementAuditor={auditorId:crypto.randomUUID(),firstName:'Synthetic',lastName:'Auditor',identityType:'self-declared',authenticated:false};});
 await decision.selectOption('fail');await expect(decision).toBeEnabled();
 await ui.locator('[data-check="2.1.1"]').selectOption('pass');
 await expect(ui.locator('.criterion-evidence[data-criterion="2.1.1"]')).toContainText(/^fail ·/);
 report=await download(page,ui);expect(report.manualChecks['2.1.1'].elementReviews[0].reviewId).toBe(first.reviewId);
 await expect.poll(()=>page.evaluate(async()=> (await accessLensSettings.preservedEvidence()).events.filter(event=>event.eventType==='element-review-evidence-preserved').length)).toBeGreaterThanOrEqual(2);
 const restored=await page.evaluate(async()=>{const snapshots=Object.values(await accessLensSettings.retainedSnapshots());const last=snapshots.sort((a,b)=>Date.parse(b.recordedAt)-Date.parse(a.recordedAt))[0];return accessLensSettings.history(last.filename);});
 expect(restored.checklist['2.1.1'].elementReviews[0].status).toBe('fail');
 expect(restored.checklist['2.1.1'].elementReviews[0].attribution.firstName).toBe('Synthetic');
 await decision.selectOption('pass');await expect(decision).toBeEnabled();
 // Active first-run evidence needs a page-scope review before criterion approval.
 await expect(ui.locator('.criterion-evidence[data-criterion="2.1.1"]')).toContainText(/^scope-limited ·/);
 await ui.locator('[data-check="scope-pages"]').selectOption('pass');
 await expect(ui.locator('.criterion-evidence[data-criterion="2.1.1"]')).toContainText(/^pass ·/);
 await decision.selectOption('not-tested');await expect(decision).toBeEnabled();
 await expect(ui.locator('.criterion-evidence[data-criterion="2.1.1"]')).toContainText(/^needs-review ·/);
});

test('element review validation rejects content and merges by scan/target independently of criterion dates',async({page})=>{
 await page.goto('http://127.0.0.1:4178');
 for(const file of files(['export.js','workflow.js','save-settings.js','recovery.js']))await page.addScriptTag({path:file});
 const result=await page.evaluate(()=>{
  const now=Date.now(),at=n=>new Date(now+n).toISOString();
  const review={reviewId:crypto.randomUUID(),scanId:crypto.randomUUID(),target:['html:nth-child(1) > body:nth-child(2) > button:nth-child(1)'],status:'fail',checkedAt:at(-1000),attribution:null};
  const first={status:'pass',checkedAt:at(-5000),elementReviews:[review]};
  const second={status:'not-tested',checkedAt:at(-10000),elementReviews:[{...review,status:'pass',checkedAt:at(0)}]};
  const merged=accessLensWorkflow.mergeReview(first,second);
  const rejected=[];
  for(const invalid of [{...review,target:['#PRIVATE_ID']},{...review,text:'PRIVATE_TEXT'},{...review,attribution:{authenticated:true}},{...review,scanId:'old'}]){try{accessLensElementReviews([invalid]);rejected.push(false);}catch{rejected.push(true);}}
  let unsafe=false;try{accessLensSettings.normalizeEvidence({manualChecks:{'2.1.1':{...first,elementReviews:[{...review,html:'PRIVATE_HTML'}]}}});}catch{unsafe=true;}
  const report={scanId:review.scanId,scannedAt:at(-6000),completeness:{status:'completed-for-scope'},results:{},manualChecks:{'2.1.1':first}};
  const failed=accessLensWorkflow.coverage(report).criteria.find(c=>c.id==='2.1.1').status;
  report.scanId=crypto.randomUUID();report.scannedAt=at(-100);const stale=accessLensWorkflow.coverage(report).criteria.find(c=>c.id==='2.1.1').status;
  return {merged,rejected,unsafe,failed,stale};
 });
 expect(result.merged.status).toBe('pass');expect(result.merged.elementReviews[0].status).toBe('pass');
 expect(result.rejected).toEqual([true,true,true,true]);expect(result.unsafe).toBe(true);
 expect(result.failed).toBe('fail');expect(result.stale).toBe('needs-revalidation');
});

test('a new element decision on an older scan remains queued when a newer saved scan exists',async({page})=>{
 await page.goto('http://127.0.0.1:4178');
 for(const file of files(['export.js','workflow.js','features.js','save-settings.js','recovery.js']))await page.addScriptTag({path:file});
 const result=await page.evaluate(async()=>{
  const base=Date.now()-10000,at=n=>new Date(base+n).toISOString(),filename=`access-lens-${'a'.repeat(64)}.json`,scanId=crypto.randomUUID();
  const report={schemaVersion:'2.1',privacy:{mode:'content-free'},pagePath:location.href,scanId,scannedAt:at(0),manualChecks:{'2.1.1':{status:'pass',checkedAt:at(1000),elementReviews:[{reviewId:crypto.randomUUID(),scanId,target:['html:nth-child(1) > body:nth-child(2) > button:nth-child(1)'],status:'fail',checkedAt:at(9000),attribution:null}]}}};
  await accessLensSettings.write(at(5000),'saved-at:'+filename);
  await accessLensSettings.enqueue(report,filename);
  const response=await accessLensSettings.flushOne(filename);
  return {response,pending:await accessLensSettings.pending(),snapshots:await accessLensSettings.retainedSnapshots()};
 });
 expect(result.response).toMatchObject({queued:true,code:'NEWER_REPORT'});
 expect(Object.values(result.pending)).toHaveLength(1);
 expect(Object.values(result.snapshots)).toHaveLength(1);
});

test('element Not Applicable requires confirmation and never changes criterion applicability or clears failures',async({page})=>{
 await page.goto('http://127.0.0.1:4178');
 for(const file of [require.resolve('axe-core/axe.min.js'),...files(['inspection.js','export.js','workflow.js','features.js','checks.js','save-settings.js','recovery.js'])])await page.addScriptTag({path:file});
 await page.evaluate(()=>{window.chrome={runtime:{id:'element-applicability-test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
  if(message.type==='access-lens-history')return accessLensSettings.history(message.filename,message.next);
  if(message.type==='access-lens-save')return accessLensSettings.saveRecoverable(message.report,message.automatic,message.filename,undefined,false,message.decisionsChanged);
  if(message.type==='access-lens-attribution')return {attribution:null};if(message.type==='access-lens-sitemap')return {nodes:{}};return {};
 }}};});
 await page.addScriptTag({path:path.resolve('content.js')});const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();await ui.locator('#viewSelect').selectOption('Manual');
 for(const id of ['1.4.5','1.1.1']){
  const details=ui.locator(`[data-element-criterion="${id}"]`);await details.locator('summary').click();const decision=details.locator('[data-element-review]').first();
  await decision.selectOption('not-applicable');const confirm=details.locator('[data-confirm-element-applicability]').first();await expect(confirm).toBeVisible();
  let report=await download(page,ui);expect(report.manualChecks[id]?.elementReviews).toBeUndefined();
  await confirm.click();await expect(confirm).toBeHidden();if(id==='1.4.5')await expect(ui.locator('#findingFilter')).toBeFocused();else await expect(decision).toBeFocused();
  report=await download(page,ui);expect(report.manualChecks[id].status).toBe('not-tested');
  expect(report.manualChecks[id].elementReviews[0]).toMatchObject({status:'not-applicable',notApplicableReason:'auditor-confirmed-element-not-applicable',scanId:report.scanId,attribution:null});
  expect(report.wcagCoverage.criteria.find(item=>item.id===id).status).toBe(id==='1.1.1'?'fail':'needs-review');
 }
 const events=await page.evaluate(async()=> (await accessLensSettings.preservedEvidence()).events.filter(event=>event.eventType==='element-review-evidence-preserved'&&event.status==='not-applicable'));
 expect(events.length).toBeGreaterThanOrEqual(2);expect(events.every(event=>event.notApplicableReason==='auditor-confirmed-element-not-applicable')).toBe(true);
 const rejected=await page.evaluate(()=>{const base={reviewId:crypto.randomUUID(),scanId:crypto.randomUUID(),target:['img:nth-child(1)'],status:'not-applicable',checkedAt:new Date().toISOString(),attribution:null};return [base,{...base,notApplicableReason:'PRIVATE_REASON'},{...base,status:'pass',notApplicableReason:'auditor-confirmed-element-not-applicable'}].map(review=>{try{accessLensElementReviews([review]);return false;}catch{return true;}});});
 expect(rejected).toEqual([true,true,true]);
});

test('element review freshness follows mapped evidence and age without rewriting historical decisions',async({page})=>{
 await page.goto('http://127.0.0.1:4178');for(const file of files(['export.js','workflow.js']))await page.addScriptTag({path:file});
 const result=await page.evaluate(()=>{
  const now=Date.now(),at=n=>new Date(now+n).toISOString(),scanId=crypto.randomUUID();
  const review={reviewId:crypto.randomUUID(),scanId,target:['p:nth-child(1)'],status:'pass',checkedAt:at(-2000),attribution:null};
  const report={scanId,scannedAt:at(-3000),textSpacingTest:{criteria:['1.4.12'],finishedAt:at(-1000)}};
  const before=JSON.stringify(review),get=(value,id='1.4.12')=>accessLensWorkflow.elementReviewStatus(value,report,id);
  return {mapped:get(review),unrelated:get(review,'1.1.1'),na:get({...review,status:'not-applicable',notApplicableReason:'auditor-confirmed-element-not-applicable'}),old:get({...review,checkedAt:at(-8*86400000)},'1.1.1'),failure:get({...review,status:'fail'}),earlier:get({...review,scanId:crypto.randomUUID()}),unknown:get({...review,checkedAt:'invalid'}),unchanged:before===JSON.stringify(review)};
 });
 expect(result).toEqual({mapped:'needs-revalidation',unrelated:'pass',na:'needs-revalidation',old:'needs-revalidation',failure:'fail',earlier:'earlier-scan',unknown:'needs-revalidation',unchanged:true});
});

test('stale element reviews are labeled and explicitly revalidated without changing criterion approval',async({page})=>{
 await page.goto('http://127.0.0.1:4178');
 for(const file of [require.resolve('axe-core/axe.min.js'),...files(['inspection.js','export.js','workflow.js','features.js','checks.js'])])await page.addScriptTag({path:file});
 await page.evaluate(()=>{
  const original=accessLensExport;window.accessLensExport=(...args)=>{const report=original(...args);window.testScanId=report.scanId;return report;};
  window.oldElementDate=new Date(Date.now()-8*86400000).toISOString();
  window.chrome={runtime:{id:'stale-element-test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
   if(message.type==='access-lens-history')return{checklist:Object.fromEntries([['1.4.5','not-applicable'],['1.4.11','pass']].map(([id,status])=>[id,{status:'not-tested',checkedAt:oldElementDate,elementReviews:[{reviewId:crypto.randomUUID(),scanId:testScanId,target:accessLensChecks.target(document.querySelector('img')),status,checkedAt:oldElementDate,attribution:null,...(status==='not-applicable'?{notApplicableReason:'auditor-confirmed-element-not-applicable'}:{})}]}]))};
   if(message.type==='access-lens-save')return message.automatic?{skipped:true}:{download:true};if(message.type==='access-lens-attribution')return{attribution:null};if(message.type==='access-lens-sitemap')return{nodes:{}};return{};
  }}};
 });
 await page.addScriptTag({path:path.resolve('content.js')});const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();const before=await download(page,ui);
 await ui.locator('#viewSelect').selectOption('Manual');
 for(const [id,action]of [['1.4.5','data-confirm-element-applicability'],['1.4.11','data-revalidate-element']]){
  const details=ui.locator(`[data-element-criterion="${id}"]`);await details.locator('summary').click();await expect(details).toContainText('Needs revalidation');
  const button=details.locator(`[${action}]`).first();await expect(button).toBeVisible();await button.click();await expect(button).toBeHidden();
  await expect(details).not.toContainText('Needs revalidation');
 }
 const after=await download(page,ui);
 for(const id of ['1.4.5','1.4.11']){
  expect(after.manualChecks[id].status).toBe('not-tested');expect(after.manualChecks[id].checkedAt).toBe(before.manualChecks[id].checkedAt);
  expect(Date.parse(after.manualChecks[id].elementReviews[0].checkedAt)).toBeGreaterThan(Date.parse(before.manualChecks[id].elementReviews[0].checkedAt));
  expect(after.manualChecks[id].elementReviews[0].reviewId).toBe(before.manualChecks[id].elementReviews[0].reviewId);
 }
});
