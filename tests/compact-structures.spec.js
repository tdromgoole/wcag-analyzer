const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
async function load(page){
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/sampling/cards-late-defect.html');
  for(const file of [require.resolve('axe-core/axe.min.js'),...['workflow.js','features.js','checks.js','inspection.js','export.js','save-settings.js','recovery.js','compact-evidence.js'].map(f=>path.resolve(f))])await page.addScriptTag({path:file});
  await page.evaluate(async()=>{
    const results=await accessLensFeatures.runAxe(document);
    window.source=accessLensExport({results,inventory:accessLensInventory(),scannedAt:results.timestamp});
    window.filename=await accessLensFilename(location.href);
    await accessLensSettings.retainSnapshot(source,filename);
  });
}

test('exact-value compression reduces repeated-card JSON and reconstructs every original field and snapshot identity',async({page},testInfo)=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const entries=Object.values(await accessLensSettings.retainedSnapshots()),bundle=await accessLensSettings.compactEvidence(entries);
    const expanded=await accessLensSettings.expandCompactBundle(bundle);
    const technical=structuredClone(entries[0].report);for(const key of ['manualChecks','wcagCoverage','findingVerifications'])delete technical[key];
    const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
    const hash=async value=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(value)))))].map(b=>b.toString(16).padStart(2,'0')).join('');
    const legacyBody={schemaVersion:'2.0',reportType:bundle.reportType,payloads:[{payloadId:bundle.payloads[0].payloadId,report:technical}],snapshots:bundle.snapshots,events:bundle.events};
    const legacy={...legacyBody,bundleId:await hash(legacyBody)},legacyExpanded=await accessLensSettings.expandCompactBundle(legacy);
    const bytes=value=>new TextEncoder().encode(JSON.stringify(value)).byteLength;
    return {bundle,original:entries[0],expanded:expanded[0],legacy:legacyExpanded[0],packedBytes:bytes(bundle),legacyBytes:bytes(legacy),summary:await accessLensSettings.inspectCompactBundle(bundle)};
  });
  expect(result.bundle.schemaVersion).toBe('3.0');expect(result.bundle.values.length).toBeGreaterThan(0);
  expect(result.expanded).toEqual(result.original);expect(result.legacy).toEqual(result.original);
  expect(result.expanded.report.results.violations.find(rule=>rule.id==='image-alt').nodes).toHaveLength(1);
  expect(result.packedBytes).toBeLessThan(result.legacyBytes);
  expect(result.summary.dictionaryValues).toBe(result.bundle.values.length);
  const measurement={profile:'150 synthetic div cards; one missing alternative in card 137',legacyBundleBytes:result.legacyBytes,packedBundleBytes:result.packedBytes,
    reductionPercent:Math.round((1-result.packedBytes/result.legacyBytes)*10000)/100,dictionaryValues:result.bundle.values.length,exactReconstruction:true};
  fs.writeFileSync(testInfo.outputPath('compact-measurement.json'),JSON.stringify(measurement,null,2));
  await testInfo.attach('compact-measurement',{body:Buffer.from(JSON.stringify(measurement)),contentType:'application/json'});
  console.log(JSON.stringify(measurement));
  const file=testInfo.outputPath('compact-v3.json');fs.writeFileSync(file,JSON.stringify(result.bundle));
  const validated=spawnSync(process.execPath,['scripts/validate-evidence.js',file],{encoding:'utf8'});expect(validated.status,validated.stderr).toBe(0);
  expect(JSON.parse(validated.stdout).results[0]).toMatchObject({valid:true,type:'compact-bundle',schemaVersion:'3.0'});
});

test('packed bundles reject invalid references, cycles, unused definitions, tampering and excessive expansion',async({page})=>{
  await load(page);
  const rejected=await page.evaluate(async()=>{
    const original=await accessLensSettings.compactEvidence();
    const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
    const seal=async bundle=>{const {bundleId,...body}=bundle;bundle.bundleId=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(body)))))].map(b=>b.toString(16).padStart(2,'0')).join('');};
    const changes=[b=>{b.values[0]={$evidenceRef:0};},b=>{b.payloads[0].report.results={$evidenceRef:999999};},
      b=>{b.values.push('unused-value'.repeat(10));},b=>{b.values[0]='altered-value'.repeat(10);},b=>{b.payloads[0].report.results={$evidenceRef:0,extra:true};},
      b=>{b.snapshots[0].reviewState.manualChecks={'1.1.1':{status:'pass',checkedAt:new Date().toISOString()}};},
      b=>{b.values=['x'.repeat(1024)];for(let index=0;index<6;index++)b.values.push(Array.from({length:8},()=>({$evidenceRef:index})));b.payloads[0].report={$evidenceRef:6};}];
    const outcomes=[];
    for(const change of changes){const bundle=structuredClone(original);change(bundle);await seal(bundle);try{await accessLensSettings.expandCompactBundle(bundle);outcomes.push(false);}catch(error){outcomes.push(error.code==='HISTORY_CONFLICT');}}
    return outcomes;
  });
  expect(rejected).toEqual(Array(7).fill(true));
});

test('review snapshots stay independent after dictionary expansion and encoding is deterministic',async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const reviewed=structuredClone(source);reviewed.manualChecks={'1.1.1':{status:'fail',checkedAt:new Date().toISOString(),attribution:null}};
    await accessLensSettings.retainSnapshot(reviewed,filename);
    const entries=Object.values(await accessLensSettings.retainedSnapshots()),bundle=await accessLensSettings.compactEvidence(entries),again=await accessLensSettings.compactEvidence([...entries].reverse());
    const expanded=await accessLensSettings.expandCompactBundle(bundle);
    const before=JSON.stringify(expanded[1].report);expanded[0].report.results.violations[0].nodes[0].target.push('span:nth-child(1)');
    return {schema:bundle.schemaVersion,id:bundle.bundleId,again:again.bundleId,payloads:bundle.payloads.length,snapshots:bundle.snapshots.length,independent:JSON.stringify(expanded[1].report)===before,
      unchanged:JSON.stringify(await accessLensSettings.retainedSnapshots())===JSON.stringify(Object.fromEntries(entries.map(entry=>[entry.id,entry])))};
  });
  expect(result).toMatchObject({schema:'3.0',payloads:1,snapshots:2,independent:true,unchanged:true});expect(result.id).toBe(result.again);
});
