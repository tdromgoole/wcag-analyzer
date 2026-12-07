const { test, expect } = require('@playwright/test');
const path = require('node:path');

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.addScriptTag({ path: path.resolve('checks.js') });
});

test('supplementary evidence finds review candidates without exposing content or asserting failures', async ({ page }) => {
  await page.setContent(`<style>@keyframes PRIVATE_ANIMATION { from { opacity: .5 } to { opacity: 1 } }</style>
    <main><span role="tooltip" id="PRIVATE_TOOLTIP">PRIVATE_HELP</span><a aria-describedby="PRIVATE_TOOLTIP" href="#PRIVATE_MISSING">PRIVATE_LINK</a><table><tr><td>PRIVATE_CELL</td></tr></table><p style="width:40px;height:10px;overflow:hidden;white-space:nowrap">PRIVATE_TEXT long text</p>
    <p style="position:absolute;left:2000px">Overflow</p><button id="PRIVATE_ID" tabindex="3">Button</button>
    <video width="100" height="50"></video><audio autoplay></audio><input type="email" name="PRIVATE_NAME" value="PRIVATE_VALUE">
    <div style="animation:PRIVATE_ANIMATION 10s infinite;background:linear-gradient(black,white)">Animated</div><div style="display:flex"><span style="order:1">Sequence</span></div><custom-private-name></custom-private-name></main>`);
  await page.evaluate(() => {
    document.querySelector('custom-private-name').attachShadow({ mode: 'open' }).innerHTML = '<button tabindex="2">Shadow</button>';
    const host = document.createElement('div'); host.id = 'access-lens-extension';
    host.attachShadow({ mode: 'open' }).innerHTML = '<button tabindex="99">Inspector excluded</button>'; document.body.append(host);
  });
  const evidence = await page.evaluate(() => accessLensChecks.snapshot());
  expect(evidence.checks).toHaveLength(15);
  for (const check of evidence.checks) {
    expect(check.status).toBe('needs-review');
    expect(check.observations.length).toBeGreaterThan(0);
    expect(check.reviewRequired).toBe(true);
  }
  const tabOrder = evidence.checks.find(check => check.id === 'positive-tabindex');
  expect(tabOrder.observations.map(node => node.measurements.tabIndex)).toEqual([3,2]);
  expect(JSON.stringify(evidence)).not.toMatch(/PRIVATE_|custom-private-name|Inspector excluded/);
});

test('spacing stress detects new clipping and restores exact original inline styles', async ({ page }) => {
  await page.setContent('<main><p style="font:16px/16px monospace;width:65px;height:20px;overflow:hidden;white-space:nowrap;margin:0">WWWWWW</p><button>Control</button></main>');
  const result = await page.evaluate(async () => {
    const p = document.querySelector('p'), before = [...document.querySelectorAll('*')].map(el => el.getAttribute('style'));
    const run = await accessLensChecks.textSpacing();
    return { run, before, after: [...document.querySelectorAll('*')].map(el => el.getAttribute('style')), lineHeight: getComputedStyle(p).lineHeight };
  });
  expect(result.run.observations.length).toBeGreaterThan(0);
  expect(result.run.status).toBe('completed-for-scope');
  expect(result.run.reviewRequired).toBe(true);
  expect(result.after).toEqual(result.before);
  expect(result.lineHeight).toBe('16px');
});

test('spacing cleanup preserves live page updates and also runs when measurement is interrupted', async ({ page }) => {
  await page.setContent('<p style="line-height:18px;color:blue">Text</p>');
  const result = await page.evaluate(async () => {
    const p = document.querySelector('p');
    const changed = await accessLensChecks.textSpacing({ settle: async () => { p.style.backgroundColor = 'red'; } });
    const afterChange = { background: p.style.backgroundColor, lineHeight: p.style.lineHeight, color: p.style.color };
    const beforeInterrupted = p.getAttribute('style');
    const interrupted = await accessLensChecks.textSpacing({ settle: async () => { throw new Error(); } });
    return { changed, afterChange, interrupted, beforeInterrupted, afterInterrupted: p.getAttribute('style') };
  });
  expect(result.afterChange).toEqual({ background: 'red', lineHeight: '18px', color: 'blue' });
  expect(result.interrupted.status).toBe('interrupted');
  expect(result.afterInterrupted).toBe(result.beforeInterrupted);
});

