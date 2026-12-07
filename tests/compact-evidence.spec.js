const {test,expect}=require('@playwright/test');const fs=require('node:fs');const path=require('node:path');
async function load(page){await page.goto('http://127.0.0.1:4178');for(const file of ['export.js','workflow.js','save-settings.js','recovery.js','compact-evidence.js'])await page.addScriptTag({path:path.resolve(file)});}
async function seed(page){await page.evaluate(async()=>{
 window.filename=`access-lens-${'a'.repeat(64)}.json`;
 const report={schemaVersion:'2.1',privacy:{mode:'content-free'},pagePath:location.origin+'/compact',scanId:crypto.randomUUID(),scannedAt:'2026-11-21T12:00:00Z',results:{violations:[],incomplete:[],passes:[],inapplicable:[]},diagnostic:undefined};delete report.diagnostic;
 report.keyboardTest={id:'synthetic-run',entries:[],assessment:{status:'pass',checkedAt:'2026-11-21T12:01:00Z',runId:'synthetic-run'}};
 for(const [index,status]of ['pass','fail','not-applicable'].entries()){
  const state={...report,manualChecks:{'1.1.1':{status,checkedAt:`2026-11-21T12:0${index+1}:00Z`,attribution:null}}};state.wcagCoverage=accessLensWorkflow.coverage(state);await accessLensSettings.retainSnapshot(state,filename);
 }
});}
async function folder(page){await page.evaluate(()=>{
 // Archive mocks represent an existing README; folder-readme.spec.js covers real file creation.
 accessLensSettings.ensureFolderReadme=async()=>({existing:true});
 window.archiveFiles={};window.writes=0;window.failure='';window.permission='granted';window.onArchiveClose=null;
 const directory={entries:async function*(){for(const[name,text]of Object.entries(archiveFiles))yield[name,{kind:'file',getFile:async()=>new File([text],name)}];},getFileHandle:async(name,options)=>{
  if(!(name in archiveFiles)){if(!options?.create)throw new DOMException('Missing','NotFoundError');archiveFiles[name]='';}
  return {getFile:async()=>new File([archiveFiles[name]],name),createWritable:async()=>{let staged;return {write:async text=>{if(failure==='write')throw new Error('Failed');staged=text;},close:async()=>{archiveFiles[name]=failure==='corrupt'?'{}':staged;writes++;if(onArchiveClose)await onArchiveClose();if(failure==='close')throw new Error('Failed');},abort:async()=>{}};}};
 }};
 const read=accessLensSettings.read.bind(accessLensSettings);accessLensSettings.read=key=>key?read(key):Promise.resolve({directory:{queryPermission:async()=>permission,getDirectoryHandle:async()=>directory,getFileHandle:async()=>{throw new DOMException('Missing','NotFoundError');}}});
});}

test('compact bundles deduplicate technical evidence and exactly reconstruct every original snapshot',async({page})=>{
 await load(page);await seed(page);
 const result=await page.evaluate(async()=>{
  const before=await accessLensSettings.retainedSnapshots(),bundle=await accessLensSettings.compactEvidence(),expanded=await accessLensSettings.expandCompactBundle(bundle),again=await accessLensSettings.compactEvidence([...Object.values(before)].reverse());
  return {before,bundle,expanded,againId:again.bundleId,after:await accessLensSettings.retainedSnapshots()};
 });
 expect(result.bundle.schemaVersion).toBe('2.0');expect(result.bundle.payloads).toHaveLength(1);expect(result.bundle.snapshots).toHaveLength(3);
 expect(result.bundle.payloads[0].report.keyboardTest.assessment).toBeUndefined();expect(result.bundle.snapshots.every(item=>item.reviewState.keyboardAssessment)).toBe(true);
 expect(result.againId).toBe(result.bundle.bundleId);expect(result.after).toEqual(result.before);
 for(const entry of result.expanded)expect(entry).toEqual(result.before[entry.id]);
 expect(result.bundle.events.filter(event=>event.eventType==='manual-review-evidence-preserved')).toHaveLength(3);
});

