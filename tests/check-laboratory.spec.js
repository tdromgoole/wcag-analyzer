const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {rows,validate}=require('../laboratory/check-inventory');
const base='http://127.0.0.1:4178/laboratory/';
const files=['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js','automation.js','contrast.js'];
const bridgedPages=new WeakSet();
async function open(page,item){
  await page.setViewportSize(item.viewport||{width:1280,height:800});
  const response=await page.goto(base+item.fixture);expect(response.status()).toBe(200);
  for(const step of item.steps||[])if(step.action==='press')await page.locator(step.target).press(step.key);else await page.locator(step.target).click();
  for(const file of [require.resolve('axe-core/axe.min.js'),...files.map(file=>path.resolve(file))])await page.addScriptTag({path:file});
}
async function inspect(page,row,side){
  return page.evaluate(async({row,side})=>{
    const item=row[side],results=await accessLensFeatures.runAxe(document);
    const raw=accessLensExport({results,inventory:accessLensInventory(),scannedAt:results.timestamp});
    const report=accessLensSettings.normalizeEvidence(raw);
    const resolve=target=>{let scope=document,node;for(const part of target){node=scope.querySelector(part);if(!node)return null;scope=node.shadowRoot||node;}return node;};
    const target=item.target?document.querySelector(item.target):document.documentElement;
    const buckets=Object.fromEntries(['passes','violations','incomplete','inapplicable'].map(bucket=>{
      const rule=report.results[bucket].find(rule=>rule.id===row.id);
      return [bucket,{rulePresent:!!rule,total:rule?.nodes.length||0,targetCount:rule?.nodes.filter(node=>resolve(node.target)===target).length||0,targets:rule?.nodes.map(node=>node.target)||[]}];
    }));
    return {buckets,hasTarget:!!target,normalized:true,coverage:accessLensWorkflow.coverage(report).criteria.filter(c=>row.criteria.includes(c.id)).map(c=>({id:c.id,status:c.status})),
      summary:Object.entries(buckets).filter(([,value])=>value.rulePresent).map(([name,value])=>`${name} ${value.targetCount} target / ${value.total} total`).join(', ')||'rule absent',
      diagnostics:results.accessLensEngineDiagnostics};
  },{row,side});
}
async function attach(info,record){await info.attach('check-lab-result',{contentType:'application/json',body:Buffer.from(JSON.stringify(record))});}

test('Reflow inventory has one row per emitted check and no missing fixture files',async({page})=>{
  expect(validate().missing).toEqual([]);
  expect(rows.filter(row=>row.kind==='axe')).toHaveLength(71);
  await open(page,{fixture:'fixtures/checks/applicability-empty.html'});
  const actual=await page.evaluate(()=>({passive:accessLensChecks.snapshot().checks.map(c=>c.id),extended:accessLensAutomation.snapshot().map(c=>c.id)}));
  expect([...actual.passive].sort()).toEqual(rows.filter(row=>row.kind==='passive').map(row=>row.id).sort());
  expect([...actual.extended].sort()).toEqual(rows.filter(row=>row.executor==='extended').map(row=>row.id).sort());
});

for(const row of rows.filter(row=>row.kind==='axe'))test(`check lab ${row.key}`,async({page},info)=>{
  const record={key:row.key,actual:{},status:'could-not-run'};
  try{
    for(const side of ['good','bad']){await open(page,row[side]);record.actual[side]=await inspect(page,row,side);}
    const good=record.actual.good,bad=record.actual.bad;
    const goodMatched=good.hasTarget&&good.buckets[row.good.bucket].targetCount>0;
    const badMatched=bad.hasTarget&&bad.buckets[row.bad.bucket].targetCount===row.bad.count;
    record.status=goodMatched&&badMatched?(row.decision==='reviewer'?'verified-review-routing':'verified-automatic-pair'):
      !goodMatched?(good.buckets.violations.targetCount?'unexpected-failure':'could-not-run'):'unexpected-pass';
    record.gap=goodMatched&&badMatched?'':`Good must be evaluated and pass; bad must produce ${row.bad.bucket} on ${row.bad.target}. Inspect actual buckets; inapplicable is not pass.`;
    expect.soft(goodMatched,'Good target must be evaluated with a nonempty expected result (automatic checks require pass)').toBe(true);
    expect.soft(badMatched,'Bad target must receive the specific expected finding').toBe(true);
  }catch(error){record.gap=error.message.slice(0,1500);throw error;}
  finally{await attach(info,record);}
});

