const {test,expect}=require('@playwright/test');
const path=require('node:path');

const fixture=`<style>main{margin-left:420px}button,[role=button]{position:absolute;width:20px;height:20px;padding:0;border:0;background:black;color:white;font:12px Arial;top:100px}#closeA{left:440px}#closeB{left:460px}#spacedA{left:600px}#spacedB{left:650px}#large{left:780px;width:40px;height:40px}#custom{left:440px;top:200px}#customNeighbor{left:460px;top:200px}p{position:absolute;left:440px;top:300px}</style><main><h1>Target fixture</h1><button id="closeA" aria-label="PRIVATE_LABEL">A</button><button id="closeB">B</button><button id="spacedA">C</button><button id="spacedB">D</button><button id="large">Large</button><div id="custom" role="button" tabindex="-1">X</div><button id="customNeighbor">Y</button><p>Read the <a id="inline" href="#destination">x</a> in this sentence.</p><div id="destination"></div></main>`;

test('target size diagnostics preserve engine sizing and spacing outcomes without exposing page content',async({page})=>{
  await page.goto('http://127.0.0.1:4178');await page.setContent(fixture);
  for(const file of [require.resolve('axe-core/axe.min.js'),...['workflow.js','features.js','export.js','save-settings.js','recovery.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  const result=await page.evaluate(async()=>{
    const raw=await accessLensFeatures.runAxe(document),report=accessLensExport({results:raw,inventory:{},scannedAt:new Date().toISOString()});
    const records=[];
    for(const bucket of ['violations','passes','incomplete']){
      const rule=raw[bucket].find(rule=>rule.id==='target-size'),exported=report.results[bucket].find(rule=>rule.id==='target-size');
      for(const [index,node] of (rule?.nodes || []).entries())records.push({id:document.querySelector(node.target[0]).id,bucket,node:exported.nodes[index]});
    }
    const normalized=accessLensSettings.normalizeEvidence(report),bad=structuredClone(report);
    const check=Object.values(bad.results).flat().filter(rule=>rule.id==='target-size').flatMap(rule=>rule.nodes).flatMap(node=>[...node.any,...node.all,...node.none]).find(check=>check.targetSize);
    check.targetSize.nearbyTargets=[['PRIVATE_SELECTOR']];let rejected=false;try{accessLensSettings.normalizeEvidence(bad);}catch{rejected=true;}
    return {records,report,normalized,rejected};
  });
  const record=id=>result.records.find(item=>item.id===id);
  expect(record('closeA').bucket).toBe('violations');expect(record('closeB').bucket).toBe('violations');
  expect(record('spacedA').bucket).toBe('passes');expect(record('large').bucket).toBe('passes');
  expect(record('inline')).toBeUndefined();expect(record('custom').bucket).toBe('incomplete');
  const size=record('closeA').node.any.find(check=>check.id==='target-size').targetSize;
  const spacing=record('closeA').node.any.find(check=>check.id==='target-offset').targetSize;
  expect(size).toMatchObject({kind:'size',width:20,height:20,minSize:24});
  expect(spacing.closestOffset).toBeLessThan(24);expect(spacing.nearbyTargets.length).toBeGreaterThan(0);
  expect(result.normalized).toEqual(result.report);expect(result.rejected).toBe(true);expect(JSON.stringify(result.report)).not.toContain('PRIVATE_');
});

test('target-size UI explains measurements and locates the neighboring control',async({page})=>{
  await page.goto('http://127.0.0.1:4178');await page.setContent(fixture);
  for(const file of [require.resolve('axe-core/axe.min.js'),...['inspection.js','checks.js','workflow.js','features.js','export.js','content.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled(); await ui.locator('#viewSelect').selectOption('Details');
  const rule=ui.locator('details.rule:has(.target-size-evidence)');await rule.locator(':scope > summary').click();
  await expect(rule).toContainText('Measured target region: 20.00 × 20.00 CSS pixels');
  await expect(rule).toContainText('spacing-circle evidence');await expect(rule).toContainText('equivalent control');
  await rule.locator('.target-neighbor').first().click();await expect(ui.locator('#overlay .highlight')).toBeVisible();
  await expect(ui.locator('.element-selector')).toContainText('button:nth-child(');
});

test('target diagnostics discard arbitrary strings and invalid numerical data',async({page})=>{
  await page.goto('http://127.0.0.1:4178');await page.addScriptTag({path:path.resolve('features.js')});
  const result=await page.evaluate(()=>accessLensFeatures.targetEvidence({id:'target-size',data:{width:NaN,height:-1,minSize:'PRIVATE_SIZE',messageKey:'PRIVATE_REASON'}}));
  expect(result).toEqual({source:'axe-core',kind:'size',reason:'unavailable'});
});
