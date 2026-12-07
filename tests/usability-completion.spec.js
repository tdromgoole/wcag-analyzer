const {test,expect}=require('@playwright/test');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
async function load(page,html='<main><h1>Static fixture</h1><p>Readable text</p></main>'){
  await page.goto('http://127.0.0.1:4178');await page.setContent(html);
  for(const file of ['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(file)});
}
test('automatic N/A describes the complete scanned DOM without manufacturing manual decisions',async({page})=>{
  await load(page);
  const result=await page.evaluate(()=>{
    document.querySelectorAll('script').forEach(node=>node.remove());
    const snapshot=accessLensChecks.snapshot();
    const report={schemaVersion:'2.1',pagePath:location.origin+'/',scanId:crypto.randomUUID(),scannedAt:new Date().toISOString(),privacy:{mode:'content-free'},completeness:{status:'completed-for-scope'},results:{},supplementalChecks:snapshot};
    const unconfirmed=accessLensWorkflow.wizardApplicability(report);
    report.supplementalChecks.applicabilityScope={scanId:report.scanId,source:'auditor-scope-confirmation',status:'no-additional-media',checkedAt:report.scannedAt,attribution:null};
    const initial=accessLensWorkflow.wizardApplicability(report),changed=accessLensWorkflow.wizardApplicability(report,{changed:true}),reopened=accessLensWorkflow.wizardApplicability(report,{reopened:['1.2.2']});
    const coverage=accessLensWorkflow.coverage(report);
    const normalized=accessLensSettings.normalizeEvidence(report);
    const blocked=[];
    for(const tag of ['video','audio','iframe','object','canvas','img','svg','custom-widget','script']){const node=document.createElement(tag);document.body.append(node);blocked.push(!accessLensChecks.snapshot().automaticApplicability.some(item=>item.reasonCode==='no-media-in-scanned-dom'));node.remove();}
    report.manualChecks={'1.2.2':{status:'fail',checkedAt:report.scannedAt}};
    return {unconfirmed,initial,changed,reopened,coverage,normalized,blocked,failed:accessLensWorkflow.wizardApplicability(report)};
  });
  expect(result.unconfirmed.filter(item=>item.status==='automatically-skipped')).toHaveLength(7);
  expect(result.initial.filter(item=>item.status==='automatically-skipped')).toHaveLength(7);
  expect(result.changed.every(item=>item.status!=='automatically-skipped')).toBe(true);
  expect(result.reopened.find(item=>item.id==='1.2.2').status).not.toBe('automatically-skipped');
  expect(result.failed.find(item=>item.id==='1.2.2').status).not.toBe('automatically-skipped');
  expect(result.normalized.manualChecks).toBeUndefined();
  expect(result.coverage.reviewComplete).toBe(false);
  expect(result.coverage.criteria.find(item=>item.id==='1.2.2').status).toBe('not-applicable');
  expect(result.blocked).toEqual([true,true,true,true,false,false,false,false,false]);
});
test('whole-audit progress includes general checks and revalidates against newer measurement evidence',async({page})=>{
  await load(page);
  const result=await page.evaluate(()=>{
    const now=Date.now(),at=offset=>new Date(now+offset).toISOString();
    const report={scannedAt:at(-3000),results:{violations:[{id:'image-alt',tags:['wcag111'],nodes:[{},{}]}],incomplete:[{id:'review',tags:[],nodes:[{}]}]},manualChecks:{reader:{status:'pass',checkedAt:at(-1000)},'scope-processes':{status:'pass',checkedAt:at(-1000)},'1.4.12':{status:'pass',checkedAt:at(-2000)}},supplementalChecks:{checks:[{id:'text-spacing',criteria:['1.4.12'],finishedAt:at(-1000),observations:[]}]}};
    return {normal:accessLensWorkflow.auditProgress(report),changed:accessLensWorkflow.auditProgress(report,{changed:true})};
  });
  expect(result.normal.recorded).toBe(2);expect(result.normal.issues).toBe(2);expect(result.normal.candidates).toBe(1);
  expect(result.normal.items.find(item=>item.id==='1.4.12').recorded).toBe(false);
  expect(result.normal.scope.map(item=>item.id)).toContain('scope-set');expect(result.changed.recorded).toBe(0);
});
test('persistent text preview restores owned styles and preserves concurrent page changes',async({page})=>{
  await load(page,'<main><p id="text" style="font-size:16px;color:green">Preview text</p></main>');
  const result=await page.evaluate(()=>{
    const el=document.getElementById('text');accessLensChecks.previewText({resizeText:true});const enlarged=getComputedStyle(el).fontSize;
    el.style.color='blue';accessLensChecks.restorePreview();const restored=getComputedStyle(el).fontSize;
    accessLensChecks.previewText();el.style.setProperty('letter-spacing','4px','important');accessLensChecks.restorePreview();
    return {enlarged,restored,color:el.style.color,letterSpacing:el.style.letterSpacing,active:Boolean(accessLensChecks.restorePreview)};
  });
  expect(result).toEqual({enlarged:'32px',restored:'16px',color:'blue',letterSpacing:'4px',active:false});
});
test('text-setting diagnostics retain the property and measured values without claiming failure',async({page})=>{
  await load(page,'<main><p style="font-size:16px">Diagnostic fixture</p></main>');
  const result=await page.evaluate(async()=>{
    const check=await accessLensChecks.textSpacing({settle:async()=>document.querySelector('p').style.setProperty('letter-spacing','0px','important')});
    const report={schemaVersion:'2.1',pagePath:location.origin+'/',scannedAt:check.startedAt,privacy:{mode:'content-free'},textSpacingTest:check};
    return {check,normalized:accessLensSettings.normalizeEvidence(report)};
  });
  expect(result.check.status).toBe('limited');expect(result.check.reason).toBe('style-overrides-unverified');
  expect(result.check.overrideProblems.some(item=>item.measurements.property==='letter-spacing'&&item.measurements.actualPx===0&&item.measurements.expectedPx>0)).toBe(true);
  expect(result.normalized.textSpacingTest).toEqual(result.check);
});
test('non-layout budgets preserve truncation and zero removes the observation cap',async({page})=>{
  await load(page,'<main><h1>Budget fixture</h1>'+Array(4).fill('<button>Action</button>').join('')+'</main>');
  const result=await page.evaluate(()=>{
    accessLensChecks.budgets={passive:{elementLimit:5000,observationLimit:1},pointer:{elementLimit:5000,observationLimit:1}};
    const small=accessLensChecks.snapshot(),candidates=accessLensChecks.pointerTargets();
    accessLensChecks.budgets.passive.observationLimit=0;const unlimited=accessLensChecks.snapshot();
    accessLensChecks.budgets.passive.elementLimit=2;const limited=accessLensChecks.snapshot();
    return {small:small.checks.find(check=>check.id==='keyboard-interaction'),unlimited:unlimited.checks.find(check=>check.id==='keyboard-interaction'),candidates:candidates.elements.length,candidateTruncated:candidates.truncated,limited};
  });
  expect(result.small.observations).toHaveLength(1);expect(result.small.truncated).toBe(true);expect(result.unlimited.observations).toHaveLength(4);
  expect(result.candidates).toBe(1);expect(result.candidateTruncated).toBe(true);expect(result.limited.truncated).toBe(true);
});
test('sampling approvals require representatives of every observed variant and preserve provenance separately',async({page})=>{
  await load(page);
  const result=await page.evaluate(()=>{
    const plan={id:crypto.randomUUID(),familyId:crypto.randomUUID(),groupId:crypto.randomUUID(),scanId:crypto.randomUUID(),pageKey:'a'.repeat(64),stateKey:'b'.repeat(64),approvedAt:new Date().toISOString(),source:'reviewer-approved-sample',scope:'observed-population-only',attribution:null,members:[{target:['html:nth-child(1) > body:nth-child(2) > main:nth-child(1)'],variant:1,selected:true},{target:['html:nth-child(1) > body:nth-child(2) > main:nth-child(2)'],variant:2,selected:false}]};
    let rejected=false;try{accessLensSamplingPlan(plan);}catch{rejected=true;}
    plan.members[1].selected=true;
    const approved=accessLensSamplingPlan(plan),report=accessLensSettings.normalizeEvidence({schemaVersion:'2.1',pagePath:location.origin+'/',privacy:{mode:'content-free'},supplementalChecks:{samplingPlans:[approved]}});
    return {rejected,approved,report};
  });
  expect(result.rejected).toBe(true);expect(result.report.supplementalChecks.samplingPlans[0]).toEqual(result.approved);expect(result.report.manualChecks).toBeUndefined();
});
test('real browser zoom driver isolates the tab, verifies zoom, restores settings and rejects other documents',async()=>{
  let zoom=1.25,settings={mode:'automatic',scope:'per-origin'},stored={},documentId='one';const changes=[];
  const context=vm.createContext({crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,
    accessLensSettings:{read:async key=>key==='browser-zoom-session'?stored:{},write:async value=>{stored=JSON.parse(JSON.stringify(value));}},accessLensFeatures:{policy:()=>({})},
    chrome:{alarms:{create:async()=>{},clear:async()=>{},onAlarm:{addListener(){}}},scripting:{executeScript:async()=>[{documentId}]},tabs:{query:async()=>[{id:7}],getZoom:async()=>zoom,getZoomSettings:async()=>({...settings}),setZoomSettings:async(id,value)=>{settings={...value};changes.push({...value});},setZoom:async(id,value)=>{zoom=value;},onRemoved:{addListener(){}}}}});
  vm.runInContext(fs.readFileSync(path.resolve('zoom-background.js'),'utf8'),context);
  const driver=context.accessLensZoomDriver,sender={tab:{id:7,windowId:1},frameId:0,documentId:'one',url:'https://example.com/'};
  try{
    const begin=await driver.handle({action:'begin',factor:2},sender);expect(begin.factor).toBe(2);expect(zoom).toBe(2);expect(changes[0]).toEqual({mode:'automatic',scope:'per-tab'});
    expect((await driver.handle({action:'end',token:begin.token},{...sender,documentId:'two'})).error).toBeTruthy();
    expect((await driver.handle({action:'end',token:begin.token},sender)).verified).toBe(true);expect(zoom).toBe(1.25);expect(settings.scope).toBe('per-origin');expect(stored).toEqual({});
    const second=await driver.handle({action:'begin',factor:4},sender);zoom=1.5;await driver.handle({action:'end',token:second.token},sender);expect(zoom).toBe(1.5);
    const third=await driver.handle({action:'begin',factor:2},sender);documentId='new-document';zoom=1;await driver.handle({action:'end',token:third.token},sender);expect(zoom).toBe(1);
  }finally{await driver.end();}
});

test('text probes retain new obstruction candidates and do not reclassify a preexisting obstruction',async({page})=>{
  await load(page,'<main><p id="text" style="position:absolute;left:400px;top:100px;width:200px">Obstruction fixture</p><div id="cover" style="position:absolute;left:400px;top:400px;width:200px;height:100px;background:white;z-index:2"></div></main>');
  const result=await page.evaluate(async()=>{
    const el=document.getElementById('text'),cover=document.getElementById('cover'),target=accessLensChecks.target(el);
    const first=await accessLensChecks.textSpacing({settle:async()=>{const box=el.getBoundingClientRect();cover.style.top=box.top+'px';}});
    const second=await accessLensChecks.textSpacing({settle:async()=>{}});
    return {first,second,target};
  });
  expect(result.first.observations.some(item=>JSON.stringify(item.target)===JSON.stringify(result.target)&&item.measurements.afterObscured===true)).toBe(true);
  expect(result.second.observations.some(item=>item.measurements.afterObscured===true)).toBe(false);
  expect(result.first.reviewRequired).toBe(true);expect(result.first.status).not.toBe('fail');
});
test('same-scan merging retains independent sample plans, scope invalidation and reopened checks',async({page})=>{
  await load(page);
  const result=await page.evaluate(()=>{
    const at=new Date().toISOString(),scanId=crypto.randomUUID();
    const plan={id:crypto.randomUUID(),familyId:crypto.randomUUID(),groupId:crypto.randomUUID(),scanId,pageKey:'a'.repeat(64),stateKey:'b'.repeat(64),approvedAt:at,source:'reviewer-approved-sample',scope:'observed-population-only',attribution:null,members:[{target:['main:nth-child(1)'],variant:1,selected:true}]};
    const base={schemaVersion:'2.1',pagePath:location.origin+'/',scanId,scannedAt:at,privacy:{mode:'content-free'},pageIdentity:{pageKey:plan.pageKey},pageState:{key:plan.stateKey},results:{},supplementalChecks:{checks:[]}};
    const first=structuredClone(base),second=structuredClone(base);
    first.supplementalChecks.samplingPlans=[plan];first.supplementalChecks.applicabilityReopened=['1.2.2'];first.supplementalChecks.applicabilityInvalidatedAt=at;
    first.supplementalChecks.applicabilityScope={scanId,source:'auditor-scope-confirmation',status:'no-additional-media',checkedAt:at,attribution:null};
    const reordered=Object.fromEntries(Object.entries(plan).reverse());second.supplementalChecks.samplingPlans=[reordered,{...plan,id:crypto.randomUUID()}];
    const merged=accessLensSettings.mergeSameScanEvidence(second,first,7);
    const normalized=accessLensSettings.normalizeEvidence(merged);
    const contradictory=structuredClone(base);contradictory.supplementalChecks.samplingPlans=[{...plan,approvedAt:new Date(Date.parse(at)+1000).toISOString()}];
    let conflict;try{accessLensSettings.mergeSameScanEvidence(contradictory,first,7);}catch(error){conflict=error.code;}
    return {normalized,conflict};
  });
  expect(result.normalized.supplementalChecks.samplingPlans).toHaveLength(2);expect(result.normalized.supplementalChecks.applicabilityReopened).toEqual(['1.2.2']);
  expect(result.normalized.supplementalChecks.applicabilityInvalidatedAt).toBeTruthy();expect(result.normalized.supplementalChecks.applicabilityScope.status).toBe('no-additional-media');
  expect(result.normalized.manualChecks).toBeUndefined();expect(result.conflict).toBe('REPORT_CONFLICT');
});