async function inspector(page){
  await page.evaluate(()=>{
    window.labSaved=[];
    window.chrome={runtime:{id:'check-lab',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if(message.type==='access-lens-save'){labSaved.push(accessLensSettings.normalizeEvidence(message.report));return {skipped:true};}
      return {};
    }}};
  });
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual');
  return ui;
}
async function recordDecision(page,ui,id,status){
  await ui.locator(`[data-check="${id}"]`).selectOption(status);
  await expect.poll(()=>page.evaluate(({id,status})=>labSaved.some(report=>report.manualChecks[id]?.status===status),{id,status})).toBe(true);
  return page.evaluate(id=>{const report=labSaved.filter(report=>report.manualChecks[id]).at(-1);const coverage=report.wcagCoverage?.criteria.find(c=>c.id===id)?.status||report.wcagCoverage?.scopeChecks?.find(c=>c.id===id)?.status;return {decision:report.manualChecks[id],coverage,summary:'saved '+report.manualChecks[id].status+(coverage?'; final coverage '+coverage:'; grouped reviewer decision')};},id);
}

for(const row of rows.filter(row=>row.kind==='manual'))test(`check lab reviewer ${row.id}`,async({page},info)=>{
  const record={key:row.key,actual:{},status:'could-not-run'};
  try{
    for(const [side,status]of [['good','pass'],['bad','fail']]){
      await open(page,row[side]);const ui=await inspector(page);
      record.actual[side]=await recordDecision(page,ui,row.id,status);
      expect(record.actual[side].decision.status).toBe(status);
      expect(record.actual[side].decision.checkedAt).toBeTruthy();
    }
    record.status='verified-decision-recording';
    record.gap='Synthetic reviewer input only. Fixture condition and actual accessibility still need human evaluation; no automated conformance decision is claimed.';
  }finally{await attach(info,record);}
});

