const { test, expect } = require('@playwright/test');
const path = require('node:path'), fs = require('node:fs'), vm = require('node:vm');

test('extended inventories group alternatives and preserve media, orientation and timing evidence without page content', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<style>@media(orientation:portrait){.rotated{display:none;transform:rotate(90deg)}}</style><main><h1>Fixture</h1>' +
    Array.from({length:31},()=>'<div><img alt="PRIVATE_ALTERNATIVE"><span>PRIVATE_ALTERNATIVE</span></div>').join('') +
    '<img alt=""><a href="#main"><img alt=""></a><video controls><track kind="captions"></video><audio autoplay></audio><canvas></canvas><form><input value="PRIVATE_VALUE"></form></main>');
  for (const file of ['checks.js','export.js','workflow.js','features.js','automation.js','save-settings.js','recovery.js']) await page.addScriptTag({path:path.resolve(file)});
  const result = await page.evaluate(async () => {
    const checks = accessLensAutomation.snapshot();
    const report = {schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:new Date().toISOString(),pagePath:location.href,privacy:{mode:'content-free'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:{checks}};
    const response = await accessLensSettings.saveRecoverable(report,false,await accessLensFilename(location.href));
    return {checks,response,normalized:accessLensSettings.normalizeEvidence(report)};
  });
  expect(result.response).toEqual({download:true});
  const alts=result.checks.find(check=>check.id==='alternative-patterns');
  expect(alts.observations).toHaveLength(33);
  expect(new Set(alts.observations.slice(0,31).map(item=>item.measurements.alternativePattern)).size).toBe(1);
  expect(alts.observations[0].measurements).toMatchObject({adjacentRepeat:true,patternSize:31});
  expect(alts.observations[32].measurements).toMatchObject({emptyAlternative:true,linkedImage:true});
  expect(result.checks.find(check=>check.id==='orientation-rules').observations[0].measurements).toMatchObject({orientationRules:1,hidingRules:1,rotatingRules:1});
  expect(result.checks.find(check=>check.id==='media-readiness').observations[0].measurements).toMatchObject({captionsTrackPresent:true,nativeControls:true});
  expect(result.checks.find(check=>check.id==='scope-evidence').status).toBe('limited');
  expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});

function storeFixture() {
  const entries=new Map(), events=[];
  const settings={read:async key=>structuredClone(entries.get(key)||{}),write:async(value,key)=>entries.set(key,structuredClone(value)),retainedSnapshots:async()=>({})};
  const context=vm.createContext({URL,crypto:require('node:crypto').webcrypto,structuredClone,accessLensSettings:settings,
    navigator:{locks:{request:async(_,fn)=>fn()}},chrome:{tabs:{onUpdated:{addListener(fn){events.push(fn);}}}},
    accessLensStateContrastDriver:{handle:async message=>message.action==='begin'?{token:'token'}:{ok:true},end:async()=>{}}});
  vm.runInContext(fs.readFileSync(path.resolve('export.js'),'utf8'),context);
  vm.runInContext(fs.readFileSync(path.resolve('automation-background.js'),'utf8'),context);
  return {store:context.accessLensAutomationStore,context,entries,settings};
}
const sender={tab:{id:7},frameId:0,url:'https://example.test/first?PRIVATE_TOKEN=1'};
const pattern=pagePath=>({pagePath,title:'PRIVATE_TITLE',language:'en',navigation:[{destination:'/help',name:'PRIVATE_HELP'}],help:[{destination:'/help',name:'PRIVATE_HELP',region:'footer'}],headings:[1,2],truncated:false});

test('selected-page comparison detects differences while labels remain only in its volatile cache', async()=>{
  const {store,entries}=storeFixture();
  const first=await store.compare({pattern:pattern('https://example.test/first')},sender);
  const next=pattern('https://example.test/second');next.navigation[0].name='PRIVATE_RENAMED';next.help[0].region='header';next.headings=[1,3];
  const second=await store.compare({pattern:next},{...sender,url:'https://example.test/second'});
  expect(first.check.status).toBe('limited');
  expect(second.check.observations[0].measurements).toMatchObject({pagesCompared:1,identificationDifferences:1,helpDifferences:1,headingDifferences:1,titleRepeated:true});
  expect(entries.size).toBe(0);expect(JSON.stringify(second)).not.toContain('PRIVATE_');
  expect(await store.compare({pattern:next},sender).then(()=>false,()=>true)).toBe(true);
});

