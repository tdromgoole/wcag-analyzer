const { test, expect } = require('@playwright/test');
const path = require('node:path');

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  for (const file of ['export.js','workflow.js','features.js','save-settings.js','recovery.js','compact-evidence.js']) await page.addScriptTag({ path:path.resolve(file) });
  await page.evaluate(()=>{
    window.filename=`access-lens-${'a'.repeat(64)}.json`;
    window.base={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:'2026-11-23T12:00:00Z',pagePath:location.origin+'/',privacy:{mode:'content-free'},
      completeness:{status:'completed-for-scope'},results:{violations:[],incomplete:[],passes:[{id:'document-title',tags:['wcag242'],nodes:[]}],inapplicable:[]},supplementalChecks:{checks:[]},manualChecks:{}};
    window.run=(index,seconds=1)=>({id:'tooltip-interaction',name:'Tooltip interaction observations',runId:crypto.randomUUID(),scanId:base.scanId,
      recordedAt:new Date(Date.parse(base.scannedAt)+seconds*1000).toISOString(),finishedAt:new Date(Date.parse(base.scannedAt)+(seconds+1)*1000).toISOString(),
      status:'interrupted',reason:'stopped-by-user',criteria:['1.4.13'],target:[`button:nth-child(${index})`],popupTarget:[`div:nth-child(${index})`],
      observations:[],windowMs:3000,initialPopupVisible:null,reviewRequired:true,completeEnumeration:false,attribution:null});
    window.withRuns=(...runs)=>({...structuredClone(base),supplementalChecks:{checks:runs}});
  });
});

test('updating one trigger retains other triggers and rejects ambiguous equal-time runs without arbitrary selection',async({page})=>{
  const result=await page.evaluate(()=>{
    const first=run(1),second=run(2),newer=run(1,5),before=JSON.stringify([first,second]);
    const updated=accessLensWithTooltipInteraction([first,second],newer);
    const reverse=accessLensMergeTooltipInteractions([second,newer],[first]);
    const tie={...newer,runId:crypto.randomUUID()};let code;
    try{accessLensMergeTooltipInteractions([newer],[tie]);}catch(error){code=error.code;}
    return {updated,reverse,ids:[newer.runId,second.runId],code,read:accessLensReadTooltipInteractions([newer,tie,second]),unchanged:before===JSON.stringify([first,second])};
  });
  expect(result.updated.map(check=>check.runId)).toEqual(result.ids);expect(result.reverse).toEqual(result.updated);expect(result.unchanged).toBe(true);
  expect(result.code).toBe('TOOLTIP_RUN_CONFLICT');expect(result.read.checks).toHaveLength(1);expect(result.read.conflicts).toHaveLength(1);
});

test('distinct triggers survive stale queue saves and compact history while a new scan starts a separate current set',async({page})=>{
  const result=await page.evaluate(async()=>{
    const first=run(1),second=run(2),newer=run(1,5);
    await accessLensSettings.enqueue(withRuns(first),filename);await accessLensSettings.enqueue(withRuns(second),filename);await accessLensSettings.enqueue(withRuns(newer),filename);
    const current=(await accessLensSettings.pending())[filename].report;
    const expanded=await accessLensSettings.expandCompactBundle(await accessLensSettings.compactEvidence());
    const next={...structuredClone(base),scanId:crypto.randomUUID(),scannedAt:'2026-11-23T13:00:00Z'};await accessLensSettings.enqueue(next,filename);
    return {current,expected:[newer.runId,second.runId],history:expanded.flatMap(entry=>entry.report.supplementalChecks.checks.map(check=>check.runId)),original:first.runId,next:(await accessLensSettings.pending())[filename].report};
  });
  expect(result.current.supplementalChecks.checks.map(check=>check.runId)).toEqual(result.expected);
  expect(result.history).toContain(result.original);expect(result.history).toContain(result.expected[0]);expect(result.history).toContain(result.expected[1]);
  expect(result.next.supplementalChecks.checks).toEqual([]);
});