for(const row of rows.filter(row=>!['axe','manual'].includes(row.kind)))test(`check lab evidence ${row.key}`,async({page},info)=>{
  const record={key:row.key,actual:{},status:'could-not-run'};
  try{
    for(const side of ['good','bad']){
      await open(page,row[side]);
      const native=['native','guided'].includes(row.executor);
      const observed=await page.evaluate(async({row,side,native})=>{
        const results=await accessLensFeatures.runAxe(document);
        const report=accessLensExport({results,inventory:accessLensInventory(),scannedAt:results.timestamp});
        let check;
        if(row.executor==='passive')check=report.supplementalChecks.checks.find(c=>c.id===row.id);
        if(row.executor==='inventory')check={id:row.id,status:'completed-for-scope',observations:report.inventory.alerts.find(c=>c.id===row.id)?.nodes||[],reviewRequired:true};
        if(row.executor==='extended'){
          await accessLensFeatures.runAutomaticChecks(report,{only:['extended-inventory']});
          check=report.supplementalChecks.checks.find(c=>c.id===row.id);
        }
        if(row.executor==='components'){
          await accessLensFeatures.runAutomaticChecks(report,{only:['components']});
          check=report.supplementalChecks.checks.find(c=>c.id==='layout-components');
        }
        if(row.executor==='helper'){
          check=accessLensChecks.reviewAssistant(row.reviewId,{report});report.supplementalChecks.checks.push(check);
        }
        if(row.executor==='applicability'){
          check=report.supplementalChecks.automaticApplicability.find(c=>c.reasonCode===row.id);
          const present=!!check;
          return {present,summary:present?'observed-state absence recorded':'absence blocked',normalized:!!accessLensSettings.normalizeEvidence(report),correct:present===(side==='good')};
        }
        if(native)return {summary:'Fixture scanned; active tool driver not invoked',reason:'Native/guided action needs its dedicated interaction harness; no driver evidence manufactured.',normalized:!!accessLensSettings.normalizeEvidence(report)};
        const target=document.querySelector(row[side].target||'#case-target');
        const resolve=parts=>{let scope=document,node;for(const part of parts){node=scope.querySelector(part);if(!node)return null;scope=node.shadowRoot||node;}return node;};
        const scoped=check?.observations.filter(o=>resolve(o.target)===target)||[];
        return {check,scoped,hasTarget:!!target,normalized:!!accessLensSettings.normalizeEvidence(report),summary:check?`${check.status}; ${scoped.length} scoped / ${check.observations.length} total candidates; reviewer required`:'check not produced'};
      },{row,side,native});
      record.actual[side]=observed;
      if(row.executor==='layout'){
        // Exercised below by the real viewport bridge, including normal stage recording.
        record.actual[side]=await layout(page,row,side);
      }
    }
    if(['native','guided'].includes(row.executor))record.gap='Could not run the active tool in this check-level fixture harness. Browser scan alone does not verify this check; existing driver tests must be read separately.';
    else {
      for(const side of ['good','bad'])expect(record.actual[side].normalized).toBe(true);
      if(row.executor==='applicability')for(const side of ['good','bad'])expect(record.actual[side].correct).toBe(true);
      else for(const side of ['good','bad'])expect(record.actual[side].check,'Evidence producer must run').toBeTruthy();
      if(['extended','helper'].includes(row.executor))for(const side of ['good','bad'])expect(record.actual[side].check.reviewRequired).toBe(true);
      if(row.executor==='extended'){
        const good=record.actual.good,bad=record.actual.bad;
        if(row.id==='orientation-rules'){expect(good.check.observations[0].measurements.orientationRules).toBe(0);expect(bad.check.observations[0].measurements.hidingRules).toBeGreaterThan(0);}
        if(['alternative-patterns','timing-motion'].includes(row.id)){expect(good.scoped).toHaveLength(0);expect(bad.scoped.length).toBeGreaterThan(0);}
        if(row.id==='alternative-patterns')expect(bad.scoped[0].measurements.adjacentRepeat).toBe(true);
        if(row.id==='media-readiness'){expect(good.scoped[0].measurements.captionsTrackPresent).toBe(true);expect(bad.scoped[0].measurements.captionsTrackPresent).toBe(false);}
        if(row.id==='scope-evidence')for(const side of ['good','bad'])expect(record.actual[side].check.status).toBe('limited');
      }
      if(row.executor==='layout'){
        for(const side of ['good','bad'])expect(record.actual[side].stage.status).toBe('completed');
        expect(record.actual.good.check.observations).toHaveLength(0);
        expect(record.actual.bad.check.observations.length).toBeGreaterThan(0);
      }
      if(row.kind==='passive'||row.kind==='inventory'){
        const good=record.actual.good,bad=record.actual.bad;
        expect(good.hasTarget&&bad.hasTarget).toBe(true);
        const indicatorOnly=['horizontal-overflow','text-clipping','positive-tabindex','video-captions','autoplay-media','input-purpose','long-animation','fragment-navigation','alt-empty','alt-suspicious','alt-redundant'].includes(row.id);
        if(indicatorOnly){expect(good.scoped).toHaveLength(0);expect(bad.scoped.length,'Intended bad target must produce its specific evidence').toBeGreaterThan(0);}
        else {expect(good.scoped.length).toBeGreaterThan(0);expect(bad.scoped.length).toBeGreaterThan(0);}
        if(row.id==='keyboard-interaction'){expect(good.scoped[0].measurements.nativeInteractive).toBe(true);expect(bad.scoped[0].measurements.nativeInteractive).toBe(false);expect(bad.scoped[0].measurements.tabIndex).toBe(-1);}
        if(row.id==='visual-content'){expect(good.scoped[0].measurements.alternativeAttributePresent).toBe(true);expect(bad.scoped[0].measurements.alternativeAttributePresent).toBe(false);}
        if(row.id==='media-alternatives'){expect(good.scoped[0].measurements.captionsTrackPresent).toBe(true);expect(bad.scoped[0].measurements.captionsTrackPresent).toBe(false);}
        if(row.id==='form-review')for(const side of ['good','bad'])expect(record.actual[side].scoped[0].measurements.descriptionReferencePresent).toBe(true);
        // Both authored CSS sequences are candidates, and broken header references
        // require the engine/reviewer: candidate presence alone cannot decide them.
      }
      record.status=row.executor==='applicability'?'verified-applicability':'verified-assisted-evidence';record.gap=row.executor==='applicability'?'Only applicability of this observed DOM state is decided automatically; later and unvisited states are outside this result.':'Evidence production and normalization verified; semantic accuracy and exceptions require a reviewer.';
    }
  }finally{await attach(info,record);}
});

