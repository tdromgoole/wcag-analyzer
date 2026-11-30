const { test, expect } = require('@playwright/test');
const path = require('node:path');

test('redundant date/time icons allow actual text measurement while meaningful generated content remains unresolved', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(`<style>
    main { background:#f8f9fa; padding:20px; width:600px }
    span { display:flex; gap:5px; align-items:center; font:13px Arial; color:black; margin-bottom:12px }
    .calendar::before { content:'📅' } .clock::before { content:'🕐' }
    #poor { color:#ccc } #meaningful::before { content:'Cancelled: ' }
    #positioned { position:relative } #positioned::before { position:absolute; inset:0 }
  </style><main>
    <span id="date" class="calendar">September 23, 2026</span>
    <span id="time" class="clock">02:00 PM EST</span>
    <span id="duration" class="clock">Duration: 1 hour</span>
    <span id="poor" class="calendar">July 8, 2026</span>
    <span id="meaningful">July 8, 2026</span>
    <span id="unknown" class="calendar">Select an option</span>
    <span id="iconOnly" class="calendar"></span>
    <span id="positioned" class="calendar">July 8, 2026</span>
  </main>`);
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['workflow.js','features.js','contrast.js','contrast-background.js','export.js'].map(file => path.resolve(file))]) await page.addScriptTag({ path: file });
  await page.exposeFunction('metadataCapture', async () => 'data:image/png;base64,' + (await page.screenshot()).toString('base64'));
  const result = await page.evaluate(async () => {
    window.chrome = { runtime: { id:'test', sendMessage: async message => ({ image: await accessLensContrastCapture(message, { id:'test', frameId:0, tab:{id:1,windowId:2},url:location.href }) }) }, tabs: { query:async()=>[{id:1}],get:async()=>({url:location.href}),captureVisibleTab:()=>metadataCapture() } };
    const ids = ['date','time','duration','poor','meaningful','unknown','iconOnly','positioned'];
    const before = ids.map(id => document.getElementById(id).getAttribute('style'));
    const results = { violations:[], passes:[], inapplicable:[], incomplete:[{id:'color-contrast',nodes:ids.map(id=>({target:['#'+id],any:[{id:'color-contrast',data:{messageKey:'bgOverlap'}}],all:[],none:[]}))}] };
    await accessLensFeatures.secondPass(results);
    return { results, report:accessLensExport({results,inventory:{},scannedAt:new Date().toISOString()}), before,after:ids.map(id=>document.getElementById(id).getAttribute('style')) };
  });
  const targets = bucket => result.results[bucket].flatMap(rule=>rule.nodes.map(node=>node.target[0]));
  expect(targets('passes'), JSON.stringify(result.results.incomplete)).toEqual(expect.arrayContaining(['#date','#time','#duration']));
  expect(targets('violations')).toEqual(['#poor']);
  expect(targets('incomplete')).toEqual(expect.arrayContaining(['#meaningful','#unknown','#iconOnly','#positioned']));
  const date = result.report.results.passes[0].nodes.find(node=>node.any[0].supplementaryIcons?.kinds.includes('calendar'));
  expect(date.any[0].measurements.contrastRatio).toBeGreaterThan(4.5);
  expect(date.any[0].supplementaryIcons.reason).toBe('visible-text-provides-date-or-time');
  expect(result.after).toEqual(result.before);
});
