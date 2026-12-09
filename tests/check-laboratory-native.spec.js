// Reuses the existing automatic-checks real-extension harness. Permission and
// debugger APIs here are Chrome's implementations, not stubbed pass results.
const {test:base,expect,chromium}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const {rows}=require('../laboratory/check-inventory');
const test=base.extend({nativeApp:[async({},use,workerInfo)=>{
  const directory=path.resolve('test-results',`check-lab-extension-${workerInfo.workerIndex}-${Date.now()}`);
  fs.mkdirSync(directory,{recursive:true});
  for(const file of require('../scripts/extension-files')){
    const destination=path.join(directory,file);fs.mkdirSync(path.dirname(destination),{recursive:true});
    fs.copyFileSync(path.resolve(file==='README.md'?'EXTENSION-README.md':file),destination);
  }
  const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
  manifest.host_permissions=['http://127.0.0.1/*'];fs.writeFileSync(path.join(directory,'manifest.json'),JSON.stringify(manifest));
  const context=await chromium.launchPersistentContext('',{channel:'chrome',headless:true,viewport:null,ignoreDefaultArgs:['--disable-extensions'],args:['--enable-unsafe-extension-debugging','--mute-audio']});
  try{
    const protocol=await context.browser().newBrowserCDPSession();await protocol.send('Extensions.loadUnpacked',{path:directory});await protocol.detach();
    const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
    await worker.evaluate(async()=>{
      const directory=await(await navigator.storage.getDirectory()).getDirectoryHandle('check-lab-evidence',{create:true});
      await accessLensSettings.write({keyboardTestingEnabled:true,autoSave:false,directory});
    });
    await use({context,worker});
  }finally{await context.close();}
},{scope:'worker'}]});