test('clean and bounded measurements remain evidence rather than passes', async ({ page }) => {
  await page.setContent('<main><p>Plain text</p></main>');
  const result = await page.evaluate(() => {
    const clean = accessLensChecks.snapshot();
    const original = accessLensChecks.elements.bind(accessLensChecks);
    accessLensChecks.elements = () => original(2);
    return { clean, capped: accessLensChecks.snapshot() };
  });
  expect(result.clean.checks.every(check => check.status === 'no-indicators-detected' && check.reviewRequired)).toBe(true);
  expect(result.capped.status).toBe('limited');
  expect(result.capped.truncated).toBe(true);
});

test('inspector exports supplemental evidence and revalidates human reviews after a spacing test', async ({ page }) => {
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','export.js','workflow.js','features.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual');
  await ui.locator('[data-check="1.4.12"]').selectOption('pass');
  await expect(ui.locator('.criterion-evidence[data-criterion="1.4.12"]')).toContainText('pass');
  await ui.locator('#viewSelect').selectOption('Additional checks');
  await expect(ui.locator('#additionalSummary')).toContainText('16 evidence checks');
  await ui.locator('#runTextSpacing').click();
  await expect(ui.locator('.supplemental[data-check="text-spacing"]')).toHaveCount(1);
  await expect(ui.locator('#export')).toBeEnabled();
  await page.screenshot({ path: 'test-results/additional-checks.png' });
  await ui.locator('#viewSelect').selectOption('Manual');
  await expect(ui.locator('.criterion-evidence[data-criterion="1.4.12"]')).toContainText('needs-revalidation');
  const pending = page.waitForEvent('download'); await ui.locator('#export').click();
  let data = ''; for await (const chunk of await (await pending).createReadStream()) data += chunk;
  const report = JSON.parse(data);
  expect(report.supplementalChecks.checks).toHaveLength(16);
  expect(report.textSpacingTest.reviewRequired).toBe(true);
  expect(report.wcagCoverage.criteria.find(c => c.id === '1.4.12').status).toBe('needs-revalidation');
  expect(report.wcagCoverage.reviewComplete).toBe(false);
});

test('subtitles alone do not suppress captions review', async ({ page }) => {
  await page.setContent('<video width="100" height="50"><track kind="subtitles"></video><video width="100" height="50"><track kind="captions"></video>');
  const check = await page.evaluate(() => accessLensChecks.snapshot().checks.find(check => check.id === 'video-captions'));
  expect(check.observations).toHaveLength(1);
  expect(check.criteria).toEqual(['1.2.2']);
  expect(check.reviewRequired).toBe(true);
});

