// Read-only validation of explicitly supplied files. No database or browser state.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const maximumBytes=25*1024*1024;
const context=vm.createContext({crypto:webcrypto,TextEncoder,URL,structuredClone},{codeGeneration:{strings:false,wasm:false}});
for(const file of ['export.js','workflow.js','features.js','save-settings.js','recovery.js','compact-evidence.js']){
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),context,{filename:file});
}
const settings=context.accessLensSettings;
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const same=(first,second)=>JSON.stringify(canonical(first))===JSON.stringify(canonical(second));
const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

async function validateArtifact(value){
  if(Buffer.byteLength(JSON.stringify(value),'utf8')>maximumBytes)throw new Error('Unsupported evidence.');
  if(value?.reportType==='compact-preserved-evidence'){
    const entries=await settings.expandCompactBundle(value);
    return {type:'compact-bundle',schemaVersion:value.schemaVersion,snapshots:entries.length,payloads:value.payloads.length,events:value.events.length};
  }
  if(value?.reportType==='preserved-snapshot'){
    const keys=['schemaVersion','reportType','id','filename','recordedAt','report','events','sourceSnapshotIds'];
    if(Object.keys(value).some(key=>!keys.includes(key))||value.schemaVersion!=='1.0'||!digest(value.id)||!Number.isFinite(Date.parse(value.recordedAt))||
      value.sourceSnapshotIds!==undefined&&(!Array.isArray(value.sourceSnapshotIds)||value.sourceSnapshotIds.length>100||!value.sourceSnapshotIds.every(digest)))throw new Error('Unsupported evidence.');
    const identity=await settings.snapshotIdentity(value.report,value.filename);
    if(identity.id!==value.id||!same(identity.snapshot,value.report))throw new Error('Unsupported evidence.');
    if(value.events!==undefined&&!same(settings.snapshotEvents({id:value.id,filename:value.filename,recordedAt:value.recordedAt,report:identity.snapshot,...(value.sourceSnapshotIds?{sourceSnapshotIds:value.sourceSnapshotIds}:{})}),value.events))throw new Error('Unsupported evidence.');
    context.accessLensFeatures.reportEvidence(identity.snapshot,value.filename);
    return {type:'preserved-snapshot',schemaVersion:value.schemaVersion,eventsVerified:value.events!==undefined};
  }
  const normalized=settings.normalizeEvidence(value);
  const projected=context.accessLensFeatures.reportEvidence(normalized,'access-lens-'+'0'.repeat(64)+'.json');
  return {type:'page-report',schemaVersion:normalized.schemaVersion,normalizationRequired:!same(normalized,value),
    findings:projected.report.results.violations.reduce((sum,rule)=>sum+rule.nodes.length,0)};
}

async function main(files){
  if(!files.length||files.length>100){process.stderr.write('Supply 1–100 explicit JSON file paths. Inputs are never modified.\n');return 2;}
  const results=[];let bytes=0;
  for(const [index,file]of files.entries()){
    try{
      const stat=fs.lstatSync(file);bytes+=stat.size;
      if(!stat.isFile()||stat.size>maximumBytes||bytes>100*1024*1024)throw new Error();
      const value=JSON.parse(fs.readFileSync(file,'utf8'));
      results.push({index:index+1,valid:true,...await validateArtifact(value)});
    }catch{results.push({index:index+1,valid:false,error:'Input could not be read or validated. Original evidence was not changed.'});}
  }
  process.stdout.write(JSON.stringify({readOnly:true,results})+'\n');return results.every(item=>item.valid)?0:1;
}
if(require.main===module)main(process.argv.slice(2)).then(code=>{process.exitCode=code;},()=>{process.stderr.write('Evidence validation could not complete. Inputs were not changed.\n');process.exitCode=1;});
module.exports={validateArtifact};
