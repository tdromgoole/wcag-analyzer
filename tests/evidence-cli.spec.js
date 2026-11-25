const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const cp=require('node:child_process');
const cli=path.resolve('scripts/validate-evidence.js');
const execute=files=>cp.spawnSync(process.execPath,[cli,...files],{encoding:'utf8'});
test.beforeEach(async({page})=>{
  await page.goto('http://127.0.0.1:4178');
  for(const name of ['export.js','workflow.js','features.js','save-settings.js','recovery.js','compact-evidence.js'])await page.addScriptTag({path:path.resolve(name)});
});
async function artifacts(page){return page.evaluate(async()=>{
  const report={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:'2020-01-01T00:00:00Z',pagePath:'https://synthetic.example/routes',privacy:{mode:'content-free'},
    completeness:{status:'completed-for-scope'},results:{violations:[],incomplete:[],passes:[{id:'document-title',tags:['wcag242'],nodes:[]}],inapplicable:[]},manualChecks:{}};
  const filename='access-lens-'+'a'.repeat(64)+'.json';await accessLensSettings.retainSnapshot(report,filename);
  const entry=Object.values(await accessLensSettings.retainedSnapshots())[0];
  return {report,compact:await accessLensSettings.compactEvidence(),snapshot:{schemaVersion:'1.0',reportType:'preserved-snapshot',id:entry.id,filename,recordedAt:entry.recordedAt,report:entry.report,events:accessLensSettings.snapshotEvents(entry)}};
});}

test('offline validator accepts browser-created report, sealed snapshot and compact bundle without changing their bytes',async({page},testInfo)=>{
  const source=await artifacts(page),files=[];for(const [name,value]of Object.entries(source)){const file=testInfo.outputPath(name+'.json');fs.writeFileSync(file,JSON.stringify(value));files.push(file);}
  const before=files.map(file=>fs.readFileSync(file,'utf8'));const result=execute(files);expect(result.status).toBe(0);
  const parsed=JSON.parse(result.stdout);expect(parsed.readOnly).toBe(true);expect(parsed.results.map(item=>item.type)).toEqual(['page-report','compact-bundle','preserved-snapshot']);expect(parsed.results.every(item=>item.valid)).toBe(true);
  expect(files.map(file=>fs.readFileSync(file,'utf8'))).toEqual(before);expect(result.stdout).not.toContain('synthetic.example');expect(result.stdout).not.toContain('auditor');
});

test('repeated bundle validation stays idempotent and rejects hash/event tampering with fixed messages',async({page},testInfo)=>{
  const source=await artifacts(page),file=testInfo.outputPath('bundle.json');fs.writeFileSync(file,JSON.stringify(source.compact));
  const first=execute([file,file]);expect(first.status).toBe(0);expect(JSON.parse(first.stdout).results.map(item=>item.snapshots)).toEqual([1,1]);
  source.compact.events[0].eventType='PRIVATE_SENTINEL';fs.writeFileSync(file,JSON.stringify(source.compact));const before=fs.readFileSync(file,'utf8');const bad=execute([file]);expect(bad.status).toBe(1);expect(bad.stdout).not.toContain('PRIVATE_SENTINEL');expect(fs.readFileSync(file,'utf8')).toBe(before);
  source.snapshot.events[0].eventType='PRIVATE_SENTINEL';const snap=testInfo.outputPath('snapshot.json');fs.writeFileSync(snap,JSON.stringify(source.snapshot));expect(execute([snap]).status).toBe(1);
});

test('supported legacy report normalization is disclosed without rewriting or echoing private content',async({page},testInfo)=>{
  const {report}=await artifacts(page);report.schemaVersion='2.0';report.privacy.mode='alternative-text-included';report.pagePath+='?record=PRIVATE_SENTINEL#PRIVATE_SENTINEL';report.results.violations=[{id:'image-alt',tags:['wcag111'],nodes:[{target:['img:nth-child(1)'],alternativeText:'PRIVATE_SENTINEL'}]}];
  const file=testInfo.outputPath('legacy.json'),text=JSON.stringify(report);fs.writeFileSync(file,text);const result=execute([file]);expect(result.status).toBe(0);expect(JSON.parse(result.stdout).results[0].normalizationRequired).toBe(true);expect(result.stdout).not.toContain('PRIVATE_SENTINEL');expect(fs.readFileSync(file,'utf8')).toBe(text);
});

test('unsupported fields, nonfiles and oversized inputs fail without executing or printing input content',async({page},testInfo)=>{
  const {report}=await artifacts(page);report.results.unexpected='PRIVATE_SENTINEL';const file=testInfo.outputPath('unsupported.json');fs.writeFileSync(file,JSON.stringify(report));
  const oversized=testInfo.outputPath('oversized.json');fs.writeFileSync(oversized,'');fs.truncateSync(oversized,25*1024*1024+1);
  const result=execute([file,oversized,testInfo.outputDir,testInfo.outputPath('missing.json')]);expect(result.status).toBe(1);expect(JSON.parse(result.stdout).results.every(item=>item.valid===false)).toBe(true);expect(result.stdout+result.stderr).not.toContain('PRIVATE_SENTINEL');expect(result.stdout).not.toContain(testInfo.outputDir);
});

test('no-input invocation returns usage without opening a browser or requiring application configuration',()=>{
  const result=execute([]);expect(result.status).toBe(2);expect(result.stdout).toBe('');expect(result.stderr).toContain('Inputs are never modified.');
});
