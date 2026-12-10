const {test,expect}=require('@playwright/test');
const path=require('node:path');
async function load(page,fixture){
  await page.goto('http://127.0.0.1:4178/laboratory/'+fixture);
  for(const f of ['checks.js','workflow.js','features.js','export.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(f)});
}
for(const mode of ['pass','fail']){
  test(`form feedback records ${mode==='pass'?'resolved':'broken'} laboratory error descriptions without message text or values`,async({page})=>{
    await load(page,`fixtures/forms/errors-${mode}.html`);
    await page.locator('#case-target').fill('PRIVATE_FORM_VALUE');
    await page.evaluate(()=>{window.finishFeedback=new AbortController();window.feedbackResult=accessLensChecks.watchFeedback({finishSignal:finishFeedback.signal});});
    await page.locator('#trigger').click();
    const result=await page.evaluate(async()=>{
      finishFeedback.abort();const check=await feedbackResult;
      const normalized=accessLensSettings.normalizeEvidence({schemaVersion:'2.1',privacy:{mode:'content-free'},scanId:crypto.randomUUID(),scannedAt:check.recordedAt,pagePath:location.href,
        results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:{recordedAt:check.recordedAt,checks:[check]}});
      return {check,normalized};
    });
    const field=result.check.observations.find(o=>o.measurements.phase==='invalid-field');
    expect(field.measurements).toMatchObject({ariaInvalid:true,descriptionReferencePresent:true,descriptionReferenceResolved:mode==='pass'});
    const update=result.check.observations.find(o=>o.measurements.phase==='content-update');
    expect(update.measurements).toMatchObject({newlyVisible:true,liveRegionPresent:mode==='pass'});
    expect(result.check.status).toBe('completed-for-scope');
    expect(result.normalized.supplementalChecks.checks[0]).toEqual(result.check);
    expect(JSON.stringify(result)).not.toMatch(/PRIVATE_FORM_VALUE|trail code|TR-123/);
    await expect(page.locator('#case-target')).toHaveValue('PRIVATE_FORM_VALUE');
  });
  test(`status feedback distinguishes laboratory ${mode==='pass'?'announced':'unannounced'} markup without claiming speech`,async({page})=>{
    await load(page,`fixtures/dynamic/${mode==='pass'?'pass':'manual'}.html`);
    await page.evaluate(()=>{window.done=new AbortController();window.observed=accessLensChecks.watchFeedback({finishSignal:done.signal});});
    await page.locator('#trigger').click();
    const check=await page.evaluate(async()=>{done.abort();return observed;});
    expect(check.observations).toHaveLength(1);
    expect(check.observations[0].measurements).toMatchObject({phase:'content-update',textChanged:true,liveRegionPresent:mode==='pass'});
    expect(JSON.stringify(check)).not.toMatch(/Task completed|Task ready/);
  });
}

test('feedback observation retains interrupted measurements, labels timeout limited and bounds evidence',async({page})=>{
  await load(page,'fixtures/dynamic/pass.html');
  const result=await page.evaluate(async()=>{
    const controller=new AbortController();const watching=accessLensChecks.watchFeedback({signal:controller.signal});
    document.querySelector('#trigger').click();controller.abort();const interrupted=await watching;
    const timeout=await accessLensChecks.watchFeedback({timeout:1});
    const before=accessLensChecks.feedbackState();
    document.querySelector('main').append(...Array.from({length:150},()=>{const p=document.createElement('p');p.textContent='PRIVATE_UPDATE';return p;}));
    const bounded=accessLensChecks.feedbackEvidence(before);
    return {interrupted,timeout,bounded};
  });
  expect(result.interrupted.status).toBe('interrupted');expect(result.interrupted.observations).toHaveLength(1);
  expect(result.timeout).toMatchObject({status:'limited',reason:'time-limit'});
  expect(result.bounded.truncated).toBe(true);expect(result.bounded.observations).toHaveLength(100);
  expect(JSON.stringify(result)).not.toContain('PRIVATE_UPDATE');
});

test('inspector watches normal user actions, saves feedback evidence and revalidates earlier criterion decisions',async({page})=>{
  await load(page,'fixtures/forms/errors-pass.html');
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  await page.addScriptTag({path:path.resolve('inspection.js')});
  await page.evaluate(()=>{window.saved=[];window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
    if(message.type==='access-lens-save'){saved.push(accessLensSettings.normalizeEvidence(message.report));return {skipped:true};}return {};
  }}};});
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual');await ui.locator('[data-check="3.3.1"]').selectOption('pass');
  await ui.locator('#viewSelect').selectOption('Additional checks');await ui.locator('#watchFeedback').click();
  await expect(ui.locator('#feedbackWatchNotice')).toBeVisible();
  await expect(page.locator('#case-error')).toBeHidden();
  await page.locator('#trigger').click();
  await ui.getByRole('button',{name:'Finish feedback check',exact:true}).click();
  await expect(ui.locator('.supplemental[data-check="form-feedback"]')).toHaveCount(1);
  await expect(ui.locator('#export')).toBeEnabled();
  await expect.poll(()=>page.evaluate(()=>saved.some(r=>r.supplementalChecks.checks.some(c=>c.id==='form-feedback')))).toBe(true);
  const report=await page.evaluate(()=>saved.at(-1));
  expect(report.wcagCoverage.criteria.find(c=>c.id==='3.3.1').status).toBe('needs-revalidation');
  expect(report.supplementalChecks.checks.find(c=>c.id==='form-feedback').observations.length).toBeGreaterThan(0);
  await ui.locator('.supplemental[data-check="form-feedback"] > summary').click();
  await expect(ui.locator('.supplemental[data-check="form-feedback"]')).toContainText('description reference resolved');
});


