const {test,expect}=require('@playwright/test');
const path=require('node:path');

test('keyboard visibility distinguishes visible, partly covered, opaque covered and uncertain controls',async({page})=>{
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(`<style>button{position:absolute;left:30px;width:140px;height:70px}#clear{top:30px}#partial{top:130px}#full{top:230px}#uncertain{top:330px}.cover{position:absolute;left:30px;width:140px;height:70px;background:black;z-index:10}.part{top:130px;width:70px}.full{top:230px}.uncertain{top:330px;background:rgba(0,0,0,.2)}</style><button id="clear">Clear</button><button id="partial">Partial</button><button id="full">Full</button><button id="uncertain">Uncertain</button><div class="cover part"></div><div class="cover full"></div><div class="cover uncertain"></div>`);
  for(const file of ['keyboard.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(file)});
  const result=await page.evaluate(()=>{
    const samples=Object.fromEntries(['clear','partial','full','uncertain'].map(id=>{document.getElementById(id).focus({preventScroll:true});return[id,accessLensKeyboard.sample()];}));
    const startedAt=new Date().toISOString();
    const report={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:startedAt,pagePath:location.origin+'/',privacy:{mode:'content-free'},results:{},keyboardTest:{id:'run',startedAt,status:'completed',entries:Object.values(samples),reason:'step-limit-reached'}};
    const normalized=accessLensSettings.normalizeEvidence(report);
    return {samples,restored:accessLensSettings.reviewChoices(normalized).keyboardTest};
  });
  expect(result.samples.clear.visibility.visiblePoints).toBe(49);
  expect(result.samples.partial.visibility.coveredPoints).toBeGreaterThan(0);
  expect(result.samples.partial.visibility.visiblePoints).toBeGreaterThan(0);
  expect(result.samples.partial.flags).toContain('sampled-focus-partially-covered');
  expect(result.samples.full.visibility.coveredPoints).toBe(49);
  expect(result.samples.full.flags).toContain('sampled-focus-covered');
  expect(result.samples.uncertain.visibility.unknownPoints).toBe(49);
  expect(result.samples.uncertain.flags).toContain('focus-visibility-uncertain');
  expect(result.restored.entries[2].visibility).toEqual(result.samples.full.visibility);
});