test('process recording omits values, binds to the selected origin/tab, and requires action approval',async()=>{
  const {store,entries}=storeFixture();
  let {journey}=await store.journey({action:'start'},sender);
  const id=journey.id,target=['html:nth-child(1) > body:nth-child(2) > button:nth-child(1)'];
  await store.journey({action:'record',id,kind:'activate',target,value:'PRIVATE_VALUE',text:'PRIVATE_TEXT'},sender);
  await store.journey({action:'record',id,kind:'manual-input',target},sender);
  await store.journey({action:'record',id,kind:'manual-input',target},sender);
  expect(await store.journey({action:'stop',id},{...sender,tab:{id:9}}).then(()=>false,()=>true)).toBe(true);
  expect(await store.journey({action:'stop',id},{...sender,url:'https://other.test/'}).then(()=>false,()=>true)).toBe(true);
  await store.journey({action:'stop',id},sender);({journey}=await store.journey({action:'replay',id},sender));
  const stepId=journey.steps[0].id;
  expect(await store.journey({action:'activate',id,stepId,approved:false},sender).then(()=>false,()=>true)).toBe(true);
  ({journey}=await store.journey({action:'activate',id,stepId,approved:true},sender));
  expect(journey.replayIndex).toBe(1);expect(journey.steps).toHaveLength(2);
  expect(JSON.stringify([...entries.values()])).not.toContain('PRIVATE_');
});

test('ambiguous replay responses consume approval so an application action is never silently retried',async()=>{
  const {store,context}=storeFixture();let activations=0;
  context.accessLensStateContrastDriver.handle=async message=>{if(message.action==='begin')return {token:'token'};activations++;throw new Error('Connection lost after activation');};
  let {journey}=await store.journey({action:'start'},sender);const id=journey.id;
  await store.journey({action:'record',id,kind:'activate',target:['button:nth-child(1)']},sender);
  await store.journey({action:'stop',id},sender);({journey}=await store.journey({action:'replay',id},sender));const stepId=journey.steps[0].id;
  expect(await store.journey({action:'activate',id,stepId,approved:true},sender).then(()=>false,()=>true)).toBe(true);
  expect(await store.journey({action:'activate',id,stepId,approved:true},sender).then(()=>false,()=>true)).toBe(true);
  expect(activations).toBe(1);
  expect((await store.journey({action:'status'},sender)).journey.replaying).toBe(false);
});

test('starting another process preserves the previous recorded process',async()=>{
  const {store,entries}=storeFixture();const {journey}=await store.journey({action:'start'},sender);
  await store.journey({action:'record',id:journey.id,kind:'navigation'},sender);
  await store.journey({action:'stop',id:journey.id},sender);await store.journey({action:'start'},sender);
  expect(entries.get('process-journey-history').entries[journey.id].steps).toHaveLength(1);
  const listed=await store.journey({action:'list'},sender);expect(listed.saved.map(item=>item.id)).toContain(journey.id);
  const current=(await store.journey({action:'status'},sender)).journey;await store.journey({action:'stop',id:current.id},sender);
  const selected=await store.journey({action:'select',selectedId:journey.id},sender);
  expect(selected.journey.id).toBe(journey.id);expect(selected.journey.steps).toHaveLength(1);
});

test('unlimited alternative inventories retain all observations in saved-site projections',async({page})=>{
  await page.goto('http://127.0.0.1:4178');await page.setContent('<main>'+Array.from({length:140},()=>'<img alt="">').join('')+'</main>');
  for(const file of ['checks.js','export.js','workflow.js','features.js','automation.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(file)});
  const result=await page.evaluate(async()=>{
    accessLensChecks.budgets={passive:{observationLimit:0,elementLimit:0}};
    const checks=accessLensAutomation.snapshot(),report={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:new Date().toISOString(),pagePath:location.href,privacy:{mode:'content-free'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:{checks}};
    const normalized=accessLensSettings.normalizeEvidence(report),projected=accessLensFeatures.reportEvidence(normalized,await accessLensFilename(location.href)).report;
    return {original:normalized.supplementalChecks.checks.find(check=>check.id==='alternative-patterns'),projected:projected.supplementalChecks.checks.find(check=>check.id==='alternative-patterns')};
  });
  expect(result.original.observations).toHaveLength(140);expect(result.projected.observations).toHaveLength(140);expect(result.projected.truncated).toBe(false);
});