test('canonical intake rejects duplicate subjects, reused run IDs and more than 100 trigger results without truncation',async({page})=>{
  const result=await page.evaluate(()=>{
    const first=run(1),duplicate=run(1,5),second={...run(2),runId:first.runId};
    const reports=[withRuns(first,duplicate),withRuns(first,second),withRuns(...Array.from({length:101},(_,index)=>run(index+1)))];
    return reports.map(report=>{try{accessLensSettings.normalizeEvidence(report);return false;}catch{return true;}});
  });expect(result).toEqual([true,true,true]);
});

test('read-only site JSON and HTML combine same-scan trigger results and disclose equal-time ambiguity',async({page})=>{
  const result=await page.evaluate(()=>{
    const first=run(1),second=run(2),tie={...first,runId:crypto.randomUUID()};
    const record=(report,suffix='')=>accessLensFeatures.reportEvidence(report,filename.replace('.json',suffix+'.json'));
    const report=accessLensFeatures.savedSiteReport([record(withRuns(first)),record(withRuns(second),' (1)')],location.origin);
    const conflict=accessLensFeatures.savedSiteReport([record(withRuns(first)),record(withRuns(tie,second),' (1)')],location.origin);
    const newer={...withRuns(),scanId:crypto.randomUUID(),scannedAt:'2026-11-23T13:00:00Z'};
    const later=accessLensFeatures.savedSiteReport([record(withRuns(first)),record(newer,' (1)')],location.origin);
    return {report,html:accessLensFeatures.siteReportHTML(report),conflict,conflictHTML:accessLensFeatures.siteReportHTML(conflict),later};
  });
  expect(result.report.pages[0].states[0].tooltipInteractions).toHaveLength(2);expect(result.html).toContain('Active tooltip results per trigger');
  expect(result.conflict.pages[0].states[0].tooltipInteractions).toHaveLength(1);expect(result.conflict.pages[0].states[0].tooltipRunConflicts).toHaveLength(1);
  expect(result.conflict.pages[0].states[0].status).toBe('needs-review');expect(result.conflictHTML).toContain('Equal-time tooltip evidence is ambiguous');
  expect(result.later.pages[0].states[0].tooltipInteractions).toBeUndefined();
});

test('report projection retains all 100 trigger results beyond the former generic check-list limit',async({page})=>{
  const result=await page.evaluate(()=>{
    const report=withRuns(...Array.from({length:100},(_,index)=>run(index+1)));
    const reduced=accessLensFeatures.reportEvidence(report,filename);
    return accessLensFeatures.savedSiteReport([reduced],location.origin).pages[0].states[0];
  });expect(result.tooltipInteractions).toHaveLength(100);
});

test('equal-time write conflicts preserve both original runs and leave the existing queue unchanged',async({page})=>{
  const result=await page.evaluate(async()=>{
    const first=run(1),second={...first,runId:crypto.randomUUID()};
    await accessLensSettings.enqueue(withRuns(first),filename);
    const before=JSON.stringify(await accessLensSettings.read('pending-saves'));let code;
    try{await accessLensSettings.enqueue(withRuns(second),filename);}catch(error){code=error.code;}
    const unchanged=before===JSON.stringify(await accessLensSettings.read('pending-saves'));
    const runs=(await accessLensSettings.preservedEvidence()).events.filter(event=>event.eventType==='tooltip-interaction-evidence-preserved').map(event=>event.runId);
    return {code,unchanged,runs,expected:[first.runId,second.runId]};
  });expect(result.code).toBe('TOOLTIP_RUN_CONFLICT');expect(result.unchanged).toBe(true);
  expect(result.runs).toEqual(expect.arrayContaining(result.expected));
});