async function launch(nativeApp,item){
  await nativeApp.worker.evaluate(async()=>accessLensSettings.write({...await accessLensSettings.read(),autoSave:false}));
  const page=await nativeApp.context.newPage();await page.goto('http://127.0.0.1:4178/laboratory/'+item.fixture);await page.bringToFront();
  await nativeApp.worker.evaluate(async()=>{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    await chrome.scripting.executeScript({target:{tabId:tab.id},files:['vendor/axe.min.js','inspection.js','checks.js','export.js','workflow.js','features.js','automation.js','contrast.js','state-contrast.js','keyboard.js','dialog.js','content.js']});
  });
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled({timeout:90000});
  return {page,ui};
}
async function latest(nativeApp,page){
  return nativeApp.worker.evaluate(async address=>{
    const settings=await accessLensSettings.read();
    if(settings.directory){
      try{
        const handle=await settings.directory.getFileHandle(await accessLensFilename(address));
        return accessLensSettings.normalizeEvidence(JSON.parse(await(await handle.getFile()).text()));
      }catch{/* A scan may still be queued; inspect timestamped staging below. */}
    }
    const entries=Object.values(await accessLensSettings.retainedSnapshots()).filter(entry=>entry.report.pagePath===address);
    return entries.sort((a,b)=>Date.parse(b.recordedAt)-Date.parse(a.recordedAt))[0]?.report;
  },page.url().split('#')[0]);
}
const nativeRows=rows.filter(row=>['native','guided'].includes(row.executor));
for(const row of nativeRows)test(`real extension fixture pair ${row.key}`,async({nativeApp},info)=>{
  test.setTimeout(240000);
  const record={key:row.key,actual:{},status:'could-not-run',execution:'real-extension',environment:{browserVersion:nativeApp.context.browser().version(),headless:true}};
  try{
    for(const side of ['good','bad']){
      if(row.id==='page-set-comparison'){
        await nativeApp.worker.evaluate(()=>accessLensAutomationStore.pageSets.clear());
        const companion=await launch(nativeApp,{...row[side],fixture:row[side].fixture.replace('.html','-next.html')});await companion.page.close();
      }
      const {page,ui}=await launch(nativeApp,row[side]);
      try{
        if(['pointer-cancellation','form-feedback','dialog-behavior','process-journey','bypass-behavior'].includes(row.id)){
          await nativeApp.worker.evaluate(async()=>accessLensSettings.write({...await accessLensSettings.read(),autoSave:true}));
          await ui.locator('#viewSelect').selectOption('Additional checks');
          if(row.id==='pointer-cancellation'){
            const name=(await page.locator('#action').textContent()).trim();
            await ui.locator('#pointerTarget').selectOption(await ui.locator('#pointerTarget option').evaluateAll((options,name)=>options.find(o=>o.textContent.includes(name))?.value||'0',name));
            await ui.locator('#watchPointer').click();
            const box=await page.locator('#action').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(200);await page.mouse.move(box.x+box.width+100,box.y);await page.mouse.up();
          }
          if(row.id==='form-feedback'){
            await ui.locator('#watchFeedback').click();await page.locator('#trigger').click();
            await ui.getByRole('button',{name:'Finish feedback check',exact:true}).click();
          }
          if(row.id==='dialog-behavior'){
            await ui.locator('#watchDialog').click();await page.locator('#trigger').click();
          }
          if(row.id==='bypass-behavior'){
            await ui.locator('#watchBypass').click();await page.locator('#skip').press('Enter');await page.waitForTimeout(200);await page.keyboard.press('Tab');
          }
          if(row.id==='process-journey'){
            await ui.getByRole('button',{name:'Start process recording',exact:true}).click();
            await ui.getByRole('button',{name:'Scan and record this state',exact:true}).click();await expect(ui.locator('#export')).toBeEnabled({timeout:90000});
            await ui.locator('#viewSelect').selectOption('Additional checks');await ui.getByRole('button',{name:'Stop process',exact:true}).click();
          }
          await expect(ui.locator('#export')).toBeEnabled({timeout:30000});
          await expect.poll(async()=>{const report=await latest(nativeApp,page);return report?.supplementalChecks.checks.some(check=>check.id===row.id);},{timeout:30000}).toBe(true);
        }
        const report=await latest(nativeApp,page);expect(report).toBeTruthy();
        expect.soft(report.supplementalChecks.checks.filter(check=>!rows.some(row=>row.id===check.id)).map(check=>check.id),'Every emitted check must be in the inventory').toEqual([]);
        const checks=row.kind==='keyboard'?await nativeApp.worker.evaluate(report=>accessLensFeatures.keyboardReview(report).checks,report):report.supplementalChecks.checks;
        const matching=checks.filter(check=>check.id===row.id);
        record.actual[side]={checks:matching,stage:report.supplementalChecks.automaticRun,keyboard:row.kind==='keyboard'?report.keyboardTest:undefined,
          summary:matching.length?matching.map(check=>`${check.status}; ${check.observations.length} candidates`).join('; '):'check not produced',scanId:report.scanId,normalized:true};
        if(!matching.length){record.gap='Normal extension workflow did not produce this check for the authored specimen; no empty result is accepted as pass.';continue;}
        if(row.kind==='keyboard'){
          const count=matching.reduce((n,check)=>n+check.observations.length,0);
          if(side==='good')expect.soft(count,'Good fixture must not produce the named keyboard indicator').toBe(0);
          else expect.soft(count,'Bad fixture must produce the named keyboard indicator').toBeGreaterThan(0);
        }
        if(row.id==='state-contrast'){
          const phases=matching.flatMap(check=>check.stateMeasurements||[]).filter(item=>['hover','focus'].includes(item.measurements.phase));
          expect.soft(phases.some(item=>item.measurements.textStatus===(side==='good'?'pass':'fail'))).toBe(true);
        }
        if(row.id==='browser-zoom'){
          const factors=matching.map(check=>check.zoomFactor).sort();expect.soft(factors).toHaveLength(2);expect.soft(factors[0]).toBeCloseTo(2);expect.soft(factors[1]).toBeCloseTo(4);expect.soft(matching.every(check=>check.zoomRestored)).toBe(true);
        }
        if(row.id==='link-cues')expect.soft(matching.some(check=>check.observations.some(o=>o.measurements.underlineCue))).toBe(side==='good');
        if(row.id==='form-feedback')expect.soft(matching.flatMap(check=>check.observations).find(o=>o.measurements.phase==='invalid-field')?.measurements.descriptionReferenceResolved).toBe(side==='good');
        if(row.id==='pointer-cancellation')expect.soft(matching.flatMap(check=>check.observations).find(o=>o.measurements.phase==='press')?.measurements.stateChanged).toBe(side==='bad');
        if(row.id==='bypass-behavior')expect.soft(matching.flatMap(check=>check.observations).find(o=>o.measurements.phase==='activation')?.measurements.fragmentTargetPresent).toBe(side==='good');
        if(row.id==='page-set-comparison'){
          const measurements=matching[0].observations[0].measurements;expect.soft(measurements.pagesCompared).toBe(1);expect.soft(measurements.navigationDifferences).toBe(side==='good'?0:1);
        }
        if(row.id==='tooltip-interaction')expect.soft(matching.some(check=>check.observations.length===7)).toBe(true);
        if(row.id==='dialog-behavior')expect.soft(side==='good'?matching[0].dialogMeasurements.length===18:matching[0].observations.length>0).toBe(true);
      }finally{await page.close();}
    }
    if(['good','bad'].every(side=>record.actual[side]?.checks.length)){
      record.status=info.errors.length?'unexpected-failure':'verified-assisted-interaction';
      record.gap='Real extension recorded native driver evidence on both fixtures. The reviewer retains the conformance decision; partial/interrupted evidence remains disclosed.';
    }
  }catch(error){record.gap=error.message.slice(0,2000);throw error;}
  finally{await info.attach('check-lab-result',{contentType:'application/json',body:Buffer.from(JSON.stringify(record))});}
});