test('Reflow missing driver and interrupted run remain unresolved and restore the viewport',async({page},info)=>{
  await open(page,{fixture:'fixtures/checks/reflow-clipped-control.html'});
  if(!bridgedPages.has(page)){await page.exposeFunction('labResize',()=>page.setViewportSize({width:320,height:800}));await page.exposeFunction('labRestore',()=>page.setViewportSize({width:1280,height:800}));bridgedPages.add(page);}
  const actual=await page.evaluate(async()=>{
    const scan=await accessLensFeatures.runAxe(document),report=accessLensExport({results:scan,inventory:accessLensInventory(),scannedAt:scan.timestamp});
    await accessLensFeatures.runAutomaticChecks(report,{only:['reflow']});
    const unavailable=structuredClone(report.supplementalChecks.automaticRun);
    const controller=new AbortController();
    const interrupted=await accessLensChecks.reflow({resize:labResize,restore:labRestore,signal:controller.signal,settle:async()=>controller.abort()});
    report.supplementalChecks.checks.push(interrupted);
    const normalized=accessLensSettings.normalizeEvidence(report);
    return {unavailable,interrupted,width:innerWidth,coverage:accessLensWorkflow.coverage(normalized).criteria.find(c=>c.id==='1.4.10').status};
  });
  expect(actual.unavailable.tests[0].status).toBe('unavailable');expect(actual.interrupted.status).toBe('interrupted');expect(actual.width).toBe(1280);expect(['needs-review','not-tested']).toContain(actual.coverage);
  await info.attach('reflow-interruption-evidence',{contentType:'application/json',body:Buffer.from(JSON.stringify(actual))});
});

test('missing active drivers and a stopped engine never become automatic passes',async({page})=>{
  await open(page,{fixture:'fixtures/checks/reflow-clipped-control.html'});
  const actual=await page.evaluate(async()=>{
    const results=await accessLensFeatures.runAxe(document),report=accessLensExport({results,inventory:accessLensInventory(),scannedAt:results.timestamp});
    const stages=['orientation-portrait','orientation-landscape','reflow','browser-zoom-2','browser-zoom-4','listener-interaction','state-contrast','link-cues','declared-tooltips','bypass-behavior','page-set-comparison','keyboard'];
    await accessLensFeatures.runAutomaticChecks(report,{only:stages});
    const controller=new AbortController();controller.abort();let rejected=false;
    try{await accessLensFeatures.runAxe(document,{signal:controller.signal});}catch{rejected=true;}
    return {stages:report.supplementalChecks.automaticRun.tests,rejected,reflow:accessLensWorkflow.coverage(report).criteria.find(c=>c.id==='1.4.10').status};
  });
  expect(actual.stages).toHaveLength(12);expect(actual.stages.every(stage=>stage.status==='unavailable')).toBe(true);
  expect(actual.rejected).toBe(true);expect(actual.reflow).not.toBe('pass');
});

