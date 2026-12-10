const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

async function setup(page,mode='correct'){
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(`<style>main{margin-left:420px}#modal{position:fixed;left:440px;top:160px;background:white;border:2px solid black;padding:25px}#modal[hidden]{display:none}</style><main><h1>Dialog fixture</h1><button id="opener">Open PRIVATE_DIALOG</button><button id="outside">Other control</button><div id="modal" role="dialog" aria-modal="true" aria-label="PRIVATE_NAME" hidden><button id="first">First</button><button id="middle">Middle</button><button id="last">Last</button></div></main>`);
  await page.evaluate(mode=>{
    const modal=document.querySelector('#modal'),opener=document.querySelector('#opener'),first=document.querySelector('#first'),last=document.querySelector('#last'),outside=document.querySelector('#outside');
    opener.onclick=()=>{modal.hidden=false;if(mode!=='entry-outside')first.focus();};
    modal.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&mode!=='no-escape'){modal.hidden=true;(mode==='wrong-return'?outside:opener).focus();}
      if(event.key==='Tab'){
        if(mode==='escapes'){event.preventDefault();outside.focus();return;}
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    });
    window.dialogInputs=[];for(const type of ['keydown','click','input'])document.addEventListener(type,event=>dialogInputs.push({type,key:event.key,trusted:event.isTrusted}));
  },mode);
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','keyboard.js','dialog.js','save-settings.js','recovery.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  await page.bringToFront();
  const cdp=await page.context().newCDPSession(page),commands=[];let detached=0;
  const context=vm.createContext({crypto:require('node:crypto').webcrypto,structuredClone,setTimeout,clearTimeout,
    accessLensSettings:{read:async()=>({})},accessLensFeatures:{policy:()=>({})},
    chrome:{tabs:{query:async()=>[{id:7}]},permissions:{contains:async()=>true},debugger:{attach:async()=>{},detach:async()=>{detached++;},sendCommand:async(_,method,params)=>{commands.push(method);return cdp.send(method,params);},onDetach:{addListener(){}},onEvent:{addListener(){}}}}});
  for(const file of ['export.js','dialog-background.js'])vm.runInContext(fs.readFileSync(path.resolve(file),'utf8'),context);
  const driver=context.accessLensDialogDriver,sender={tab:{id:7,windowId:1},frameId:0,documentId:'doc',url:page.url()};
  await page.exposeFunction('dialogDriver',message=>driver.handle(message,sender));
  await page.evaluate(()=>{window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
    if(message.type==='access-lens-dialog')return dialogDriver(message);
    if(message.type==='access-lens-save'){accessLensSettings.normalizeEvidence(message.report);return message.automatic?{skipped:true}:{download:true};}
    return {};
  }}};});
  return {driver,commands,detached:()=>detached,cdp};
}