test('folder saves return the merged trigger set so an open inspector can retain results from stale copies',async({page})=>{
  const result=await page.evaluate(async()=>{
    const first=run(1),second=run(2);let disk=JSON.stringify(withRuns(second));
    const handle={getFile:async()=>new File([disk],filename),createWritable:async()=>({write:async value=>{disk=value;},close:async()=>{}})};
    const settings={autoSave:true,directory:{queryPermission:async()=> 'granted',getFileHandle:async name=>name===filename?handle:{getFile:async()=>new File([''],name),createWritable:async()=>({write:async()=>{},close:async()=>{}})}}};
    const read=accessLensSettings.read.bind(accessLensSettings);accessLensSettings.read=key=>key?read(key):Promise.resolve(settings);
    const response=await accessLensSettings.saveRecoverable(withRuns(first),false,filename);
    return {response,saved:JSON.parse(disk)};
  });expect(result.response.saved).toBe(true);expect(result.response.review.tooltipChecks).toHaveLength(2);
  expect(result.saved.supplementalChecks.checks).toHaveLength(2);
});

test('inspector applies merged per-trigger save responses without starting an active test',async({page})=>{
  await page.evaluate(()=>{
    window.tooltipInputs=0; window.savedTooltipRuns=null;
    window.chrome={runtime:{id:'synthetic-extension',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if(message.type==='access-lens-history')return {enabled:false};
      if(message.type==='access-lens-sitemap')return {nodes:{}};
      if(message.type==='access-lens-tooltip'){tooltipInputs++;return {};}
      if(message.type==='access-lens-save'){
        const checks=window.savedTooltipRuns ||= [run(1),run(2)].map(check=>({...check,scanId:message.report.scanId}));
        return {download:true,review:{checklist:{},tooltipChecks:checks}};
      }
      return {};
    }}};
  });
  for(const file of [require.resolve('axe-core/axe.min.js'),...['inspection.js','checks.js','content.js'].map(name=>path.resolve(name))])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Additional checks');
  const pending=page.waitForEvent('download');await ui.locator('#export').click();
  let text='';for await(const chunk of await(await pending).createReadStream())text+=chunk;
  expect(JSON.parse(text).supplementalChecks.checks.filter(check=>check.id==='tooltip-interaction')).toHaveLength(2);
  await expect(ui.locator('[data-check="tooltip-interaction"]')).toHaveCount(2);
  expect(await page.evaluate(()=>tooltipInputs)).toBe(0);
});


test('site JSON and readable HTML preserve explicit pair provenance and popup paths without inventing legacy selection',async({page})=>{
  const result=await page.evaluate(()=>{
    const explicit={...run(1),selectionSource:'auditor-selected-pair'},legacy=run(2);
    const record=accessLensFeatures.reportEvidence(withRuns(explicit,legacy),filename);
    const report=accessLensFeatures.savedSiteReport([record],location.origin);
    return {checks:report.pages[0].states[0].tooltipInteractions,html:accessLensFeatures.siteReportHTML(report),popup:explicit.popupTarget.join(' → ')};
  });expect(result.checks[0].selectionSource).toBe('auditor-selected-pair');expect(result.checks[1].selectionSource).toBeUndefined();
  expect(result.html).toContain('auditor-selected-pair');expect(result.html).toContain(result.popup);expect(result.html).toContain('not recorded (legacy)');
});


test('selection provenance cannot be smuggled onto passive supplemental checks',async({page})=>{
  const result=await page.evaluate(()=>{
    const report=withRuns({id:'tooltip-content',selectionSource:'PRIVATE_SOURCE',observations:[]});
    return [()=>accessLensSettings.normalizeEvidence(report),()=>accessLensFeatures.reportEvidence(report,filename)].map(check=>{try{check();return {rejected:false};}catch(error){return {rejected:true,message:error.message};}});
  });expect(result.every(item=>item.rejected)).toBe(true);expect(JSON.stringify(result)).not.toContain('PRIVATE_SOURCE');
});
