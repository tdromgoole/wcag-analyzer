// Synthetic-only byte comparison; never reads application pages or audit folders.
const {chromium}=require('@playwright/test');
const http=require('node:http');const fs=require('node:fs/promises');const path=require('node:path');
(async()=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="en"><head><title>Synthetic evidence</title></head><body><main></main></body></html>');});let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}`);
  for(const file of [require.resolve('axe-core/axe.min.js'),...['workflow.js','features.js','inspection.js','checks.js','export.js','save-settings.js','recovery.js','compact-evidence.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  const result=await page.evaluate(async()=>{
   document.querySelector('main').innerHTML='<h1>Synthetic evidence</h1>'+Array.from({length:100},()=>'<section><h2>Sample</h2><p>Public synthetic text</p><img width="30" height="30"><button>Action</button><label>Field<input></label></section>').join('');
   const results=await accessLensFeatures.runAxe(document),report=accessLensExport({results,inventory:accessLensInventory(),scannedAt:results.timestamp});
   const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
   const bytes=value=>new TextEncoder().encode(JSON.stringify(canonical(value))).length;
   const technical=structuredClone(report);delete technical.manualChecks;delete technical.wcagCoverage;
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(technical))));const payloadId=[...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
   let fullBytes=0,decisionBytes=0,exact=true;const entries=[],filename=await accessLensFilename(location.href);
   for(let index=0;index<10;index++){
    const state=structuredClone(report);state.manualChecks={'1.1.1':{status:index%2?'pass':'fail',checkedAt:new Date(Date.now()+index*1000).toISOString(),attribution:null}};state.wcagCoverage=accessLensWorkflow.coverage(state);
    const projection={payloadId,manualChecks:state.manualChecks,wcagCoverage:state.wcagCoverage};
    fullBytes+=bytes(state);decisionBytes+=bytes(projection);
    const identity=await accessLensSettings.snapshotIdentity(state,filename);entries.push({id:identity.id,filename,report:identity.snapshot,bytes:identity.bytes,recordedAt:new Date().toISOString()});
    const reconstructed={...technical,manualChecks:projection.manualChecks,wcagCoverage:projection.wcagCoverage};exact&&=JSON.stringify(canonical(reconstructed))===JSON.stringify(canonical(state));
   }
   const actualBundle=await accessLensSettings.compactEvidence(entries),expanded=await accessLensSettings.expandCompactBundle(actualBundle);
   const actualExact=expanded.every(entry=>JSON.stringify(canonical(entry.report))===JSON.stringify(canonical(entries.find(original=>original.id===entry.id).report)));
   return {actualBundleBytes:bytes(actualBundle),actualBundlePayloads:actualBundle.payloads.length,actualBundleReconstruction:actualExact,scenario:'One synthetic scan, ten different manual-review states',elements:document.querySelectorAll('*').length,states:10,technicalPayloadBytes:bytes(technical),fullSnapshotReportBytes:fullBytes,sharedPayloadAndProjectionBytes:bytes(technical)+decisionBytes,exactReportReconstruction:exact,limitations:['Synthetic assessment of the implemented compact format; no existing archive or retention policy changed.','Compact JSON bytes only. The projection estimate excludes envelopes; actualBundleBytes includes its envelope/events. Filesystem overhead, compression and transfer costs are excluded.','Shared payloads require reference-aware portable export/import and preservation of every referenced file.','Changing technical findings requires a new payload even if the scan ID is unchanged.']};
  });
  await fs.mkdir(path.resolve('test-results'),{recursive:true});await fs.writeFile(path.resolve('test-results/archive-deduplication-assessment.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(!result.exactReportReconstruction||!result.actualBundleReconstruction)process.exitCode=1;
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
