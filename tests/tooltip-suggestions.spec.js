const { test, expect } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');

test.beforeEach(async ({page}) => {
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/hover/complete.html');
  for(const file of ['export.js','workflow.js','features.js','checks.js','save-settings.js','recovery.js','compact-evidence.js'])await page.addScriptTag({path:path.resolve(file)});
  await page.evaluate(()=>{
    window.filename=`access-lens-${'a'.repeat(64)}.json`;
    window.base={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:'2020-01-01T00:00:00Z',pagePath:location.href,
      pageIdentity:{pageKey:'a'.repeat(64)},pageState:{key:'b'.repeat(64)},privacy:{mode:'content-free'},completeness:{status:'completed-for-scope'},
      results:{violations:[],incomplete:[],passes:[],inapplicable:[]},manualChecks:{},supplementalChecks:{checks:[]}};
    window.custom=(index=1,source=base)=>({id:'tooltip-interaction',name:'Tooltip interaction observations',runId:crypto.randomUUID(),scanId:source.scanId,
      recordedAt:new Date(Date.parse(source.scannedAt)+1000).toISOString(),finishedAt:new Date(Date.parse(source.scannedAt)+2000).toISOString(),
      status:'interrupted',reason:'stopped-by-user',criteria:['1.4.13'],target:[`button:nth-child(${index})`],popupTarget:[`div:nth-child(${index})`],
      observations:[{target:[`button:nth-child(${index})`],measurements:{phase:'hover-trigger',popupVisible:true,triggerFocused:false,triggerConnected:true,actionAttempted:true}}],
      windowMs:3000,initialPopupVisible:false,reviewRequired:true,completeEnumeration:false,attribution:null,selectionSource:'auditor-selected-pair'});
    window.withChecks=(...checks)=>({...structuredClone(base),supplementalChecks:{checks}});
    window.current=()=>({...structuredClone(base),scanId:crypto.randomUUID(),scannedAt:'2020-01-01T00:01:00Z'});
  });
});

test('suggestions project paths from previous runs without mutating current evidence, snapshots or checkpoints',async({page})=>{
  const result=await page.evaluate(async()=>{
    const check=custom();await accessLensSettings.retainSnapshot(withChecks(check),filename);const report=current();
    const before=JSON.stringify(await accessLensSettings.read('evidence-snapshots')),currentBefore=JSON.stringify(report),checkpointBefore=JSON.stringify(await accessLensSettings.read('tooltip-last-run'));
    const suggestions=await accessLensSettings.tooltipPairSuggestions(filename,report);
    return {suggestions,check,unchanged:before===JSON.stringify(await accessLensSettings.read('evidence-snapshots')) && currentBefore===JSON.stringify(report),checkpointUnchanged:checkpointBefore===JSON.stringify(await accessLensSettings.read('tooltip-last-run'))};
  });expect(result.suggestions.requiresConfirmation).toBe(true);expect(result.suggestions.scope).toBe('local');expect(result.suggestions.items).toHaveLength(1);
  expect(result.suggestions.items[0]).toEqual({target:result.check.target,popupTarget:result.check.popupTarget,sourceScanId:result.check.scanId,sourceRunId:result.check.runId,recordedAt:result.check.recordedAt,finishedAt:result.check.finishedAt});
  expect(result.unchanged).toBe(true);expect(result.checkpointUnchanged).toBe(true);expect(JSON.stringify(result.suggestions)).not.toContain('observations');
});

