const {test,expect,chromium}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
test('installed extension measures actual Chrome zoom without zooming another tab and restores the original setting',async()=>{
  test.setTimeout(45000);
  const extension=fs.mkdtempSync(path.join(os.tmpdir(),'access-lens-zoom-test-'));
  for(const file of require('../scripts/extension-files')){
    fs.mkdirSync(path.dirname(path.join(extension,file)),{recursive:true});
    fs.copyFileSync(path.resolve(file==='README.md'?'EXTENSION-README.md':file),path.join(extension,file));
  }
  // A disposable test-only manifest grants access solely to the local fixture.
  const manifest=JSON.parse(fs.readFileSync(path.join(extension,'manifest.json'),'utf8'));
  manifest.host_permissions=['http://127.0.0.1/*'];fs.writeFileSync(path.join(extension,'manifest.json'),JSON.stringify(manifest));
  let context;
  try{
    context=await chromium.launchPersistentContext('',{channel:'chrome',headless:true,viewport:null,ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging']});
    const protocol=await context.browser().newBrowserCDPSession();
    await protocol.send('Extensions.loadUnpacked',{path:extension});await protocol.detach();
    const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker',{timeout:10000});
    const page=await context.newPage(),other=await context.newPage();
    await page.goto('http://127.0.0.1:4178/zoom-main');await other.goto('http://127.0.0.1:4178/zoom-other');await page.bringToFront();
    const initial=await page.evaluate(()=>({width:innerWidth,height:innerHeight})),otherInitial=await other.evaluate(()=>innerWidth);
    for(const factor of [2,4]){
      const start=await worker.evaluate(async factor=>{
        const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
        const [{documentId}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>true});
        const sender={tab,frameId:0,documentId,url:tab.url};
        const result=await accessLensZoomDriver.handle({action:'begin',factor},sender);
        return {result,sender,actual:await chrome.tabs.getZoom(tab.id)};
      },factor);
      expect(start.result.error).toBeUndefined();expect(start.actual).toBeCloseTo(factor,6);
      await expect.poll(()=>page.evaluate(()=>innerWidth)).toBeLessThan(initial.width/factor+2);
      expect(await other.evaluate(()=>innerWidth)).toBe(otherInitial);
      const end=await worker.evaluate(async({sender,token})=>accessLensZoomDriver.handle({action:'end',token},sender),{sender:start.sender,token:start.result.token});
      expect(end.verified).toBe(true);
      await expect.poll(()=>page.evaluate(()=>innerWidth)).toBe(initial.width);
    }
  }finally{
    await context?.close();
    // Only the exact temporary directory allocated above is removed.
    if(path.dirname(extension)===os.tmpdir()&&path.basename(extension).startsWith('access-lens-zoom-test-'))fs.rmSync(extension,{recursive:true,force:true});
  }
});

test('installed extension preserves explicit sample approvals across pages without copying a Pass or clearing findings',async()=>{
  test.setTimeout(45000);
  const extension=fs.mkdtempSync(path.join(os.tmpdir(),'access-lens-zoom-test-'));
  for(const file of require('../scripts/extension-files')){fs.mkdirSync(path.dirname(path.join(extension,file)),{recursive:true});fs.copyFileSync(path.resolve(file==='README.md'?'EXTENSION-README.md':file),path.join(extension,file));}
  const manifest=JSON.parse(fs.readFileSync(path.join(extension,'manifest.json'),'utf8'));manifest.host_permissions=['http://127.0.0.1/*'];fs.writeFileSync(path.join(extension,'manifest.json'),JSON.stringify(manifest));
  let context;
  try{
    context=await chromium.launchPersistentContext('',{channel:'chrome',headless:true,ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging']});
    const protocol=await context.browser().newBrowserCDPSession();await protocol.send('Extensions.loadUnpacked',{path:extension});await protocol.detach();
    const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const page=await context.newPage();
    for(const [index,fixture] of ['cards-standard','cards-missing-alt'].entries()){
      await page.goto('http://127.0.0.1:4178/laboratory/fixtures/sampling/'+fixture+'.html');
      await worker.evaluate(async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});await chrome.scripting.executeScript({target:{tabId:tab.id},files:['vendor/axe.min.js','checks.js','inspection.js','export.js','workflow.js','features.js','content.js']});});
      const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
      await ui.locator('#viewSelect').selectOption('Additional checks');await ui.locator('#discoverSamplingPopulation').click();
      const group=ui.locator('#componentSampling > fieldset').first();await expect(group).toBeVisible();
      await group.locator('details > summary').click();
      if(index)await group.getByLabel('Component family',{exact:true}).selectOption({index:1});
      await group.locator('[data-approve-population]').check();
      await group.getByRole('button',{name:'Approve population and sample',exact:true}).click();
      await expect(group).toContainText('Select at least one representative');
      for(const input of await group.locator('[data-sample-member]').all())await input.check();
      await group.getByRole('button',{name:'Approve population and sample',exact:true}).click();
      await expect(ui.locator('#componentSampling')).toContainText((index+1)+' recorded populations');
    }
    const result=await worker.evaluate(async()=>({families:(await accessLensSettings.read('component-families')).families,snapshots:Object.values(await accessLensSettings.retainedSnapshots()).map(entry=>entry.report)}));
    expect(result.families).toHaveLength(1);expect(result.families[0].approvals).toHaveLength(2);
    expect(new Set(result.families[0].approvals.map(plan=>plan.pageKey)).size).toBe(2);
    const approved=result.snapshots.filter(report=>report.supplementalChecks?.samplingPlans?.length);
    expect(approved.length).toBeGreaterThanOrEqual(2);expect(approved.every(report=>!Object.values(report.manualChecks || {}).some(check=>check.status==='pass'))).toBe(true);
    expect(approved.some(report=>report.results.violations.some(rule=>rule.id==='image-alt'))).toBe(true);
  }finally{await context?.close();if(path.dirname(extension)===os.tmpdir()&&path.basename(extension).startsWith('access-lens-zoom-test-'))fs.rmSync(extension,{recursive:true,force:true});}
});