test('feedback references stay inside their shadow tree and aria-live off suppresses implicit ancestor semantics',async({page})=>{
  await load(page,'fixtures/dynamic/pass.html');
  const result=await page.evaluate(()=>{
    const host=document.createElement('section');document.querySelector('main').append(host);const shadow=host.attachShadow({mode:'open'});
    shadow.innerHTML='<input aria-invalid="true" aria-errormessage="message"><p id="message">PRIVATE_SHADOW_ERROR</p><div role="status"><p aria-live="off">Old private update</p></div>';
    const before=accessLensChecks.feedbackState();shadow.querySelector('[aria-live]').textContent='PRIVATE_NEW_UPDATE';
    const inside=accessLensChecks.feedbackEvidence(before);
    shadow.querySelector('#message').remove();const unrelated=document.createElement('p');unrelated.id='message';unrelated.textContent='PRIVATE_OUTSIDE_ERROR';document.body.append(unrelated);
    const outside=accessLensChecks.feedbackEvidence(before);
    return {inside,outside};
  });
  const field=part=>part.observations.find(o=>o.measurements.phase==='invalid-field');
  expect(field(result.inside).measurements.errorReferenceResolved).toBe(true);
  expect(field(result.inside).target).toHaveLength(2);
  expect(field(result.outside).measurements.errorReferenceResolved).toBe(false);
  expect(result.inside.observations.find(o=>o.measurements.phase==='content-update').measurements.liveRegionPresent).toBe(false);
  expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});

test('Escape stops feedback watching and preserves the observed report without leaving UI locked',async({page})=>{
  await load(page,'fixtures/dynamic/pass.html');
  for(const f of [require.resolve('axe-core/axe.min.js'),path.resolve('inspection.js')])await page.addScriptTag({path:f});
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Additional checks');await ui.locator('#watchFeedback').click();
  await page.locator('#trigger').click();await page.keyboard.press('Escape');
  await expect(ui.locator('#feedbackWatchNotice')).toHaveCount(0);
  await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('.supplemental[data-check="form-feedback"]')).toHaveCount(1);
  await ui.locator('.supplemental[data-check="form-feedback"] > summary').click();
  await expect(ui.locator('.supplemental[data-check="form-feedback"]')).toContainText('interrupted');
});