test('suggestions stay within the exact page, state, route identity and filename and exclude unobserved or non-historical runs',async({page})=>{
  const result=await page.evaluate(async()=>{
    const report=current();let index=1;
    async function preserve(change=()=>{},name=filename){const source={...structuredClone(base),scanId:crypto.randomUUID()};const check=custom(index++,source);source.supplementalChecks.checks=[check];change(source,check);await accessLensSettings.retainSnapshot(source,name);}
    await preserve();
    await preserve(source=>{source.pagePath=location.origin+'/another';});
    await preserve(source=>{source.pageState.key='c'.repeat(64);});
    await preserve(source=>{source.pageIdentity.pageKey='d'.repeat(64);});
    await preserve((source,check)=>{source.scanId=report.scanId;check.scanId=report.scanId;});
    await preserve((source,check)=>{check.observations=[];check.initialPopupVisible=null;});
    await preserve((source,check)=>{delete check.selectionSource;});
    await preserve((source,check)=>{check.selectionSource='declared-association';});
    await preserve((source,check)=>{check.finishedAt='2020-01-01T00:02:00Z';});
    await preserve((source,check)=>{check.recordedAt='2019-12-31T23:59:59Z';});
    await preserve(()=>{},`access-lens-${'e'.repeat(64)}.json`);
    return accessLensSettings.tooltipPairSuggestions(filename,report);
  });expect(result.items).toHaveLength(1);expect(result.items[0].target).toEqual(['button:nth-child(1)']);
});

test('identical pairs deduplicate while different historical popups stay separate choices, including tied timestamps',async({page})=>{
  const result=await page.evaluate(async()=>{
    const first=custom();await accessLensSettings.retainSnapshot(withChecks(first),filename);
    const duplicate={...first,runId:crypto.randomUUID()};await accessLensSettings.retainSnapshot(withChecks(duplicate),filename);
    const alternative={...first,runId:crypto.randomUUID(),popupTarget:['div:nth-child(2)']};await accessLensSettings.retainSnapshot(withChecks(alternative),filename);
    return accessLensSettings.tooltipPairSuggestions(filename,current());
  });expect(result.items).toHaveLength(2);expect(result.items.map(item=>item.popupTarget)).toEqual([['div:nth-child(1)'],['div:nth-child(2)']]);
});

test('suggestions disclose their 100-pair bound instead of claiming complete historical coverage',async({page})=>{
  const result=await page.evaluate(async()=>{
    await accessLensSettings.retainSnapshot(withChecks(...Array.from({length:100},(_,index)=>custom(index+1))),filename);
    await accessLensSettings.retainSnapshot(withChecks(custom(101)),filename);
    return accessLensSettings.tooltipPairSuggestions(filename,current());
  });expect(result.items).toHaveLength(100);expect(result.limited).toBe(true);
});

test('selected-folder compact archives are read only on request, with verified content and partial-scope disclosure',async({page})=>{
  const result=await page.evaluate(async()=>{
    await accessLensSettings.retainSnapshot(withChecks(custom()),filename);const bundle=await accessLensSettings.compactEvidence();
    await accessLensSettings.write({},'evidence-snapshots');let reads=0;const original=JSON.stringify(bundle);
    const directory={async *entries(){reads++;yield [`bundle-${bundle.bundleId}.json`,{kind:'file',getFile:async()=>new File([original],'bundle.json')}];yield ['bundle-'+ 'f'.repeat(64)+'.json',{kind:'file',getFile:async()=>new File([JSON.stringify({reportType:'compact-preserved-evidence'})],'invalid.json')}];}};
    const settings={directory:{queryPermission:async()=> 'granted',getDirectoryHandle:async()=>directory}};
    const read=accessLensSettings.read.bind(accessLensSettings);accessLensSettings.read=key=>key?read(key):Promise.resolve(settings);
    const local=await accessLensSettings.tooltipPairSuggestions(filename,current());const readsBefore=reads;
    const archived=await accessLensSettings.tooltipPairSuggestions(filename,current(),true);
    return {local,readsBefore,archived,unchanged:original===JSON.stringify(bundle),localSnapshots:await accessLensSettings.read('evidence-snapshots')};
  });expect(result.local.items).toHaveLength(0);expect(result.readsBefore).toBe(0);expect(result.archived.items).toHaveLength(1);
  expect(result.archived.scope).toBe('local-and-selected-folder-archive');expect(result.archived.archiveSources.invalid).toBe(1);
  expect(result.unchanged).toBe(true);expect(result.localSnapshots).toEqual({});
});