test('installed wizard requires scope confirmation, reopens skips and exports page-change invalidation',async()=>{
  test.setTimeout(45000);
  const extension=fs.mkdtempSync(path.join(os.tmpdir(),'access-lens-zoom-test-'));
  for(const file of require('../scripts/extension-files')){fs.mkdirSync(path.dirname(path.join(extension,file)),{recursive:true});fs.copyFileSync(path.resolve(file==='README.md'?'EXTENSION-README.md':file),path.join(extension,file));}
  const manifest=JSON.parse(fs.readFileSync(path.join(extension,'manifest.json'),'utf8'));manifest.host_permissions=['http://127.0.0.1/*'];fs.writeFileSync(path.join(extension,'manifest.json'),JSON.stringify(manifest));
  let context;
  try{
    context=await chromium.launchPersistentContext('',{channel:'chrome',headless:true,ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging']});
    const protocol=await context.browser().newBrowserCDPSession();await protocol.send('Extensions.loadUnpacked',{path:extension});await protocol.detach();
    const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');const page=await context.newPage();
    await page.goto('http://127.0.0.1:4178/laboratory/fixtures/images/not-applicable.html');
    await worker.evaluate(async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});await chrome.scripting.executeScript({target:{tabId:tab.id},files:['vendor/axe.min.js','checks.js','inspection.js','export.js','workflow.js','features.js','content.js']});});
    const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
    await expect(ui.locator('#wizardSkipped > summary')).toHaveText('Show skipped checks (0)');
    await ui.getByText('Resolve media scope',{exact:true}).click();await ui.locator('#confirmMediaScope').check();await ui.getByRole('button',{name:'Confirm inspected media scope',exact:true}).click();
    await expect(ui.locator('#wizardSkipped > summary')).toHaveText('Show skipped checks (5)');
    await ui.locator('#wizardSkipped > summary').click();await ui.getByRole('button',{name:'Reopen 1.2.2',exact:true}).click();
    await expect(ui.locator('#wizardCheck')).toHaveValue('1.2.2');await expect(ui.locator('#wizardSkipped > summary')).toHaveText('Show skipped checks (4)');
    await page.locator('#case-target').evaluate(el=>el.textContent+=' Page changed.');
    await expect(ui.locator('#wizardSkipped > summary')).toHaveText('Show skipped checks (0)');
    const downloading=page.waitForEvent('download');await ui.locator('#export').click();const stream=await (await downloading).createReadStream();let json='';for await(const chunk of stream)json+=chunk;
    const report=JSON.parse(json);expect(report.supplementalChecks.applicabilityScope.source).toBe('auditor-scope-confirmation');expect(report.supplementalChecks.applicabilityReopened).toContain('1.2.2');expect(report.supplementalChecks.applicabilityInvalidatedAt).toBeTruthy();expect(Object.keys(report.manualChecks || {})).toHaveLength(0);
    fs.writeFileSync(path.resolve('output/wizard-1.16-evidence.json'),JSON.stringify(report,null,2)+'\n');
    await ui.getByRole('button',{name:'Go to summary',exact:true}).click();await page.setViewportSize({width:360,height:760});
    await ui.locator('aside').screenshot({path:'output/wizard-1.16.png'});
  }finally{await context?.close();if(path.dirname(extension)===os.tmpdir()&&path.basename(extension).startsWith('access-lens-zoom-test-'))fs.rmSync(extension,{recursive:true,force:true});}
});