test('state contrast specimens have independently verified engine results',async({page},info)=>{
  const observations=[];
  for(const side of ['good','bad']){
    const item={fixture:`fixtures/checks/state-control-${side}.html`,target:'#case-target',steps:[]};
    await open(page,item);
    const row={id:'color-contrast',criteria:['1.4.3'],good:item,bad:item};
    for(const phase of ['hover','focus']){
      if(phase==='hover')await page.locator('#case-target').hover();
      else{await page.mouse.move(0,0);await page.locator('#case-target').focus();}
      const result=await inspect(page,row,side);observations.push({side,phase,...result});
      expect(result.buckets[side==='good'?'passes':'violations'].targetCount).toBeGreaterThan(0);
    }
  }
  await info.attach('state-contrast-oracle-evidence',{contentType:'application/json',body:Buffer.from(JSON.stringify(observations))});
});

async function layout(page,row,side){
  const original={width:1280,height:800};await page.setViewportSize(original);
  const sizes={reflow:{width:320,height:800},'orientation-portrait':{width:600,height:900},'orientation-landscape':{width:900,height:600}};
  if(!bridgedPages.has(page)){
    await page.exposeFunction('labResize',id=>page.setViewportSize(sizes[id]||original));
    await page.exposeFunction('labRestore',()=>page.setViewportSize(original));
    bridgedPages.add(page);
  }
  return page.evaluate(async({id,side})=>{
    const results=await accessLensFeatures.runAxe(document),report=accessLensExport({results,inventory:accessLensInventory(),scannedAt:results.timestamp});
    let measured;
    await accessLensFeatures.runAutomaticChecks(report,{only:[id],drivers:{resize:async()=>{await labResize(id);measured={innerWidth,clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth};},restoreViewport:labRestore}});
    const check=id==='text-spacing'?report.textSpacingTest:report.supplementalChecks.checks.find(c=>c.id===id);
    return {check,measured,restoredWidth:innerWidth,normalized:!!accessLensSettings.normalizeEvidence(report),stage:report.supplementalChecks.automaticRun.tests.find(t=>t.id===id),summary:check?`${check.status}; ${check.observations.length} candidates; measured width ${measured?.innerWidth??'text-stress'}`:'check missing'};
  },{id:row.id,side});
}

test('Reflow measures 320 CSS pixels: wrapping, horizontal scroll, and clipped required control without scrollbar',async({page},info)=>{
  const row=rows.find(r=>r.key==='assisted:reflow'),record={key:row.key,actual:{},status:'could-not-run',reflowStates:[]};
  try{
    for(const [name,fixture]of [['good','responsive/reflow-pass.html'],['bad','responsive/reflow-fail.html'],['clipped','checks/reflow-clipped-control.html']]){
      await open(page,{fixture:'fixtures/'+fixture});
      const observed=await layout(page,row,name);
      expect(observed.measured.innerWidth).toBe(320);expect(observed.measured.clientWidth).toBe(320);
      expect(observed.stage.status).toBe('completed');expect(observed.restoredWidth).toBe(1280);
      if(name==='good'){expect(observed.check.observations).toHaveLength(0);expect(observed.measured.scrollWidth).toBe(320);}
      else expect(observed.check.observations.length).toBeGreaterThan(0);
      if(name==='bad')expect(observed.measured.scrollWidth).toBeGreaterThan(320);
      if(name==='clipped'){
        expect(observed.measured.scrollWidth).toBe(320);
        const target=await page.evaluate(()=>accessLensChecks.target(document.querySelector('#case-target')));
        expect(observed.check.observations.some(o=>JSON.stringify(o.target)===JSON.stringify(target))).toBe(true);
      }
      observed.summary+=`; scroll width ${observed.measured.scrollWidth}`;
      record.reflowStates.push({name,fixture,...observed});if(name!=='clipped')record.actual[name]=observed;
    }
    record.status='verified-assisted-evidence';record.gap='320 CSS pixel measurement and exact required-control candidate verified; reviewer decides conformance.';
  }finally{await attach(info,record);}
});