test('compact expansion rejects missing payloads, resealed tampering, invalid events and unsafe review state',async({page})=>{
 await load(page);await seed(page);
 const rejected=await page.evaluate(async()=>{
  const original=await accessLensSettings.compactEvidence();
  const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
  const seal=async bundle=>{const{bundleId,...body}=bundle;bundle.bundleId=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(body)))))].map(byte=>byte.toString(16).padStart(2,'0')).join('');};
  const outcomes=[];
  for(const mutate of [bundle=>bundle.payloads.splice(0),bundle=>{const review=bundle.snapshots[0].reviewState.manualChecks['1.1.1'];review.status=review.status==='fail'?'pass':'fail';},bundle=>bundle.events[0].occurredAt='2000-01-01',bundle=>bundle.snapshots[0].reviewState.manualChecks['1.1.1'].text='PRIVATE_TEXT']){
   const changed=structuredClone(original);mutate(changed);await seal(changed);try{await accessLensSettings.expandCompactBundle(changed);outcomes.push(false);}catch{outcomes.push(true);}
  }return outcomes;
 });expect(rejected).toEqual([true,true,true,true]);
});

test('verified compact archival releases included staging copies and historical search reads both archive formats',async({page})=>{
 await load(page);await seed(page);await folder(page);
 const result=await page.evaluate(async()=>{
  const staged=Object.values(await accessLensSettings.retainedSnapshots());const legacy=staged[0];archiveFiles[`snapshot-${legacy.id}.json`]=JSON.stringify({schemaVersion:'1.0',reportType:'preserved-snapshot',...legacy});
  const first=await accessLensSettings.archiveCompactEvidence(),writeCount=writes,second=await accessLensSettings.archiveCompactEvidence();
  const history=await accessLensSettings.history(filename,undefined,true);
  return{first,second,writeCount,writes,files:archiveFiles,history,remaining:await accessLensSettings.retainedSnapshots()};
 });expect(result.first.archived).toBe(3);expect(result.second.archived).toBe(0);expect(result.writes).toBe(result.writeCount);expect(result.remaining).toEqual({});
 expect(Object.keys(result.files).some(name=>name.startsWith('snapshot-'))).toBe(true);expect(Object.keys(result.files).some(name=>name.startsWith('bundle-'))).toBe(true);
 expect(result.history.checklist['1.1.1'].status).toBe('not-applicable');expect(result.history.historicalFindings.archiveSources.matchingSnapshots).toBe(4);
});

for(const mode of ['write','close','corrupt','permission'])test(`compact archive ${mode} failure retains every staged snapshot`,async({page})=>{
 await load(page);await seed(page);await folder(page);
 const result=await page.evaluate(async mode=>{
  failure=mode;if(mode==='permission')permission='denied';const before=await accessLensSettings.retainedSnapshots();let rejected=false;
  try{await accessLensSettings.archiveCompactEvidence();}catch{rejected=true;}return{rejected,before,after:await accessLensSettings.retainedSnapshots()};
 },mode);expect(result.rejected).toBe(true);expect(result.after).toEqual(result.before);
});

test('Settings compact download retains staging and carries all referenced payloads',async({page})=>{
 await load(page);await seed(page);await page.setContent(fs.readFileSync(path.resolve('options.html'),'utf8').replace(/<script[^>]*><\/script>/g,''));await page.addScriptTag({path:path.resolve('options.js')});
  await page.getByRole('tab', { name: 'Evidence', exact: true }).click();
 const pending=page.waitForEvent('download');await page.locator('#exportCompactEvidence').click();const download=await pending;let text='';for await(const chunk of await download.createReadStream())text+=chunk;
 const bundle=JSON.parse(text);expect(download.suggestedFilename()).toBe(`access-lens-bundle-${bundle.bundleId}.json`);
 expect(await page.evaluate(async bundle=>(await accessLensSettings.expandCompactBundle(bundle)).length,bundle)).toBe(3);
 expect(await page.evaluate(async()=>Object.keys(await accessLensSettings.retainedSnapshots()).length)).toBe(3);
});