test('keyboard candidates include native, declared and detectable custom controls without inferring operation', async ({ page }) => {
  await page.setContent(`<main><button id="PRIVATE_BUTTON">Native</button><div role="button" style="width:20px;height:20px">Custom</div>
    <div tabindex="0">Tab stop</div><div contenteditable>Editable</div><div onclick="void 0">Pointer</div>
    <button disabled>Disabled</button><div inert><button>Inert</button></div><button hidden>Hidden</button>
    <input type="hidden" value="PRIVATE_VALUE"><div>Plain</div><div id="PRIVATE_SHADOW"></div></main>`);
  await page.evaluate(() => {
    document.querySelector('#PRIVATE_SHADOW').attachShadow({mode:'open'}).innerHTML='<button>Shadow</button>';
    const inspector=document.createElement('div'); inspector.id='access-lens-extension'; inspector.innerHTML='<button>Inspector</button>';document.body.append(inspector);
  });
  const result = await page.evaluate(() => {
    const snapshot=accessLensChecks.snapshot();
    const check=snapshot.checks.find(item=>item.id==='keyboard-interaction');
    const located=check.observations.map(node=>{
      let root=document, element;
      for(const selector of node.target){element=root.querySelector(selector);root=element?.shadowRoot;}
      return Boolean(element);
    });
    return {snapshot,check,located};
  });
  expect(result.check.observations).toHaveLength(8);
  expect(result.check.status).toBe('needs-review');
  expect(result.located.every(Boolean)).toBe(true);
  const flags=result.check.observations.map(node=>node.measurements);
  expect(flags.filter(item=>item.nativeInteractive)).toHaveLength(4);
  expect(flags.some(item=>item.declaredInteractiveRole)).toBe(true);
  expect(flags.some(item=>item.explicitTabStop)).toBe(true);
  expect(flags.some(item=>item.editable)).toBe(true);
  expect(flags.some(item=>item.pointerHandler)).toBe(true);
  expect(flags.filter(item=>item.disabled)).toHaveLength(1);
  expect(flags.filter(item=>item.inert)).toHaveLength(1);
  expect(JSON.stringify(result.snapshot)).not.toMatch(/PRIVATE_|Shadow|Inspector/);
});

test('keyboard candidate caps retain a limited human-review obligation without asserting failures', async ({page})=>{
  await page.setContent('<main>'+ '<button>Control</button>'.repeat(101)+'</main>');
  await page.addScriptTag({path:path.resolve('workflow.js')});
  const result=await page.evaluate(()=>{
    const snapshot=accessLensChecks.snapshot();
    const report={scannedAt:snapshot.recordedAt,completeness:{status:'completed-for-scope'},results:{},supplementalChecks:snapshot};
    return {check:snapshot.checks.find(item=>item.id==='keyboard-interaction'),criterion:accessLensWorkflow.coverage(report).criteria.find(item=>item.id==='2.1.1')};
  });
  expect(result.check.observations).toHaveLength(100);
  expect(result.check.truncated).toBe(true);
  expect(result.criterion.status).toBe('needs-review');
  expect(result.criterion.elementCoverage.candidateEnumerationLimited).toBe(true);
  expect(result.criterion.elementCoverage.completeAutomatedCoverage).toBe(false);
  expect(result.criterion.rules.violations).toEqual([]);
});