test('worker suggestion requests verify the source page and need no debugger or recovery mutation',async({page})=>{
  const context=vm.createContext({URL,chrome:{},accessLensFeatures:{policy:()=>({})},accessLensSettings:{
    read:async()=>({}),normalizeEvidence:report=>report,
    tooltipPairSuggestions:(filename,report,includeArchive)=>page.evaluate(({filename,report,includeArchive})=>accessLensSettings.tooltipPairSuggestions(filename,report,includeArchive),{filename,report,includeArchive})
  }});vm.runInContext(fs.readFileSync(path.resolve('tooltip-background.js'),'utf8'),context);
  const data=await page.evaluate(async()=>{await accessLensSettings.retainSnapshot(withChecks(custom()),filename);return {filename,report:current()};});
  const sender={tab:{id:7},frameId:0,documentId:'doc',url:page.url()};
  const result=await context.accessLensTooltipDriver.handle({action:'suggestions',...data},sender);expect(result.items).toHaveLength(1);expect(context.accessLensTooltipDriver.session).toBeNull();
  const wrong=await context.accessLensTooltipDriver.handle({action:'suggestions',...data},{...sender,url:'https://different.example/'});expect(wrong.error).toBeTruthy();
  const frame=await context.accessLensTooltipDriver.handle({action:'suggestions',...data},{...sender,frameId:1});expect(frame.error).toBeTruthy();
});

async function inspector(page, response) {
  await page.evaluate(()=>{document.getElementById('trigger').removeAttribute('aria-describedby');document.getElementById('popup').removeAttribute('role');});
  await page.exposeFunction('suggestionResponse',response || (async()=>null));
  await page.evaluate(()=>{
    window.activeTooltipRequests=[];
    window.chrome={runtime:{id:'synthetic-extension',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if(message.type==='access-lens-tooltip'){
        if(message.action==='suggestions')return await suggestionResponse(message) || accessLensSettings.tooltipPairSuggestions(message.filename,message.report,message.includeArchive);
        activeTooltipRequests.push(message);return {};
      }
      if(message.type==='access-lens-save'){window.savedCurrent=structuredClone(message.report);window.savedFilename=message.filename;return {saved:true};}
      if(message.type==='access-lens-history')return {enabled:false};if(message.type==='access-lens-sitemap')return {nodes:{}};return {};
    }}};
  });
  for(const file of [require.resolve('axe-core/axe.min.js'),path.resolve('inspection.js'),path.resolve('content.js')])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();await page.waitForFunction(()=>window.savedCurrent);
  await page.evaluate(async()=>{
    const source=structuredClone(savedCurrent);source.scanId=crypto.randomUUID();source.scannedAt=new Date(Date.parse(savedCurrent.scannedAt)-60000).toISOString();delete source.wcagCoverage;
    const trigger=accessLensChecks.target(document.getElementById('trigger')),popup=accessLensChecks.target(document.getElementById('popup'));
    const check=custom(1,source);check.target=trigger;check.popupTarget=popup;check.observations[0].target=trigger;source.supplementalChecks.checks=[check];
    await accessLensSettings.retainSnapshot(source,savedFilename);
  });
  await ui.locator('#viewSelect').selectOption('Additional checks');return ui;
}

test('historical suggestions fill only the chooser and require renewed confirmation without restoring observations',async({page})=>{
  const ui=await inspector(page);const before=await page.evaluate(()=>JSON.stringify(savedCurrent));
  await ui.locator('#chooseTooltipPair').click();await expect(ui.locator('#tooltipPairSuggestion')).toBeEnabled();
  await expect(ui.locator('#tooltipPairSuggestionStatus')).toContainText('1 historical pair');
  await expect(ui.locator('#tooltipPairSuggestion')).toHaveValue('');await expect(ui.locator('#useTooltipPair')).toBeDisabled();
  await ui.locator('#tooltipPairSuggestion').selectOption('0');await expect(ui.locator('#tooltipPairConfirmed')).not.toBeChecked();await expect(ui.locator('#useTooltipPair')).toBeDisabled();
  await ui.locator('#tooltipPairConfirmed').check();await expect(ui.locator('#useTooltipPair')).toBeEnabled();
  await ui.locator('#tooltipPairTriggerFilter').fill('button');await expect(ui.locator('#tooltipPairConfirmed')).not.toBeChecked();await expect(ui.locator('#tooltipPairSuggestion')).toHaveValue('');
  await ui.locator('#tooltipPairSuggestion').selectOption('0');await ui.locator('#tooltipPairConfirmed').check();await ui.locator('#useTooltipPair').click();
  await expect(ui.locator('#tooltipPairSummary')).toContainText('Auditor-selected popup');
  expect(await page.evaluate(()=>activeTooltipRequests)).toEqual([]);expect(await page.evaluate(()=>JSON.stringify(savedCurrent))).toBe(before);
  expect(await page.evaluate(()=>savedCurrent.supplementalChecks.checks.some(check=>check.id==='tooltip-interaction'))).toBe(false);
  await ui.locator('#tooltipTrigger').selectOption('');await expect(ui.locator('#tooltipPairSummary')).toHaveCount(0);await expect(ui.locator('#tooltipTrigger option[data-custom-pair]')).toHaveCount(0);await expect(ui.locator('#runTooltip')).toBeDisabled();
});