for(const mode of ['correct','wrong-return','no-escape','escapes','entry-outside'])test(`dialog native keyboard observations: ${mode}`,async({page})=>{
  const app=await setup(page,mode);
  try{
    await page.evaluate(()=>{window.nextDialog=accessLensDialogs.watch({timeout:5000});});
    await page.locator('#opener').click();
    const result=await page.evaluate(async()=>{
      const selection=await nextDialog;dialogInputs.length=0;
      const {check,error}=await accessLensFeatures.sendRuntime({type:'access-lens-dialog',action:'run',runId:crypto.randomUUID(),scanId:crypto.randomUUID(),...selection});
      if(error)throw new Error(error);
      return {check,inputs:dialogInputs};
    });
    expect(result.check.dialogMeasurements[0].measurements.phase).toBe('entry');
    if(mode==='correct'){
      expect(result.check.status).toBe('completed-for-scope');expect(result.check.dialogMeasurements).toHaveLength(18);expect(result.check.observations).toHaveLength(0);
      expect(result.check.dialogMeasurements.at(-1).measurements.triggerReturned).toBe(true);
    }else if(mode==='wrong-return'||mode==='no-escape'){
      expect(result.check.status).toBe('completed-for-scope');expect(result.check.observations).toHaveLength(1);
      expect(result.check.observations[0].measurements.phase).toBe('escape');
      if(mode==='no-escape')expect(result.check.observations[0].measurements.dialogVisible).toBe(true);
      else expect(result.check.observations[0].measurements.triggerReturned).toBe(false);
    }else{
      expect(result.check.status).toBe('interrupted');expect(result.check.reason).toBe(mode==='escapes'?'focus-escaped':'initial-focus-outside');
      expect(result.check.observations).toHaveLength(1);
      expect(result.inputs.filter(event=>event.type==='keydown')).toHaveLength(mode==='escapes'?1:0);
    }
    expect(result.inputs.every(event=>event.trusted)).toBe(true);expect(result.inputs.some(event=>['click','input'].includes(event.type))).toBe(false);
    expect(JSON.stringify(result.check)).not.toContain('PRIVATE_');expect(app.detached()).toBe(1);
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('dialog watcher cancels without input and ignores already-visible or non-modal content',async({page})=>{
  const app=await setup(page);
  try{
    const result=await page.evaluate(async()=>{
      const controller=new AbortController(),pending=accessLensDialogs.watch({signal:controller.signal});controller.abort();let stopped;
      try{await pending;}catch(error){stopped=error.message;}
      const modal=document.querySelector('#modal');modal.hidden=false;modal.setAttribute('aria-modal','false');
      let timedOut;try{await accessLensDialogs.watch({timeout:150});}catch(error){timedOut=error.message;}
      return {stopped,timedOut,inputs:dialogInputs};
    });
    expect(result.stopped).toBe('watch-stopped');expect(result.timedOut).toBe('watch-timeout');expect(app.commands).toHaveLength(0);
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('inspector watches a user-opened modal and exports typed observations without approving criteria',async({page})=>{
  const app=await setup(page);
  try{
    await page.addScriptTag({path:path.resolve('content.js')});const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
    await ui.locator('#viewSelect').selectOption('Additional checks');await ui.locator('#watchDialog').click();
    await expect(ui.locator('#dialogWatchNotice')).toBeVisible();await page.locator('#opener').click();
    await expect(ui.locator('.supplemental[data-check="dialog-behavior"]')).toHaveCount(1);
    await expect(page.locator('#opener')).toBeFocused();
    const pending=page.waitForEvent('download');await ui.locator('#export').click();let text='';for await(const chunk of await(await pending).createReadStream())text+=chunk;
    const report=JSON.parse(text),check=report.supplementalChecks.checks.find(check=>check.id==='dialog-behavior');
    expect(check.status).toBe('completed-for-scope');expect(check.observations).toHaveLength(0);
    expect(report.wcagCoverage.criteria.find(item=>item.id==='2.4.3').status).not.toBe('pass');
    const preserved=await page.evaluate(report=>{const stale=structuredClone(report);stale.supplementalChecks.checks=stale.supplementalChecks.checks.filter(check=>check.id!=='dialog-behavior');accessLensSettings.mergeSameScanEvidence(stale,report,7);return stale.supplementalChecks.checks.find(check=>check.id==='dialog-behavior');},report);
    expect(preserved).toEqual(check);
    const rejected=await page.evaluate(report=>{accessLensSettings.normalizeEvidence(report);const check=report.supplementalChecks.checks.find(check=>check.id==='dialog-behavior');check.dialogMeasurements[0].measurements.privateContent='PRIVATE_SENTINEL';try{accessLensSettings.normalizeEvidence(report);return false;}catch{return true;}},report);
    expect(rejected).toBe(true);expect(text).not.toContain('PRIVATE_NAME');
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('native modal browser boundaries are not reported as escaped page focus',async({page})=>{
  const app=await setup(page);
  try{
    await page.evaluate(()=>{
      const old=document.querySelector('#modal'),dialog=document.createElement('dialog');dialog.id='modal';dialog.innerHTML=old.innerHTML;old.replaceWith(dialog);
      document.querySelector('#opener').onclick=()=>dialog.showModal();
      window.nextDialog=accessLensDialogs.watch({timeout:5000});
    });
    await page.locator('#opener').click();
    const result=await page.evaluate(async()=>{
      const selection=await nextDialog;
      return accessLensFeatures.sendRuntime({type:'access-lens-dialog',action:'run',runId:crypto.randomUUID(),scanId:crypto.randomUUID(),...selection});
    });
    expect(result.check.dialogMeasurements[0].measurements.nativeModal).toBe(true);
    expect(result.check.observations).toHaveLength(0);
    if(result.check.status==='interrupted')expect(result.check.reason).toBe('browser-boundary');
    else expect(result.check.dialogMeasurements.at(-1).measurements.triggerReturned).toBe(true);
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('already-visible modals are ignored until closed and reopened',async({page})=>{
  const app=await setup(page);
  try{
    await page.locator('#opener').click();
    await page.evaluate(()=>{window.nextDialog=accessLensDialogs.watch({timeout:5000});document.querySelector('#modal').hidden=true;});
    await page.locator('#opener').click();
    const selected=await page.evaluate(()=>nextDialog);
    expect(selected.target.at(-1)).toContain('div:nth-child(');
    expect(app.commands).toHaveLength(0);
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('cancellation releases the pending native key before detaching and holds debugger ownership',async()=>{
  let release,started;const pressed=new Promise(resolve=>{started=resolve;}),commands=[];
  const context=vm.createContext({crypto:require('node:crypto').webcrypto,structuredClone,setTimeout,clearTimeout,
    accessLensSettings:{read:async()=>({})},accessLensFeatures:{policy:()=>({})},
    chrome:{tabs:{query:async()=>[{id:7}]},permissions:{contains:async()=>true},debugger:{
      attach:async()=>{},detach:async()=>commands.push('detach'),sendCommand:async(_,method,params)=>{
        commands.push(method+(params?.type?':'+params.type:''));
        if(method==='Page.getFrameTree')return {frameTree:{frame:{url:'https://example.com/'}}};
        if(method==='Runtime.evaluate')return {result:{objectId:'binding'}};
        if(method==='Runtime.callFunctionOn')return {result:{value:{valid:true,available:true,target:['button:nth-child(1)'],measurements:{dialogVisible:true,nativeModal:false,declaredModal:true,focusInside:true,documentFocused:true,browserBoundary:false,frameBoundary:false,triggerConnected:true,triggerReturned:false}}}};
        if(method==='Input.dispatchKeyEvent'&&params.type==='rawKeyDown'){started();await new Promise(resolve=>{release=resolve;});}
      },onDetach:{addListener(){}},onEvent:{addListener(){}}
    }}});
  for(const file of ['export.js','dialog-background.js'])vm.runInContext(fs.readFileSync(path.resolve(file),'utf8'),context);
  const driver=context.accessLensDialogDriver,sender={tab:{id:7,windowId:1},frameId:0,documentId:'doc',url:'https://example.com/'},runId=require('node:crypto').randomUUID();
  const message={action:'run',runId,scanId:require('node:crypto').randomUUID(),target:['div:nth-child(1)'],triggerTarget:['button:nth-child(1)']};
  try{
    const pending=driver.handle(message,sender);await pressed;
    await driver.handle({action:'cancel',runId},{...sender,documentId:'other'});expect(commands).not.toContain('detach');
    const cancel=driver.handle({action:'cancel',runId},sender);
    expect((await driver.handle(message,sender)).error).toBeTruthy();release();await cancel;
    const result=await pending;expect(result.check.status).toBe('interrupted');expect(result.check.reason).toBe('stopped-by-user');
    expect(commands.indexOf('Input.dispatchKeyEvent:keyUp')).toBeLessThan(commands.indexOf('detach'));expect(driver.session).toBeNull();
  }finally{release?.();await driver.end();}
});

test('an opened dialog is tested automatically without a tool detour',async({page})=>{
  const app=await setup(page);
  try{
    await page.addScriptTag({path:path.resolve('content.js')});
    const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
    await expect(ui.locator('#viewSelect')).toHaveValue('Review');
    await ui.getByRole('button',{name:'Collapse sidebar',exact:true}).click();
    await page.locator('#opener').click();
    await expect(page.locator('#modal')).toBeHidden({timeout:15000});
    await expect(ui.locator('#scan')).toBeEnabled();
    await expect(ui.locator('#viewSelect')).toHaveValue('Review');
    await ui.locator('[data-queue=manual]').click();
    await expect(ui.locator('#reviewTask option')).toContainText(['Modal dialog behavior']);
    const pending=page.waitForEvent('download');await ui.locator('#export').click();
    let text='';for await(const chunk of await(await pending).createReadStream())text+=chunk;
    const report=JSON.parse(text),check=report.supplementalChecks.checks.find(check=>check.id==='dialog-behavior');
    expect(check.status).toBe('completed-for-scope');expect(check.dialogMeasurements).toHaveLength(18);
    expect(text).not.toContain('PRIVATE_');
    expect(report.manualChecks['2.1.2']?.status).not.toBe('pass');
  }finally{await app.driver.end();await app.cdp.detach();}
});