for(const example of ['pass','fail']) {
  test(`keyboard candidate discovery retains human review for the ${example} laboratory example`, async({page})=>{
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/keyboard/${example}.html`);
    await page.addScriptTag({path:path.resolve('checks.js')});
    await page.addScriptTag({path:path.resolve('workflow.js')});
    const result=await page.evaluate(()=>{
      const snapshot=accessLensChecks.snapshot();
      const check=snapshot.checks.find(item=>item.id==='keyboard-interaction');
      const target=JSON.stringify(accessLensChecks.target(document.querySelector('#case-target')));
      return {candidate:check.observations.find(node=>JSON.stringify(node.target)===target),criterion:accessLensWorkflow.coverage({scannedAt:snapshot.recordedAt,results:{},supplementalChecks:snapshot}).criteria.find(item=>item.id==='2.1.1')};
    });
    expect(result.candidate).toBeTruthy();
    expect(result.candidate.measurements.nativeInteractive).toBe(example==='pass');
    if(example==='fail') expect(result.candidate.measurements.pointerCursor).toBe(true);
    expect(result.criterion.status).toBe('needs-review');
    expect(result.criterion.elementCoverage.completeAutomatedCoverage).toBe(false);
  });
}

test('native media discovery retains captioned, hidden and shadow media as unverified content-free candidates',async({page})=>{
 await page.setContent('<main><video id="PRIVATE_VIDEO" src="/PRIVATE_MEDIA?token=secret" width="100" height="60" controls><track kind="captions" src="/PRIVATE_CAPTIONS"><track kind="descriptions" src="/PRIVATE_DESCRIPTIONS"></video><audio hidden src="/PRIVATE_AUDIO"></audio><div id="shadow"></div></main>');
 await page.evaluate(()=>{document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<video width="80" height="60"></video>';});
 await page.addScriptTag({path:path.resolve('workflow.js')});
 const result=await page.evaluate(()=>{
  const snapshot=accessLensChecks.snapshot(),check=snapshot.checks.find(item=>item.id==='media-alternatives');
  return {snapshot,check,coverage:accessLensWorkflow.coverage({scannedAt:snapshot.recordedAt,results:{},supplementalChecks:snapshot})};
 });
 expect(result.check.observations).toHaveLength(3);
 expect(result.check.observations[0].measurements).toMatchObject({videoElement:true,captionsTrackPresent:true,descriptionsTrackPresent:true});
 expect(result.check.observations[1].measurements).toMatchObject({audioElement:true,rendered:false});
 expect(result.check.observations[2].target).toHaveLength(2);
 for(const criterion of result.coverage.criteria.filter(item=>/^1\.2\.[1-5]$/.test(item.id)))expect(criterion.status).toBe('needs-review');
 expect(result.snapshot.applicabilitySuggestions).toEqual([]);
 expect(JSON.stringify(result)).not.toMatch(/PRIVATE_|token=secret/);
});

for(const fixture of ['captions-present','captions-missing','silent-review']){
 test(`media discovery retains human review for laboratory ${fixture}`,async({page})=>{
  const manifest=require('../laboratory/manifest.json');
  const item=manifest.cases.find(item=>item.id===`media-${fixture}`);
  await page.goto('http://127.0.0.1:4178/laboratory/'+item.fixture);
  await page.addScriptTag({path:path.resolve('checks.js')});
  const check=await page.evaluate(()=>accessLensChecks.snapshot().checks.find(item=>item.id==='media-alternatives'));
  expect(check.observations.length).toBeGreaterThan(0);expect(check.status).toBe('needs-review');
 });
}

test('visual review candidates retain decorative and named graphics without leaking content or assuming conformance',async({page})=>{
 await page.setContent('<main><img src="/PRIVATE_SOURCE?token=secret" alt="PRIVATE_ALT" width="30" height="30"><img alt="" width="30" height="30" role="presentation"><input type="image" alt="PRIVATE_ACTION" src="/PRIVATE_BUTTON"><svg width="30" height="30" role="img" aria-label="PRIVATE_GRAPHIC"><rect width="30" height="30"/></svg><canvas width="30" height="30"></canvas><div role="img" style="width:30px;height:30px"></div><div style="width:30px;height:30px;background:linear-gradient(black,white)"></div><img hidden alt="PRIVATE_HIDDEN"><div id="shadow"></div></main>');
 await page.evaluate(()=>document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<img alt="PRIVATE_SHADOW" width="30" height="30">');
 await page.addScriptTag({path:path.resolve('workflow.js')});
 const result=await page.evaluate(()=>{
  const snapshot=accessLensChecks.snapshot(),check=snapshot.checks.find(item=>item.id==='visual-content');
  return {check,coverage:accessLensWorkflow.coverage({scannedAt:snapshot.recordedAt,results:{},supplementalChecks:snapshot})};
 });
 expect(result.check.observations).toHaveLength(8);
 expect(result.check.observations.some(item=>item.measurements.emptyAlternative&&item.measurements.presentationalRole)).toBe(true);
 expect(result.check.observations.some(item=>item.measurements.backgroundPresent)).toBe(true);
 expect(result.check.observations.some(item=>item.target.length===2)).toBe(true);
 for(const id of ['1.1.1','1.4.5','1.4.11'])expect(result.coverage.criteria.find(item=>item.id===id).status).toBe('needs-review');
 expect(JSON.stringify(result)).not.toMatch(/PRIVATE_|token=secret/);
});

test('visual candidate caps remain limited manual evidence rather than a criterion pass',async({page})=>{
 await page.setContent('<main>'+ '<div style="width:20px;height:20px;background:linear-gradient(black,white)"></div>'.repeat(101)+'</main>');
 await page.addScriptTag({path:path.resolve('workflow.js')});
 const result=await page.evaluate(()=>{
  const snapshot=accessLensChecks.snapshot(),check=snapshot.checks.find(item=>item.id==='visual-content');
  return {check,criterion:accessLensWorkflow.coverage({scannedAt:snapshot.recordedAt,results:{},supplementalChecks:snapshot}).criteria.find(item=>item.id==='1.4.11')};
 });
 expect(result.check.observations).toHaveLength(100);expect(result.check.truncated).toBe(true);
 expect(result.criterion.status).toBe('needs-review');expect(result.criterion.elementCoverage.candidateEnumerationLimited).toBe(true);
});

for(const id of ['images-described','images-decorative','controls-image-pass','controls-graphic-pass']){
 test(`visual discovery preserves human judgment for laboratory ${id}`,async({page})=>{
  const item=require('../laboratory/manifest.json').cases.find(item=>item.id===id);
  await page.goto('http://127.0.0.1:4178/laboratory/'+item.fixture);await page.addScriptTag({path:path.resolve('checks.js')});
  const check=await page.evaluate(()=>accessLensChecks.snapshot().checks.find(item=>item.id==='visual-content'));
  expect(check.observations.length).toBeGreaterThan(0);expect(check.status).toBe('needs-review');
 });
}

test('form review discovery preserves contextual state without content, events or submission',async({page})=>{
 await page.setContent('<form onsubmit="window.submits++;return false"><label>PRIVATE_LABEL<input name="PRIVATE_NAME" value="PRIVATE_VALUE" required aria-invalid="true" aria-errormessage="PRIVATE_ERROR"></label><input type="password" value="PRIVATE_PASSWORD" autocomplete="current-password"><textarea readonly aria-describedby="PRIVATE_DESCRIPTION">PRIVATE_TEXT</textarea><select disabled><option>PRIVATE_OPTION</option></select><input hidden value="PRIVATE_HIDDEN"><div contenteditable>PRIVATE_EDITABLE</div><div id="shadow"></div></form>');
 await page.evaluate(()=>{window.submits=0;window.edits=0;document.addEventListener('input',()=>edits++);document.addEventListener('change',()=>edits++);document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<input value="PRIVATE_SHADOW">';});
 await page.addScriptTag({path:path.resolve('workflow.js')});
 const result=await page.evaluate(()=>{
  const before=document.querySelector('form').outerHTML,snapshot=accessLensChecks.snapshot(),check=snapshot.checks.find(item=>item.id==='form-review');
  return {check,coverage:accessLensWorkflow.coverage({scannedAt:snapshot.recordedAt,results:{},supplementalChecks:snapshot}),unchanged:before===document.querySelector('form').outerHTML,submits,edits};
 });
 expect(result.check.observations).toHaveLength(6);expect(result.unchanged).toBe(true);expect(result.submits).toBe(0);expect(result.edits).toBe(0);
 expect(result.check.observations.some(item=>item.measurements.invalidIndicated&&item.measurements.errorReferencePresent)).toBe(true);
 expect(result.check.observations.some(item=>item.measurements.readOnly&&item.measurements.descriptionReferencePresent)).toBe(true);
 expect(result.check.observations.some(item=>item.target.length===2)).toBe(true);
 expect(result.coverage.criteria.find(item=>item.id==='3.3.8').status).toBe('needs-review');expect(JSON.stringify(result)).not.toMatch(/PRIVATE_/);
});

test('table/grid discovery retains structure and shadow targets without cell data or inferred relationships',async({page})=>{
 await page.setContent('<main><table id="PRIVATE_TABLE"><caption>PRIVATE_CAPTION</caption><tr><th id="PRIVATE_HEADER">PRIVATE_LABEL</th><td headers="PRIVATE_HEADER">PRIVATE_CELL</td></tr></table><div role="grid" aria-rowcount="25" aria-colcount="2" style="width:60px;height:40px"><div role="columnheader">PRIVATE_COLUMN</div></div><table hidden><tr><td>PRIVATE_HIDDEN</td></tr></table><div id="shadow"></div></main>');
 await page.evaluate(()=>document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<table><tr><td>PRIVATE_SHADOW</td></tr></table>');
 await page.addScriptTag({path:path.resolve('workflow.js')});
 const result=await page.evaluate(()=>{const snapshot=accessLensChecks.snapshot();return {check:snapshot.checks.find(item=>item.id==='table-relationships'),coverage:accessLensWorkflow.coverage({scannedAt:snapshot.recordedAt,results:{},supplementalChecks:snapshot})};});
 expect(result.check.observations).toHaveLength(3);
 expect(result.check.observations[0].measurements).toMatchObject({nativeTable:true,descendantHeaderCells:true,descendantCaption:true,descendantHeaderReferences:true});
 expect(result.check.observations[1].measurements).toMatchObject({declaredGridRole:true,rowCountAttributePresent:true,columnCountAttributePresent:true});
 expect(result.check.observations[2].target).toHaveLength(2);expect(JSON.stringify(result)).not.toMatch(/PRIVATE_|"25"/);
 for(const id of ['1.3.1','1.3.2'])expect(result.coverage.criteria.find(item=>item.id===id).status).toBe('needs-review');
});

for(const id of ['tables-broken-headers','tables-associated-headers'])test(`table discovery keeps laboratory ${id} for contextual review`,async({page})=>{
 const item=require('../laboratory/manifest.json').cases.find(item=>item.id===id);await page.goto('http://127.0.0.1:4178/laboratory/'+item.fixture);await page.addScriptTag({path:path.resolve('checks.js')});
 const check=await page.evaluate(()=>accessLensChecks.snapshot().checks.find(item=>item.id==='table-relationships'));expect(check.observations.length).toBeGreaterThan(0);expect(check.status).toBe('needs-review');
});

test('CSS order produces structural sequence observations without claiming a meaningful-sequence failure',async({page})=>{
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<main><div style="display:flex"><button style="order:2">PRIVATE_SECOND</button><button style="order:1">PRIVATE_FIRST</button></div></main>');
  for(const file of ['checks.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(file)});
  const result=await page.evaluate(()=>{
    const snapshot=accessLensChecks.snapshot(),check=snapshot.checks.find(item=>item.id==='reading-order');
    const report={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:snapshot.recordedAt,pagePath:location.href,privacy:{mode:'content-free'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:snapshot};
    return {check,coverage:accessLensWorkflow.coverage(report).criteria.find(item=>item.id==='1.3.2'),normalized:accessLensSettings.normalizeEvidence(report)};
  });
  expect(result.check.observations.map(item=>item.measurements.cssOrder)).toEqual([2,1]);
  expect(result.coverage.status).toBe('needs-review');
  expect(result.normalized.supplementalChecks.checks.find(item=>item.id==='reading-order')).toEqual(result.check);
  expect(JSON.stringify(result)).not.toContain('PRIVATE_');
  for(const file of [require.resolve('axe-core/axe.min.js'),path.resolve('inspection.js'),path.resolve('content.js')])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('[data-queue=manual]').click();await ui.locator('#reviewTask').selectOption('criterion:1.3.2');
  await ui.locator('[data-open-tool=reading-order]').click();
  await expect(ui.locator('#evidence-reading-order')).toHaveAttribute('open','');
  await expect(ui.locator('#evidence-reading-order')).toBeFocused();
});