test('unavailable historical paths are disclosed and cannot populate a current pair',async({page})=>{
  const ui=await inspector(page);await page.evaluate(async()=>{
    const snapshots=await accessLensSettings.retainedSnapshots();const source=structuredClone(Object.values(snapshots)[0].report);
    source.supplementalChecks.checks[0].popupTarget=['div:nth-child(999)'];source.supplementalChecks.checks[0].runId=crypto.randomUUID();await accessLensSettings.retainSnapshot(source,savedFilename);
  });
  await ui.locator('#chooseTooltipPair').click();await expect(ui.locator('#tooltipPairSuggestionStatus')).toContainText('1 unavailable');
  await expect(ui.locator('#tooltipPairSuggestion option:disabled')).toHaveCount(1);await expect(ui.locator('#useTooltipPair')).toBeDisabled();
  expect(await page.evaluate(()=>activeTooltipRequests)).toEqual([]);
});

test('late suggestion responses cannot populate a closed or replaced chooser',async({page})=>{
  let resolveFirst,requests=0;
  const ui=await inspector(page,async()=>{requests++;if(requests===1)return new Promise(resolve=>{resolveFirst=resolve;});return {items:[],limited:false,scope:'local',requiresConfirmation:true};});
  await ui.locator('#chooseTooltipPair').click();await expect.poll(()=>requests).toBe(1);
  await ui.getByRole('button',{name:'Cancel selection',exact:true}).click();await ui.locator('#chooseTooltipPair').click();
  await expect(ui.locator('#tooltipPairSuggestionStatus')).toContainText('0 historical pair');
  resolveFirst({items:[],limited:false,scope:'local',requiresConfirmation:true});
  await expect(ui.locator('#tooltipPairSuggestion')).toBeDisabled();expect(await page.evaluate(()=>activeTooltipRequests)).toEqual([]);
});


test('unsupported staged sources fail without migrating or rewriting original evidence',async({page})=>{
  const result=await page.evaluate(async()=>{
    await accessLensSettings.retainSnapshot(withChecks(custom()),filename);
    const stored=await accessLensSettings.read('evidence-snapshots');Object.values(stored.entries)[0].report.supplementalChecks.checks[0].selectionSource='PRIVATE_SOURCE';
    await accessLensSettings.write(stored,'evidence-snapshots');const before=JSON.stringify(stored);let error;
    try{await accessLensSettings.tooltipPairSuggestions(filename,current());}catch(value){error={code:value.code,message:value.message};}
    return {error,unchanged:before===JSON.stringify(await accessLensSettings.read('evidence-snapshots'))};
  });expect(result.error.code).toBe('UNSAFE_EVIDENCE');expect(JSON.stringify(result.error)).not.toContain('PRIVATE_SOURCE');expect(result.unchanged).toBe(true);
});

test('archive requests disclose an unselected folder instead of claiming archive coverage',async({page})=>{
  const result=await page.evaluate(()=>accessLensSettings.tooltipPairSuggestions(filename,current(),true));
  expect(result.scope).toBe('local');expect(result.archiveSources.folderSelected).toBe(false);expect(result.items).toHaveLength(0);
});