test('compact archive conflicts never overwrite files and a verified existing bundle is reused',async({page})=>{
 await load(page);await seed(page);await folder(page);
 const result=await page.evaluate(async()=>{
  const bundle=await accessLensSettings.compactEvidence(),name=`bundle-${bundle.bundleId}.json`;archiveFiles[name]='{}';let rejected=false;
  try{await accessLensSettings.archiveCompactEvidence();}catch{rejected=true;}
  const preserved=Object.keys(await accessLensSettings.retainedSnapshots()).length,unchanged=archiveFiles[name]==='{}',before=writes;
  archiveFiles[name]=JSON.stringify(bundle);const retried=await accessLensSettings.archiveCompactEvidence();return{rejected,preserved,unchanged,retried,writes,before};
 });expect(result).toMatchObject({rejected:true,preserved:3,unchanged:true});expect(result.retried.archived).toBe(3);expect(result.writes).toBe(result.before);
});

test('compact archive release retains a new snapshot arriving during the write',async({page})=>{
 await load(page);await seed(page);await folder(page);
 const result=await page.evaluate(async()=>{
  const source=Object.values(await accessLensSettings.retainedSnapshots())[0];let incoming;
  onArchiveClose=async()=>{onArchiveClose=null;incoming={...source.report,scanId:crypto.randomUUID(),scannedAt:'2026-11-21T14:00:00Z'};await accessLensSettings.retainSnapshot(incoming,filename);};
  const archived=await accessLensSettings.archiveCompactEvidence();return{archived,incoming,remaining:Object.values(await accessLensSettings.retainedSnapshots())};
 });expect(result.archived).toMatchObject({archived:3,remaining:1});expect(result.remaining[0].report).toEqual(result.incoming);
});

test('read-only bundle inspection validates chosen files without changing local evidence or current settings',async({page})=>{
 await load(page);await seed(page);
 const before=await page.evaluate(async()=>({bundle:await accessLensSettings.compactEvidence(),snapshots:await accessLensSettings.retainedSnapshots(),settings:await accessLensSettings.read()}));
 await page.setContent(fs.readFileSync(path.resolve('options.html'),'utf8').replace(/<script[^>]*><\/script>/g,''));await page.addScriptTag({path:path.resolve('options.js')});
  await page.getByRole('tab', { name: 'Evidence', exact: true }).click();
 await page.getByText('Inspect a compact evidence bundle',{exact:true}).click();
 await page.locator('#inspectBundleFile').setInputFiles({name:'portable.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(before.bundle))});
 await expect(page.locator('#bundleInspectionStatus')).toContainText('Validated 3 historical snapshot(s)');await expect(page.locator('#bundleInspectionResults li')).toHaveCount(3);
 expect(await page.evaluate(()=>accessLensSettings.retainedSnapshots())).toEqual(before.snapshots);expect(await page.evaluate(()=>accessLensSettings.read())).toEqual(before.settings);
 await page.locator('#inspectBundleFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...before.bundle,bundleId:'0'.repeat(64)}))});
 await expect(page.locator('#bundleInspectionStatus')).toContainText('could not be validated');await expect(page.locator('#bundleInspectionResults li')).toHaveCount(0);
 expect(await page.evaluate(()=>accessLensSettings.retainedSnapshots())).toEqual(before.snapshots);
});


test('compact bundle retains interrupted fresh-traversal context without restoring an approval', async ({page}) => {
 await load(page);
 const result = await page.evaluate(async () => {
  const filename = 'access-lens-' + 'a'.repeat(64) + '.json';
  const run = { id: crypto.randomUUID(), startedAt: '2026-11-23T12:01:00Z', freshTraversalAfter: '2026-11-23T12:00:00Z', status: 'interrupted', entries: [] };
  const report = { schemaVersion:'2.1', privacy:{mode:'content-free'}, pagePath:location.origin+'/fresh', scanId:crypto.randomUUID(), scannedAt:'2026-11-23T11:00:00Z', results:{violations:[],incomplete:[],passes:[],inapplicable:[]}, keyboardTest:run };
  await accessLensSettings.retainSnapshot(report, filename);
  const bundle = await accessLensSettings.compactEvidence(), expanded = await accessLensSettings.expandCompactBundle(bundle);
  return { run: expanded[0].report.keyboardTest, read: accessLensWorkflow.readReviewEvidence([accessLensSettings.reviewChoices(expanded[0].report)]) };
 });
 expect(result.run.freshTraversalAfter).toBe('2026-11-23T12:00:00.000Z');
 expect(result.read.keyboardRunConflict.requiredAction).toBe('fresh-traversal');
 expect(result.read.keyboardTest.assessment).toBeUndefined();
});
