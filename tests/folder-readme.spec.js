const {test,expect}=require('@playwright/test');const path=require('node:path');
async function load(page){
 await page.goto('http://127.0.0.1:4178');for(const file of ['export.js','workflow.js','features.js','save-settings.js','recovery.js','compact-evidence.js'])await page.addScriptTag({path:path.resolve(file)});
 await page.evaluate(async()=>{
  window.folder=await(await navigator.storage.getDirectory()).getDirectoryHandle('readme-'+crypto.randomUUID(),{create:true});
  window.filename=`access-lens-${'a'.repeat(64)}.json`;
  window.report={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:new Date().toISOString(),pagePath:location.origin+'/fixture',privacy:{mode:'content-free'},completeness:{status:'completed-for-scope',limitations:[]},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},manualChecks:{},supplementalChecks:{recordedAt:new Date().toISOString(),checks:[]}};
  const read=accessLensSettings.read.bind(accessLensSettings);accessLensSettings.read=key=>key?read(key):Promise.resolve({directory:folder,autoSave:true,staleDays:7});
 });
}

test('first report save creates a field guide in the same folder and later saves preserve edits',async({page})=>{
 await load(page);const result=await page.evaluate(async()=>{
  const first=await accessLensSettings.saveRecoverable(report,false,filename);
  const handle=await folder.getFileHandle('readme.md'),guide=await(await handle.getFile()).text();
  const edited=guide+'\nLocal reviewer notes.\n',stream=await handle.createWritable();await stream.write(edited);await stream.close();
  const next={...report,scanId:crypto.randomUUID(),scannedAt:new Date().toISOString()};const second=await accessLensSettings.saveRecoverable(next,false,filename);
  return {first,second,guide,retained:await(await handle.getFile()).text()===edited,files:[...await Array.fromAsync(folder.keys())]};
 });
 expect(result.first.saved).toBe(true);expect(result.second.saved).toBe(true);expect(result.retained).toBe(true);expect(result.files).toContain('readme.md');expect(result.files).toContain(`access-lens-${'a'.repeat(64)}.json`);
 for(const field of ['schemaVersion','scanId','scannedAt','pagePath','privacy','results','completeness','scanPasses','supplementalChecks','textSpacingTest','keyboardTest','manualChecks','wcagCoverage','findingVerifications','observedAt','browserFamily','cssOrder'])expect(result.guide).toContain(field);
 expect(result.guide).toContain('compact-preserved-evidence');expect(result.guide).toContain('does not establish');
});

for(const [name,text]of [['README.md','Existing project README.'],['ReadMe.MD',''],['readme.md','Existing local notes.']])test(`first save preserves an existing ${name} including an empty file`,async({page})=>{
 await load(page);const result=await page.evaluate(async({name,text})=>{
  const handle=await folder.getFileHandle(name,{create:true}),stream=await handle.createWritable();await stream.write(text);await stream.close();
  await accessLensSettings.saveRecoverable(report,false,filename);
  const names=await Array.fromAsync(folder.keys());return {text:await(await handle.getFile()).text(),readmes:names.filter(value=>value.toLowerCase()==='readme.md')};
 },{name,text});expect(result.text).toBe(text);expect(result.readmes).toHaveLength(1);
});

test('simultaneous first saves create only one README',async({page})=>{
 await load(page);const result=await page.evaluate(async()=>({outcomes:await Promise.all(Array.from({length:5},()=>accessLensSettings.ensureFolderReadme(folder))),text:await(await(await folder.getFileHandle('readme.md')).getFile()).text()}));
 expect(result.outcomes.filter(item=>item.created)).toHaveLength(1);expect(result.outcomes.filter(item=>item.existing)).toHaveLength(4);expect(result.text).toMatch(/^# Access Lens evidence folder/);
});

test('sitemap-only save creates the root field guide',async({page})=>{
 await load(page);const result=await page.evaluate(async()=>{const site='b'.repeat(64);await accessLensSettings.sitemap(site,{nodes:[]});await accessLensSettings.saveSitemap(site);return {names:await Array.fromAsync(folder.keys()),map:JSON.parse(await(await(await folder.getFileHandle('sitemap.json')).getFile()).text())};});
 expect(result.names).toEqual(expect.arrayContaining(['readme.md','sitemap.json']));expect(result.map.schemaVersion).toBe('1.0');
});

for(const method of ['archiveSnapshots','archiveCompactEvidence'])test(`${method} creates the field guide even before a latest report is written`,async({page})=>{
 await load(page);const result=await page.evaluate(async method=>{await accessLensSettings.retainSnapshot(report,filename);const archived=await accessLensSettings[method]();return {archived,names:await Array.fromAsync(folder.keys())};},method);
 expect(result.archived.archived).toBeGreaterThan(0);expect(result.names).toEqual(expect.arrayContaining(['readme.md','access-lens-history']));
});

test('README write failure queues the report, exposes no native paths and succeeds on retry',async({page})=>{
 await load(page);const result=await page.evaluate(async()=>{
  let fail=true,aborted=false;const directory={queryPermission:async()=> 'granted',entries:()=>folder.entries(),getDirectoryHandle:(...args)=>folder.getDirectoryHandle(...args),removeEntry:(...args)=>folder.removeEntry(...args),getFileHandle:async(name,options)=>{
   const handle=await folder.getFileHandle(name,options);
   if(name==='readme.md'&&options?.create&&fail)return {getFile:()=>handle.getFile(),createWritable:async()=>({write:async()=>{throw new DOMException('PRIVATE_LOCAL_PATH','QuotaExceededError');},abort:async()=>{aborted=true;}})};
   return handle;
  }};
  const read=accessLensSettings.read.bind(accessLensSettings);accessLensSettings.read=key=>key?read(key):Promise.resolve({directory,autoSave:true,staleDays:7});
  const first=await accessLensSettings.saveRecoverable(report,false,filename);fail=false;
  await accessLensSettings.flushQueue(true);const pending=await accessLensSettings.pending();
  return {first,aborted,remaining:Object.keys(pending).length,guide:await(await(await folder.getFileHandle('readme.md')).getFile()).text(),saved:JSON.parse(await(await(await folder.getFileHandle(filename)).getFile()).text())};
 });
 expect(result.first).toMatchObject({queued:true,code:'README_WRITE'});expect(result.aborted).toBe(true);expect(result.remaining).toBe(0);expect(result.guide).toMatch(/^# Access Lens evidence folder/);expect(result.saved.schemaVersion).toBe('2.1');expect(JSON.stringify(result)).not.toContain('PRIVATE_LOCAL_PATH');
});
