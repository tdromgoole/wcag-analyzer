const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function load(page, mode = 'complete') {
  await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/hover/${mode}.html`);
  for (const file of ['export.js','workflow.js','features.js','checks.js','save-settings.js','recovery.js','compact-evidence.js']) await page.addScriptTag({path:path.resolve(file)});
}

async function app(page) {
  const cdp = await page.context().newCDPSession(page), commands = [];
  let detached = 0, onDetach, onEvent;
  const settings = {
    read: key => page.evaluate(key => accessLensSettings.read(key), key),
    write: (value,key) => page.evaluate(({value,key})=>accessLensSettings.write(value,key),{value,key}),
    auditor: () => page.evaluate(()=>accessLensSettings.auditor()),
    normalizeEvidence: value => value, // Actual preservation below invokes the browser's strict intake.
    retainSnapshot: (report,filename)=>page.evaluate(({report,filename})=>accessLensSettings.retainSnapshot(report,filename),{report,filename}),
    retainedSnapshots: ()=>page.evaluate(()=>accessLensSettings.retainedSnapshots()),
    tooltipPairSuggestions:(filename,report,includeArchive)=>page.evaluate(({filename,report,includeArchive})=>accessLensSettings.tooltipPairSuggestions(filename,report,includeArchive),{filename,report,includeArchive}),
    snapshotIdentity: (report,filename)=>page.evaluate(({report,filename})=>accessLensSettings.snapshotIdentity(report,filename),{report,filename})
  };
  const context = vm.createContext({ crypto: require('node:crypto').webcrypto, URL, structuredClone, setTimeout, clearTimeout,
    accessLensSettings: settings, accessLensFeatures:{policy:()=>({})},
    chrome:{tabs:{get:async()=>({active:true})},permissions:{contains:async()=>true},debugger:{
      attach:async()=>{},detach:async()=>{detached++;},sendCommand:async(_,method,params)=>{commands.push(method);return cdp.send(method,params);},
      onDetach:{addListener(fn){onDetach=fn;}},onEvent:{addListener(fn){onEvent=fn;}}
    }}
  });
  for (const file of ['export.js','workflow.js','tooltip-background.js']) vm.runInContext(fs.readFileSync(path.resolve(file),'utf8'),context);
  const filename = `access-lens-${'a'.repeat(64)}.json`, sender={tab:{id:7},frameId:0,documentId:'synthetic-doc',url:page.url()};
  const report = await page.evaluate(()=>({schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:new Date().toISOString(),pagePath:location.href,privacy:{mode:'content-free'},
    completeness:{status:'completed-for-scope'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:accessLensChecks.snapshot()}));
  const target = report.supplementalChecks.checks.find(item=>item.id==='tooltip-content').observations.find(item=>item.measurements.tooltipTriggerReference)?.target;
  return {driver:context.accessLensTooltipDriver,context,commands,report,target,filename,sender,cdp,
    send(action,fields={}){return this.driver.handle({action,filename,...fields},sender);},
    detached:()=>detached,detachEvent:()=>onDetach({tabId:7}),navigateEvent:()=>onEvent({tabId:7},'Page.navigatedWithinDocument',{})};
}

test('passive tooltip discovery includes hidden declarations and associated triggers without changing page state or exporting content', async ({page})=>{
  await load(page);
  const result=await page.evaluate(()=>{
    const before=document.getElementById('popup').hidden,active=document.activeElement;
    const check=accessLensChecks.snapshot().checks.find(item=>item.id==='tooltip-content');
    return {check,unchanged:before===document.getElementById('popup').hidden&&active===document.activeElement};
  });
  expect(result.unchanged).toBe(true);expect(result.check.observations).toHaveLength(2);
  expect(result.check.observations.some(item=>item.measurements.tooltipRole&&!item.measurements.rendered)).toBe(true);
  expect(result.check.observations.some(item=>item.measurements.tooltipTriggerReference&&item.measurements.singleTooltipReference)).toBe(true);
  expect(JSON.stringify(result)).not.toMatch(/Cedar|woodland|aria-describedby|"popup"/);
});

test('passive discovery excludes native titles and static help, handles shadow references and discloses reference limits',async({page})=>{
  await load(page,'static');
  const result=await page.evaluate(()=>{
    const pick=()=>accessLensChecks.snapshot().checks.find(item=>item.id==='tooltip-content');
    document.getElementById('trigger').title='PRIVATE_NATIVE_TITLE';
    const staticHelp=pick();
    const host=document.createElement('div');document.body.append(host);
    host.attachShadow({mode:'open'}).innerHTML='<button aria-describedby="PRIVATE_HELP">PRIVATE_TRIGGER</button><div id="PRIVATE_HELP" role="tooltip" hidden>PRIVATE_CONTENT</div>';
    const shadow=pick();
    const trigger=host.shadowRoot.querySelector('button');trigger.setAttribute('aria-describedby','PRIVATE_HELP '+Array.from({length:25},(_,i)=>'PRIVATE_EXTRA'+i).join(' '));
    return {staticHelp,shadow,limited:pick()};
  });
  expect(result.staticHelp.observations).toHaveLength(0);expect(result.shadow.observations).toHaveLength(2);
  expect(result.shadow.observations.every(item=>item.target.length===2)).toBe(true);
  expect(result.limited.truncated).toBe(true);
  expect(result.limited.observations.find(item=>item.measurements.tooltipTriggerReference).measurements.singleTooltipReference).toBe(false);
  expect(JSON.stringify(result)).not.toContain('PRIVATE');
});

for (const mode of ['complete','non-dismissible','non-hoverable','expires']) {
  test(`native active tooltip observations preserve ${mode} behavior as manual evidence`,async({page})=>{
    await load(page,mode);await page.bringToFront();
    await page.evaluate(()=>{window.nativeInputs=[];for(const type of ['mouseover','focusin','keydown','click'])document.addEventListener(type,event=>nativeInputs.push({type,trusted:event.isTrusted}));});
    const worker=await app(page);
    try {
      const begin=await worker.send('begin',{report:worker.report,target:worker.target});expect(begin.token).toBeTruthy();
      const result=await worker.send('run',{token:begin.token});
      expect(result.check.status).toBe('completed-for-scope');expect(result.check.observations).toHaveLength(7);
      expect(result.check.popupTarget).toHaveLength(1);expect(result.check.popupTarget).not.toEqual(result.check.target);
      const stages=Object.fromEntries(result.check.observations.map(item=>[item.measurements.phase,item.measurements]));
      expect(stages['hover-trigger'].popupVisible).toBe(true);expect(stages['focus-trigger'].popupVisible).toBe(true);
      expect(stages['hover-popup'].popupVisible).toBe(mode!=='non-hoverable');
      expect(stages['hover-dwell'].popupVisible).toBe(['complete','non-dismissible'].includes(mode));
      expect(stages['focus-dwell'].popupVisible).toBe(mode!=='expires');
      expect(stages['focus-escape'].popupVisible).toBe(mode==='non-dismissible');
      expect(stages['focus-escape'].triggerFocused).toBe(true);
      expect(worker.detached()).toBe(1);expect(worker.driver.session).toBeNull();
      expect(worker.commands).toContain('Input.dispatchMouseEvent');expect(worker.commands).toContain('DOM.focus');
      expect(worker.commands).not.toContain('Input.insertText');
      const observed=await page.evaluate(async()=>({inputs:nativeInputs,stored:await accessLensSettings.read('tooltip-last-run'),bundle:await accessLensSettings.preservedEvidence(),compact:await accessLensSettings.expandCompactBundle(await accessLensSettings.compactEvidence())}));
      expect(observed.inputs.filter(item=>item.type==='click')).toHaveLength(0);expect(observed.inputs.every(item=>item.trusted)).toBe(true);
      expect(observed.stored.finalized).toBe(true);
      expect(observed.bundle.events.some(item=>item.eventType==='tooltip-interaction-evidence-preserved')).toBe(true);
      expect(observed.compact.some(item=>item.report.supplementalChecks.checks.some(check=>check.id==='tooltip-interaction'))).toBe(true);
      expect(JSON.stringify(observed.stored)).not.toMatch(/Cedar|woodland|"popup"/);
    } finally {if(worker.driver.session){worker.driver.stop();await worker.driver.finish(worker.driver.session);}await worker.cdp.detach();}
  });
}

test('native active tooltip testing preserves distinct trigger and popup paths inside an open shadow root',async({page})=>{
  await load(page);
  await page.evaluate(()=>{
    const group=document.getElementById('case-target'),host=document.createElement('div');document.body.append(host);
    host.attachShadow({mode:'open'}).innerHTML='<style>#case-target{position:relative;width:200px}#popup{position:absolute;top:100%;left:0;width:250px;padding:12px;background:white;border:1px solid black}#popup[hidden]{display:none}</style>';
    host.shadowRoot.append(group);host.scrollIntoView({block:'center'});
  });
  const worker=await app(page);
  try{
    const begin=await worker.send('begin',{report:worker.report,target:worker.target});
    const result=await worker.send('run',{token:begin.token});
    expect(result.check.status).toBe('completed-for-scope');
    expect(result.check.target).toHaveLength(2);expect(result.check.popupTarget).toHaveLength(2);
    expect(result.check.popupTarget).not.toEqual(result.check.target);
    expect(result.check.observations.find(item=>item.measurements.phase==='focus-escape').measurements).toMatchObject({popupVisible:false,triggerFocused:true});
  }finally{if(worker.driver.session){worker.driver.stop();await worker.driver.finish(worker.driver.session);}await worker.cdp.detach();}
});

test('canceling active preparation preserves an interrupted attempt without sending page input',async({page})=>{
  await load(page);const worker=await app(page);
  try{
    const begin=await worker.send('begin',{report:worker.report,target:worker.target});const session=worker.driver.session;
    expect((await worker.send('cancel',{token:begin.token})).ok).toBe(true);await worker.driver.finish(session);
    const stored=await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'));
    expect(stored.check).toMatchObject({status:'interrupted',reason:'stopped-by-user',observations:[]});expect(stored.finalized).toBe(true);
    expect(worker.commands.some(method=>method.startsWith('Input.'))).toBe(false);
  }finally{await worker.cdp.detach();}
});

test('tooltip intake rejects unsafe targets and enforces debugger ownership',async({page})=>{
  await load(page);const worker=await app(page);
  try{
    let rejected=false;try{await worker.send('begin',{report:worker.report,target:['#PRIVATE_ID']});}catch{rejected=true;}
    expect(rejected).toBe(true);expect(worker.driver.session).toBeNull();
    worker.context.accessLensKeyboardDriver={session:{}};
    expect((await worker.send('begin',{report:worker.report,target:worker.target})).error).toContain('Another debugger');
    expect(worker.commands).toEqual([]);
  }finally{await worker.cdp.detach();}
});

test('canceling a running native probe stops subsequent input and preserves partial observations',async({page})=>{
  await load(page);const worker=await app(page);
  try{
    const begin=await worker.send('begin',{report:worker.report,target:worker.target});
    const run=worker.send('run',{token:begin.token});
    await expect.poll(()=>worker.commands.filter(method=>method==='Input.dispatchMouseEvent').length).toBeGreaterThan(0);
    await worker.send('cancel',{token:begin.token});
    const result=await run;
    expect(result.check.status).toBe('interrupted');expect(result.check.reason).toBe('stopped-by-user');
    expect(worker.commands).not.toContain('DOM.focus');expect(worker.commands).not.toContain('Input.dispatchKeyEvent');
    expect((await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).finalized).toBe(true);
  }finally{if(worker.driver.session){worker.driver.stop();await worker.driver.finish(worker.driver.session);}await worker.cdp.detach();}
});

test('preparation cancellation holds ownership until a pending attach settles, then detaches only its own attachment',async({page})=>{
  await load(page);const worker=await app(page);let release,attached;
  const attaching=new Promise(resolve=>{attached=resolve;});
  worker.context.chrome.debugger.attach=async()=>{attached();await new Promise(resolve=>{release=resolve;});};
  try{
    const beginning=worker.send('begin',{report:worker.report,target:worker.target});await attaching;
    const token=worker.driver.session.token;
    await worker.send('cancel',{token});expect(worker.detached()).toBe(0);expect(worker.driver.session).not.toBeNull();
    release();expect((await beginning).error).toBeTruthy();expect(worker.detached()).toBe(1);expect(worker.driver.session).toBeNull();
    expect(worker.commands.some(method=>method.startsWith('Input.'))).toBe(false);
  }finally{release?.();await worker.cdp.detach();}
});

test('attachment failure preserves an interrupted attempt without detaching another debugger owner or exposing its error',async({page})=>{
  await load(page);const worker=await app(page);
  worker.context.chrome.debugger.attach=async()=>{throw new Error('PRIVATE_OTHER_OWNER');};
  try{
    const result=await worker.send('begin',{report:worker.report,target:worker.target});
    expect(result.error).toContain('Could not prepare');expect(JSON.stringify(result)).not.toContain('PRIVATE');
    expect(worker.detached()).toBe(0);expect(worker.driver.session).toBeNull();
    expect((await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).check.reason).toBe('driver-unavailable');
  }finally{await worker.cdp.detach();}
});

test('changing the tooltip association during native hover stops input and retains the incomplete source-bound attempt',async({page})=>{
  await load(page);const worker=await app(page);
  await page.evaluate(()=>{
    const replacement=document.createElement('div');replacement.id='PRIVATE_REPLACEMENT';replacement.setAttribute('role','tooltip');replacement.hidden=true;document.body.append(replacement);
    document.getElementById('trigger').addEventListener('mouseenter',()=>document.getElementById('trigger').setAttribute('aria-describedby','PRIVATE_REPLACEMENT'));
  });
  try{
    const begin=await worker.send('begin',{report:worker.report,target:worker.target});
    const result=await worker.send('run',{token:begin.token});
    expect(result.check).toMatchObject({status:'interrupted',reason:'target-changed',scanId:worker.report.scanId});
    expect(worker.commands).not.toContain('DOM.focus');expect(worker.commands).not.toContain('Input.dispatchKeyEvent');
    expect(JSON.stringify(result)).not.toContain('PRIVATE');
  }finally{if(worker.driver.session){worker.driver.stop();await worker.driver.finish(worker.driver.session);}await worker.cdp.detach();}
});

test('worker restart recovery finalizes the compact checkpoint before a subsequent test can replace it',async({page})=>{
  await load(page);const worker=await app(page);
  try{
    await worker.send('begin',{report:worker.report,target:worker.target});
    clearTimeout(worker.driver.session.timer);worker.driver.session=null; // Simulated worker loss: the checkpoint remains in real IDB.
    const result=await worker.driver.recover();expect(result.check.reason).toBe('browser-or-worker-restarted');expect(result.check.status).toBe('interrupted');
    const stored=await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'));expect(stored.finalized).toBe(true);
    expect((await page.evaluate(()=>accessLensSettings.preservedEvidence())).events.some(item=>item.eventType==='tooltip-interaction-evidence-preserved'&&item.reason==='browser-or-worker-restarted')).toBe(true);
  }finally{await worker.cdp.detach();}
});

test('unavailable recovery source blocks a new active run without replacing its compact checkpoint',async({page})=>{
  await load(page);const worker=await app(page);
  try{
    await worker.send('begin',{report:worker.report,target:worker.target});
    clearTimeout(worker.driver.session.timer);worker.driver.session=null;
    const before=await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'));
    worker.context.accessLensSettings.retainedSnapshots=async()=>({});
    const result=await worker.send('begin',{report:worker.report,target:worker.target});
    expect(result.code).toBe('TOOLTIP_RECOVERY_BLOCKED');
    expect(await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).toEqual(before);
    expect(worker.driver.session).toBeNull();
  }finally{await worker.cdp.detach();}
});

test('failed final preservation keeps its checkpoint recoverable and blocks replacement until recovery succeeds',async({page})=>{
  await load(page);const worker=await app(page);
  const retain=worker.context.accessLensSettings.retainSnapshot;
  try{
    const begin=await worker.send('begin',{report:worker.report,target:worker.target}),session=worker.driver.session;
    worker.context.accessLensSettings.retainSnapshot=async()=>{throw new Error('Synthetic full preservation store');};
    await worker.send('cancel',{token:begin.token});
    let failure;try{await worker.driver.finish(session);}catch(error){failure=error.message;}expect(failure).toContain('Synthetic full');
    expect(worker.driver.session).toBeNull();expect(worker.detached()).toBe(1);
    const checkpoint=await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'));expect(checkpoint.finalized).toBe(false);
    expect((await worker.send('begin',{report:worker.report,target:worker.target})).code).toBe('TOOLTIP_RECOVERY_BLOCKED');
    expect(await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).toEqual(checkpoint);
    worker.context.accessLensSettings.retainSnapshot=retain;
    await worker.driver.recover();expect((await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).finalized).toBe(true);
  }finally{worker.context.accessLensSettings.retainSnapshot=retain;await worker.cdp.detach();}
});

test('same-scan stale saves preserve the newer active run and original run history independently',async({page})=>{
  await load(page);const worker=await app(page);
  try{
    const begin=await worker.send('begin',{report:worker.report,target:worker.target}),session=worker.driver.session;
    await worker.send('cancel',{token:begin.token});await worker.driver.finish(session);
    const result=await page.evaluate(async({report,filename})=>{
      const stored=await accessLensSettings.read('tooltip-last-run'),now=Date.now();report.scannedAt=new Date(now-60000).toISOString();
      const old=structuredClone(report),recent=structuredClone(report);
      const first={...stored.check,recordedAt:new Date(now-30000).toISOString(),finishedAt:new Date(now-29000).toISOString()};
      const second={...stored.check,runId:crypto.randomUUID(),recordedAt:new Date(now-10000).toISOString(),finishedAt:new Date(now-9000).toISOString()};
      old.supplementalChecks.checks.push(first);recent.supplementalChecks.checks.push(second);
      await accessLensSettings.enqueue(recent,filename);await accessLensSettings.enqueue(old,filename);
      const current=(await accessLensSettings.pending())[filename].report.supplementalChecks.checks.find(item=>item.id==='tooltip-interaction');
      const events=(await accessLensSettings.preservedEvidence()).events.filter(item=>item.eventType==='tooltip-interaction-evidence-preserved');
      return {current,latest:second.runId,original:first.runId,runs:events.map(item=>item.runId)};
    },{report:worker.report,filename:worker.filename});
    expect(result.current.runId).toBe(result.latest);expect(result.runs).toContain(result.original);expect(result.runs).toContain(result.latest);
  }finally{await worker.cdp.detach();}
});

test('immutable submission preservation retains an older-ranked attempt instead of replacing it with the current winner',async({page})=>{
  await load(page);const worker=await app(page);
  try{
    const begin=await worker.send('begin',{report:worker.report,target:worker.target}),session=worker.driver.session;
    await worker.send('cancel',{token:begin.token});await worker.driver.finish(session);
    const original=await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'));
    const old={...original.check,runId:require('node:crypto').randomUUID(),recordedAt:'2026-11-23T12:00:01Z',finishedAt:'2026-11-23T12:00:02Z'};
    const newer={...original.check,recordedAt:'2026-11-23T12:00:05Z',finishedAt:'2026-11-23T12:00:06Z'};
    const report={...worker.report,scannedAt:'2026-11-23T12:00:00Z',supplementalChecks:{...worker.report.supplementalChecks,checks:[...worker.report.supplementalChecks.checks,newer]}};
    const sourceSnapshotId=await worker.context.accessLensSettings.retainSnapshot(report,worker.filename);
    await worker.driver.preserve({report,sourceSnapshotId,filename:worker.filename,check:old},true);
    const runs=await page.evaluate(async()=>(await accessLensSettings.preservedEvidence()).events.filter(event=>event.eventType==='tooltip-interaction-evidence-preserved').map(event=>event.runId));
    expect(runs).toContain(old.runId);expect(runs).toContain(newer.runId);
  }finally{await worker.cdp.detach();}
});

test('active tooltip validation rejects added content, forged completion and duplicate checks',async({page})=>{
  await load(page);const worker=await app(page);
  try{
    const begin=await worker.send('begin',{report:worker.report,target:worker.target}),session=worker.driver.session;
    await worker.send('cancel',{token:begin.token});await worker.driver.finish(session);
    const outcomes=await page.evaluate(()=>{
      return accessLensSettings.read('tooltip-last-run').then(({check})=>{
        const report={schemaVersion:'2.1',scanId:check.scanId,privacy:{mode:'content-free'},supplementalChecks:{checks:[check]}};
        const bad=[value=>{value.supplementalChecks.checks[0].sourceMetadata='PRIVATE';},
          value=>{value.supplementalChecks.checks[0].status='completed-for-scope';value.supplementalChecks.checks[0].reason='observation-window-complete';},
          value=>{value.supplementalChecks.checks.push(structuredClone(check));}];
        return bad.map(change=>{const value=structuredClone(report);change(value);try{accessLensSettings.normalizeEvidence(value);return false;}catch{return true;}});
      });
    });
    expect(outcomes).toEqual([true,true,true]);
  }finally{await worker.cdp.detach();}
});

test('inspector requires selection and Begin, then saves native observations without approving the criterion',async({page})=>{
  test.setTimeout(60000);
  await load(page);const worker=await app(page);
  await page.evaluate(()=>{
    const group=document.createElement('div');group.style.cssText='position:fixed;left:360px;top:150px;background:white;z-index:10';group.innerHTML='<button id="second-trigger" aria-describedby="second-popup">Other trail help</button><div id="second-popup" role="tooltip" hidden>Other synthetic help.</div>';
    document.querySelector('main').append(group);const trigger=group.querySelector('button'),popup=group.querySelector('div');
    trigger.addEventListener('mouseenter',()=>{popup.hidden=false;});trigger.addEventListener('mouseleave',()=>{popup.hidden=true;});
    trigger.addEventListener('focus',()=>{popup.hidden=false;});trigger.addEventListener('blur',()=>{popup.hidden=true;});
    document.addEventListener('keydown',event=>{if(event.key==='Escape')popup.hidden=true;});
  });
  await page.exposeFunction('tooltipBridge',message=>worker.driver.handle(message,worker.sender));
  await page.evaluate(()=>{
    window.chrome={runtime:{id:'synthetic-extension',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if(message.type==='access-lens-tooltip')return tooltipBridge(message);
      if(message.type==='access-lens-history')return accessLensSettings.history(message.filename,message.next);
      if(message.type==='access-lens-save')return accessLensSettings.saveRecoverable(message.report,message.automatic,message.filename,undefined,false,message.decisionsChanged);
      if(message.type==='access-lens-sitemap')return {nodes:{}};
      return {};
    }}};
  });
  try{
    for(const file of [require.resolve('axe-core/axe.min.js'),...['inspection.js','content.js'].map(name=>path.resolve(name))])await page.addScriptTag({path:file});
    const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
    await ui.locator('#viewSelect').selectOption('Additional checks');await expect(ui.locator('#runTooltip')).toBeDisabled();
    await ui.locator('#tooltipTrigger').selectOption({index:1});await ui.locator('#runTooltip').click();
    await expect(ui.getByRole('dialog',{name:'Prepare active tooltip test'})).toBeVisible();
    await expect(ui.locator('#beginTooltip')).toBeFocused();await expect(ui.locator('#beginTooltip')).toHaveAttribute('aria-describedby','tooltipInstructions');
    expect(worker.commands.some(method=>method.startsWith('Input.'))).toBe(false);
    await ui.locator('#beginTooltip').click();await expect(ui.locator('#stopTooltip')).toBeVisible();
    await expect(ui.locator('#stopTooltip')).toHaveCount(0,{timeout:15000});
    await expect(ui.locator('[data-check="tooltip-interaction"] > summary')).toContainText('7 review candidate');
    await expect(ui.locator('#runTooltip')).toBeFocused();
    const firstRun=(await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).check.runId;
    await ui.locator('#tooltipTrigger').selectOption({index:2});await ui.locator('#runTooltip').click();await ui.locator('#beginTooltip').click();
    await expect(ui.locator('#stopTooltip')).toHaveCount(0,{timeout:15000});
    await expect(ui.locator('[data-check="tooltip-interaction"]')).toHaveCount(2);
    const secondCheck=(await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).check;expect(secondCheck.status).toBe('completed-for-scope');expect(secondCheck.observations).toHaveLength(7);const secondRun=secondCheck.runId;
    await ui.locator('#tooltipTrigger').selectOption({index:1});await ui.locator('#runTooltip').click();await ui.locator('#beginTooltip').click();
    await expect(ui.locator('#stopTooltip')).toHaveCount(0,{timeout:15000});
    await expect(ui.locator('[data-check="tooltip-interaction"]')).toHaveCount(2);
    const snapshots=await page.evaluate(()=>accessLensSettings.retainedSnapshots());
    const allRuns=Object.values(snapshots).flatMap(entry=>entry.report.supplementalChecks.checks.filter(check=>check.id==='tooltip-interaction').map(check=>check.runId));
    expect(allRuns).toContain(firstRun);expect(allRuns).toContain(secondRun);
    await ui.locator('#viewSelect').selectOption('Manual');
    await expect(ui.locator('[data-check="1.4.13"]')).toHaveValue('not-tested');
    await expect(ui.locator('.criterion-evidence[data-criterion="1.4.13"]')).toContainText(/^needs-review/);
    await ui.locator('#viewSelect').selectOption('Additional checks');
    await ui.locator('#runTooltip').click();await ui.locator('#beginTooltip').click();
    await expect(ui.locator('#stopTooltip')).toBeVisible();
    await page.evaluate(()=>window.__accessLens()); // Same close action used by the browser toolbar.
    await expect(page.locator('#access-lens-extension')).toHaveCount(0);
    await expect.poll(()=>worker.driver.session).toBeNull();
    const interrupted=await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'));
    expect(interrupted.finalized).toBe(true);expect(interrupted.check.status).toBe('interrupted');
    expect(await page.evaluate(()=>Boolean(globalThis.__accessLensScanLock))).toBe(false);
  }finally{if(worker.driver.session){worker.driver.stop();await worker.driver.finish(worker.driver.session);}await worker.cdp.detach();}
});


async function unmarkedPair(page) {
  return page.evaluate(()=>{
    const trigger=document.getElementById('trigger'),popup=document.getElementById('popup');
    trigger.removeAttribute('aria-describedby');popup.removeAttribute('role');
    return {target:accessLensChecks.target(trigger),popupTarget:accessLensChecks.target(popup),selectionSource:'auditor-selected-pair',pairConfirmed:true};
  });
}

test('explicit unmarked pairs use native observations and preserve selection provenance in snapshots, events and compact bundles',async({page})=>{
  await load(page);const pair=await unmarkedPair(page),worker=await app(page);await page.bringToFront();
  try{
    const prepared=await worker.send('begin',{report:worker.report,...pair});expect(prepared.error).toBeUndefined();
    expect(worker.commands.some(method=>method.startsWith('Input.'))).toBe(false);
    const result=await worker.send('run',{token:prepared.token});expect(result.check.status).toBe('completed-for-scope');
    expect(result.check.selectionSource).toBe('auditor-selected-pair');expect(result.check.observations).toHaveLength(7);
    expect(result.check.popupTarget).toEqual(pair.popupTarget);
    const evidence=await page.evaluate(async()=>({events:(await accessLensSettings.preservedEvidence()).events,
      reports:await accessLensSettings.expandCompactBundle(await accessLensSettings.compactEvidence())}));
    expect(evidence.events.some(event=>event.runId===result.check.runId && event.selectionSource==='auditor-selected-pair')).toBe(true);
    expect(evidence.reports.some(entry=>entry.report.supplementalChecks.checks.some(check=>check.runId===result.check.runId && check.selectionSource==='auditor-selected-pair'))).toBe(true);
    expect(JSON.stringify(evidence)).not.toMatch(/Cedar|woodland|aria-describedby/);
  }finally{worker.driver.stop();await worker.cdp.detach();}
});

test('custom pairing requires explicit confirmation and different structural elements before debugger attachment',async({page})=>{
  await load(page);const pair=await unmarkedPair(page),worker=await app(page);
  try{
    for(const fields of [{...pair,pairConfirmed:false},{...pair,popupTarget:pair.target},{...pair,selectionSource:'inferred-handler'}, {...pair,selectionSource:undefined}]){
      const result=await worker.send('begin',{report:worker.report,...fields});expect(result.error).toBeTruthy();
    }
    expect(worker.driver.session).toBeNull();expect(worker.commands).toEqual([]);
    expect(Object.keys(await page.evaluate(()=>accessLensSettings.retainedSnapshots()))).toHaveLength(0);
  }finally{await worker.cdp.detach();}
});

test('explicit pairing stops on replaced popup identity and preserves the originally selected paths',async({page})=>{
  await load(page);const pair=await unmarkedPair(page),worker=await app(page);await page.bringToFront();
  try{
    const prepared=await worker.send('begin',{report:worker.report,...pair});
    await page.evaluate(()=>{const popup=document.getElementById('popup');popup.replaceWith(popup.cloneNode(true));});
    const result=await worker.send('run',{token:prepared.token});expect(result.check.reason).toBe('target-changed');
    expect(result.check.selectionSource).toBe('auditor-selected-pair');expect(result.check.popupTarget).toEqual(pair.popupTarget);
    expect(result.check.observations).toHaveLength(0);expect(worker.commands.some(method=>method.startsWith('Input.'))).toBe(false);
  }finally{worker.driver.stop();await worker.cdp.detach();}
});

test('explicit pair provenance is typed, rejects raw metadata and remains optional for legacy evidence',async({page})=>{
  await load(page);const pair=await unmarkedPair(page),worker=await app(page);
  try{
    const prepared=await worker.send('begin',{report:worker.report,...pair});await worker.send('cancel',{token:prepared.token});
    await expect.poll(()=>worker.driver.session).toBeNull();
    const result=await page.evaluate(()=>{
      return accessLensSettings.read('tooltip-last-run').then(({check})=>{
        const legacy={...check};delete legacy.selectionSource;
        const invalid=[{...check,selectionSource:'PRIVATE_SOURCE'},{...check,popupTarget:null},{...check,popupTarget:check.target},{...check,applicationSource:'PRIVATE_SOURCE'}];
        return {legacy:accessLensTooltipInteraction(legacy),rejected:invalid.map(value=>{try{accessLensTooltipInteraction(value);return false;}catch{return true;}})};
      });
    });expect(result.legacy.selectionSource).toBeUndefined();expect(result.rejected).toEqual([true,true,true,true]);
  }finally{worker.driver.stop();await worker.cdp.detach();}
});

test('custom pair chooser includes hidden popups, requires confirmation and sends no page input until Begin',async({page})=>{
  test.setTimeout(45000);await load(page);const pair=await unmarkedPair(page),worker=await app(page);
  await page.exposeFunction('tooltipBridge',message=>worker.driver.handle(message,worker.sender));
  await page.evaluate(()=>{window.chrome={runtime:{id:'synthetic-extension',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
    if(message.type==='access-lens-tooltip')return tooltipBridge(message);
    if(message.type==='access-lens-history')return {enabled:false};
    if(message.type==='access-lens-save')return accessLensSettings.saveRecoverable(message.report,message.automatic,message.filename,undefined,false,message.decisionsChanged);
    if(message.type==='access-lens-sitemap')return {nodes:{}};return {};
  }}};});
  try{
    for(const file of [require.resolve('axe-core/axe.min.js'),path.resolve('inspection.js'),path.resolve('content.js')])await page.addScriptTag({path:file});
    const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();await ui.locator('#viewSelect').selectOption('Additional checks');
    await ui.locator('#chooseTooltipPair').click();const dialog=ui.getByRole('dialog',{name:'Choose custom tooltip pair'});
    await expect(dialog).toBeVisible();await expect(dialog).not.toContainText('Cedar');
    const values=await page.evaluate(({target,popupTarget})=>{
      const root=document.getElementById('access-lens-extension').shadowRoot;
      return ['Trigger','Popup'].map((name,index)=>[...root.getElementById('tooltipPair'+name).options].find(option=>option.textContent===[target,popupTarget][index].join(' → '))?.value);
    },pair);expect(values.every(Boolean)).toBe(true);
    await ui.locator('#tooltipPairTrigger').selectOption(values[0]);await ui.locator('#tooltipPairPopup').selectOption(values[1]);
    await expect(ui.locator('#useTooltipPair')).toBeDisabled();expect(worker.commands).toEqual([]);
    await ui.locator('#tooltipPairConfirmed').check();await ui.locator('#useTooltipPair').click();await expect(dialog).toHaveCount(0);
    await expect(ui.locator('#tooltipPairSummary')).toContainText('Auditor-selected popup');
    await ui.locator('#runTooltip').click();await expect(ui.locator('#tooltipInstructions')).toContainText('Auditor-selected pair');
    expect(worker.commands.some(method=>method.startsWith('Input.'))).toBe(false);
    await ui.locator('#beginTooltip').click();await expect(ui.locator('#stopTooltip')).toHaveCount(0,{timeout:15000});
    await expect(ui.locator('[data-check="tooltip-interaction"]')).toContainText('Auditor-selected trigger/popup pair');
    const record=(await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).check;
    expect(record.status).toBe('completed-for-scope');expect(record.selectionSource).toBe('auditor-selected-pair');
    await ui.locator('#chooseTooltipPair').click();await ui.getByRole('button',{name:'Cancel selection',exact:true}).click();
    await expect(ui.locator('#chooseTooltipPair')).toBeFocused();
    await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();await expect(ui.locator('#tooltipPairSummary')).toHaveCount(0);
  }finally{worker.driver.stop();await worker.cdp.detach();}
});


test('explicit pair can bind a hidden popup in a separate open shadow root without relying on ARIA references',async({page})=>{
  await load(page);await unmarkedPair(page);
  const pair=await page.evaluate(()=>{
    const popup=document.getElementById('popup'),host=document.createElement('div');document.body.append(host);host.attachShadow({mode:'open'}).append(popup);
    return {target:accessLensChecks.target(document.getElementById('trigger')),popupTarget:accessLensChecks.target(popup),selectionSource:'auditor-selected-pair',pairConfirmed:true};
  });const worker=await app(page);
  try{
    const prepared=await worker.send('begin',{report:worker.report,...pair});expect(prepared.error).toBeUndefined();
    await worker.send('cancel',{token:prepared.token});await expect.poll(()=>worker.driver.session).toBeNull();
    const check=(await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).check;
    expect(check.popupTarget).toHaveLength(2);expect(check.popupTarget).toEqual(pair.popupTarget);
    expect(check.selectionSource).toBe('auditor-selected-pair');expect(worker.commands.some(method=>method.startsWith('Input.'))).toBe(false);
  }finally{worker.driver.stop();await worker.cdp.detach();}
});

test('custom selection refuses document containers without sending page input',async({page})=>{
  await load(page);const pair=await unmarkedPair(page),worker=await app(page);
  try{
    const body=await page.evaluate(()=>accessLensChecks.target(document.body));
    const result=await worker.send('begin',{report:worker.report,...pair,popupTarget:body});expect(result.error).toBeTruthy();
    expect(worker.commands.some(method=>method.startsWith('Input.'))).toBe(false);
    const check=(await page.evaluate(()=>accessLensSettings.read('tooltip-last-run'))).check;
    expect(check.status).toBe('interrupted');expect(check.popupTarget).toEqual(body);expect(check.selectionSource).toBe('auditor-selected-pair');
  }finally{worker.driver.stop();await worker.cdp.detach();}
});


test('pair chooser filters bounded paths, resets confirmation after edits, and rejects changed DOM before preparation',async({page})=>{
  await load(page);const pair=await unmarkedPair(page);
  const last=await page.evaluate(()=>{let last;for(let index=0;index<220;index++){last=document.createElement('div');last.hidden=true;document.body.append(last);}return accessLensChecks.target(last);});
  await page.evaluate(()=>{window.tooltipInputs=0;window.chrome={runtime:{id:'synthetic-extension',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
    if(message.type==='access-lens-tooltip' && message.action!=='suggestions')tooltipInputs++;if(message.type==='access-lens-history')return {enabled:false};
    if(message.type==='access-lens-sitemap')return {nodes:{}};return {};
  }}};});
  for(const file of [require.resolve('axe-core/axe.min.js'),path.resolve('inspection.js'),path.resolve('content.js')])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();await ui.locator('#viewSelect').selectOption('Additional checks');await ui.locator('#chooseTooltipPair').click();
  const dialog=ui.getByRole('dialog',{name:'Choose custom tooltip pair'});await expect(dialog).toContainText('Refine the path filter');
  await expect(ui.locator('#tooltipPairPopup option')).toHaveCount(201);
  await ui.locator('#tooltipPairPopupFilter').fill(last.join(' → '));await expect(ui.locator('#tooltipPairPopup option')).toHaveCount(2);
  await ui.locator('#tooltipPairTriggerFilter').fill(pair.target.join(' → '));await ui.locator('#tooltipPairTrigger').selectOption({index:1});
  await ui.locator('#tooltipPairPopup').selectOption({index:1});await ui.locator('#tooltipPairConfirmed').check();await expect(ui.locator('#useTooltipPair')).toBeEnabled();
  await ui.locator('#tooltipPairPopupFilter').fill(pair.popupTarget.join(' → '));await expect(ui.locator('#tooltipPairConfirmed')).not.toBeChecked();
  await ui.locator('#tooltipPairPopup').selectOption({index:1});await ui.locator('#tooltipPairConfirmed').check();
  await page.evaluate(()=>{const popup=document.getElementById('popup');popup.replaceWith(popup.cloneNode(true));});
  await ui.locator('#useTooltipPair').click();await expect(dialog.getByRole('alert')).toContainText('page or selection changed');await expect(ui.locator('#useTooltipPair')).toBeDisabled();
  expect(await page.evaluate(()=>tooltipInputs)).toBe(0);await ui.locator('#tooltipPairTrigger').press('Escape');await expect(dialog).toHaveCount(0);await expect(ui.locator('#chooseTooltipPair')).toBeFocused();
});
