// Self-contained archives: original snapshot identities remain authoritative.
(() => {
  const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
  const encode = value => JSON.stringify(canonical(value));
  const hash = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(encode(value))))].map(byte => byte.toString(16).padStart(2,'0')).join('');
  const stateKeys = ['manualChecks','wcagCoverage','findingVerifications'];
  const exactKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every(key => keys.includes(key));
  const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  const refKey='$evidenceRef',literalKey='$evidenceLiteral';
  const byteLength=value=>new TextEncoder().encode(JSON.stringify(value)).byteLength;
  // Exact values only: component similarity never authorizes evidence removal.
  function packPayloads(payloads){
    const counts=new Map(),values=[],indices=new Map();
    const reports=payloads.map(payload=>canonical(payload.report));
    const count=value=>{
      const serialized=JSON.stringify(value);
      if(serialized.length>=64&&(typeof value==='string'||value&&typeof value==='object'))counts.set(serialized,(counts.get(serialized)||0)+1);
      if(value&&typeof value==='object')for(const child of Object.values(value))count(child);
    };
    reports.forEach(count);
    const pack=(value,root=false)=>{
      const serialized=JSON.stringify(value),shared=!root&&counts.get(serialized)>1;
      if(shared&&indices.has(serialized))return {[refKey]:indices.get(serialized)};
      let packed=value;
      if(Array.isArray(value))packed=value.map(child=>pack(child));
      else if(value&&typeof value==='object'){
        const entries=Object.entries(value).map(([key,child])=>[key,pack(child)]);
        packed=Object.hasOwn(value,refKey)||Object.hasOwn(value,literalKey)?{[literalKey]:entries}:Object.fromEntries(entries);
      }
      if(shared){const index=values.length;values.push(packed);indices.set(serialized,index);return {[refKey]:index};}
      return packed;
    };
    const roots=reports.map(report=>pack(report,true));
    // Values used once only through a shared parent are cheaper inline.
    const uses=values.map(()=>0);
    const visit=value=>{if(!value||typeof value!=='object')return;if(!Array.isArray(value)&&Object.hasOwn(value,refKey)){uses[value[refKey]]++;return;}for(const child of Object.values(value))visit(child);};
    roots.forEach(visit);values.forEach(visit);
    const kept=new Map();uses.forEach((count,index)=>{if(count>1)kept.set(index,kept.size);});
    const rewrite=value=>{
      if(!value||typeof value!=='object')return value;
      if(!Array.isArray(value)&&Object.hasOwn(value,refKey))return kept.has(value[refKey])?{[refKey]:kept.get(value[refKey])}:rewrite(values[value[refKey]]);
      return Array.isArray(value)?value.map(rewrite):Object.fromEntries(Object.entries(value).map(([key,child])=>[key,rewrite(child)]));
    };
    return {values:[...kept.keys()].map(index=>rewrite(values[index])),payloads:payloads.map((payload,index)=>({...payload,report:rewrite(roots[index])}))};
  }
  function unpackPayloads(payloads,values,fail){
    if(!Array.isArray(values)||!values.length||values.length>200000)fail();
    const maximum=25*1024*1024,decoded=[],dependencies=[],rootReferences=new Set();let nodes=0,total=0;
    const decode=(value,limit,references,depth=0)=>{
      if(depth>64||++nodes>2000000)fail();
      if(!value||typeof value!=='object'){
        if(typeof value==='number'&&!Number.isFinite(value))fail();
        return {value,bytes:byteLength(value),depth:0};
      }
      if(!Array.isArray(value)&&Object.hasOwn(value,refKey)){
        const index=value[refKey];
        if(Object.keys(value).length!==1||!Number.isSafeInteger(index)||index<0||index>=limit)fail();
        references.add(index);return decoded[index];
      }
      let result,bytes=2,maxDepth=0;
      if(Array.isArray(value)){
        result=value.map(child=>{const item=decode(child,limit,references,depth+1);bytes+=item.bytes;maxDepth=Math.max(maxDepth,item.depth);if(bytes>maximum)fail();return item.value;});
        bytes+=Math.max(0,value.length-1);
      }else{
        let entries=Object.entries(value);
        if(Object.hasOwn(value,literalKey)){
          if(entries.length!==1||!Array.isArray(value[literalKey]))fail();entries=value[literalKey];
          if(entries.some(pair=>!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string')||new Set(entries.map(pair=>pair[0])).size!==entries.length)fail();
        }
        result=Object.fromEntries(entries.map(([key,child])=>{const item=decode(child,limit,references,depth+1);bytes+=byteLength(key)+1+item.bytes;maxDepth=Math.max(maxDepth,item.depth);if(bytes>maximum)fail();return [key,item.value];}));
        bytes+=Math.max(0,entries.length-1);
      }
      if(bytes>maximum||maxDepth+1>64)fail();
      return {value:result,bytes,depth:maxDepth+1};
    };
    values.forEach((value,index)=>{const references=new Set();decoded.push(decode(value,index,references));dependencies.push(references);});
    const reports=payloads.map(payload=>{
      const report=decode(payload.report,decoded.length,rootReferences);total+=report.bytes;if(total>100*1024*1024)fail();return {...payload,report:report.value};
    });
    const used=new Set(),pending=[...rootReferences];
    while(pending.length){const index=pending.pop();if(used.has(index))continue;used.add(index);for(const dependency of dependencies[index])pending.push(dependency);}
    if(used.size!==values.length)fail();
    return reports;
  }
  Object.assign(accessLensSettings, {
    async inspectCompactBundle(bundle) {
      if (new TextEncoder().encode(JSON.stringify(bundle)).byteLength > 25*1024*1024) throw this.failure('BUNDLE_TOO_LARGE');
      const entries = await this.expandCompactBundle(bundle);
      return {bundleId:bundle.bundleId, snapshots:entries.length, technicalPayloads:bundle.payloads.length,
        dictionaryValues:bundle.values?.length||0,storedBytes:byteLength(bundle),expandedReportBytes:entries.reduce((sum,entry)=>sum+byteLength(entry.report),0),
        pageStates:new Set(entries.map(entry=>entry.filename)).size, events:bundle.events.length,
        rows:entries.map(entry=>({snapshotId:entry.id, filename:entry.filename, scannedAt:entry.report.scannedAt || null,
          scanId:entry.report.scanId || null, pagePath:entry.report.pagePath || null,
          findings:(entry.report.results?.violations || []).reduce((sum,rule)=>sum+(rule.nodes?.length || 0),0),
          manualDecisions:Object.keys(entry.report.manualChecks || {}).length}))};
    },
    async compactEvidence(entries) {
      const payloads = new Map(), snapshots = [], events = [];
      for (const entry of entries || Object.values(await this.retainedSnapshots())) {
        const identity = await this.snapshotIdentity(entry.report, entry.filename);
        if (identity.id !== entry.id) throw this.failure('HISTORY_CONFLICT');
        const report = identity.snapshot, technical = structuredClone(report), reviewState = {};
        for (const key of stateKeys) if (Object.hasOwn(technical,key)) { reviewState[key] = technical[key]; delete technical[key]; }
        if (technical.keyboardTest && Object.hasOwn(technical.keyboardTest,'assessment')) {
          reviewState.keyboardAssessment = technical.keyboardTest.assessment; delete technical.keyboardTest.assessment;
        }
        const payloadId = await hash(technical);
        payloads.set(payloadId, {payloadId, report: technical});
        snapshots.push({id:entry.id, filename:entry.filename, recordedAt:entry.recordedAt, payloadId, reviewState,
          ...(entry.sourceSnapshotIds ? {sourceSnapshotIds:entry.sourceSnapshotIds} : {})});
        events.push(...this.snapshotEvents({...entry, report}));
      }
      let body = {schemaVersion:'2.0', reportType:'compact-preserved-evidence', payloads:[...payloads.values()].sort((a,b)=>a.payloadId.localeCompare(b.payloadId)),
        snapshots:snapshots.sort((a,b)=>a.id.localeCompare(b.id)), events:events.sort((a,b)=>a.eventId.localeCompare(b.eventId))};
      const packed=packPayloads(body.payloads);
      const candidate={...body,schemaVersion:'3.0',payloads:packed.payloads,values:packed.values};
      if(packed.values.length&&byteLength(candidate)<byteLength(body))body=candidate;
      const bundle = {...body, bundleId:await hash(body)};
      if (new TextEncoder().encode(JSON.stringify(bundle)).byteLength > 25*1024*1024) throw this.failure('BUNDLE_TOO_LARGE');
      await this.expandCompactBundle(bundle);
      return bundle;
    },
    async expandCompactBundle(bundle) {
      const fail = () => { throw this.failure('HISTORY_CONFLICT'); };
      if (byteLength(bundle)>25*1024*1024)throw this.failure('BUNDLE_TOO_LARGE');
      const packed=bundle?.schemaVersion==='3.0';
      if (!exactKeys(bundle,['schemaVersion','reportType','bundleId','payloads','snapshots','events',...(packed?['values']:[])]) || !['2.0','3.0'].includes(bundle.schemaVersion) || bundle.reportType !== 'compact-preserved-evidence' || !digest(bundle.bundleId) ||
          !Array.isArray(bundle.payloads) || bundle.payloads.length > 100 || !Array.isArray(bundle.snapshots) || bundle.snapshots.length > 100 || !Array.isArray(bundle.events)) fail();
      const {bundleId,...body} = bundle;
      if (await hash(body) !== bundleId) fail();
      if(bundle.payloads.some(payload=>!exactKeys(payload,['payloadId','report'])||!Object.hasOwn(payload,'report')))fail();
      const decodedPayloads=packed?unpackPayloads(bundle.payloads,bundle.values,fail):bundle.payloads;
      const payloads = new Map(),payloadBytes=new Map();
      for (const payload of decodedPayloads) {
        if (!exactKeys(payload,['payloadId','report']) || !digest(payload.payloadId) || payloads.has(payload.payloadId) || await hash(payload.report) !== payload.payloadId) fail();
        const normalized = this.normalizeEvidence(payload.report);
        if (encode(normalized) !== encode(payload.report) || stateKeys.some(key=>Object.hasOwn(normalized,key)) || normalized.keyboardTest && Object.hasOwn(normalized.keyboardTest,'assessment')) fail();
        payloads.set(payload.payloadId,normalized);payloadBytes.set(payload.payloadId,byteLength(normalized));
      }
      const entries = [], seen = new Set(), used = new Set();let reconstructedBytes=0;
      for (const snapshot of bundle.snapshots) {
        if (!exactKeys(snapshot,['id','filename','recordedAt','payloadId','reviewState','sourceSnapshotIds']) || !digest(snapshot.id) || seen.has(snapshot.id) || !payloads.has(snapshot.payloadId) ||
            !Number.isFinite(Date.parse(snapshot.recordedAt)) || !exactKeys(snapshot.reviewState,[...stateKeys,'keyboardAssessment']) ||
            snapshot.sourceSnapshotIds && (!Array.isArray(snapshot.sourceSnapshotIds) || snapshot.sourceSnapshotIds.length>100 || !snapshot.sourceSnapshotIds.every(digest))) fail();
        reconstructedBytes+=payloadBytes.get(snapshot.payloadId)+byteLength(snapshot.reviewState);
        if(reconstructedBytes>100*1024*1024)fail();
        const report = structuredClone(payloads.get(snapshot.payloadId));
        for (const key of stateKeys) if (Object.hasOwn(snapshot.reviewState,key)) report[key] = snapshot.reviewState[key];
        if (Object.hasOwn(snapshot.reviewState,'keyboardAssessment')) {
          if (!report.keyboardTest) fail(); report.keyboardTest.assessment = snapshot.reviewState.keyboardAssessment;
        }
        const identity = await this.snapshotIdentity(report,snapshot.filename);
        if (identity.id !== snapshot.id) fail();
        entries.push({id:snapshot.id, filename:snapshot.filename, recordedAt:snapshot.recordedAt, report:identity.snapshot, bytes:identity.bytes,
          ...(snapshot.sourceSnapshotIds ? {sourceSnapshotIds:snapshot.sourceSnapshotIds} : {})});
        seen.add(snapshot.id); used.add(snapshot.payloadId);
      }
      if (used.size !== payloads.size) fail();
      const events = entries.flatMap(entry=>this.snapshotEvents(entry)).sort((a,b)=>a.eventId.localeCompare(b.eventId));
      if (encode(events) !== encode(bundle.events)) fail();
      return entries;
    },
    async archiveCompactEvidence() {
      return navigator.locks.request('access-lens-evidence-archive',async()=>{
        const settings = await this.read();
        if (!settings.directory) throw this.failure('NO_FOLDER');
        if (await settings.directory.queryPermission({mode:'readwrite'}) !== 'granted') throw this.failure('FOLDER_PERMISSION');
        const staged = await this.retainedSnapshots(), entries = Object.values(staged);
        if (!entries.length) return {archived:0,remaining:0};
        await this.ensureFolderReadme(settings.directory);
        const bundle = await this.compactEvidence(entries), directory = await settings.directory.getDirectoryHandle('access-lens-history',{create:true});
        const name = `bundle-${bundle.bundleId}.json`;
        let file;
        try {file=await directory.getFileHandle(name);} catch(error){if(error.name!=='NotFoundError')throw error;file=await directory.getFileHandle(name,{create:true});}
        const verify = async()=>{
          const saved=await file.getFile(); if(!saved.size)return false;
          if(saved.size>25*1024*1024)throw this.failure('HISTORY_CONFLICT');
          let parsed;try{parsed=JSON.parse(await saved.text());}catch{throw this.failure('HISTORY_CONFLICT');}
          if(parsed.bundleId!==bundle.bundleId)throw this.failure('HISTORY_CONFLICT');
          await this.expandCompactBundle(parsed);return true;
        };
        if(!await verify()){
          const stream=await file.createWritable();
          try{await stream.write(JSON.stringify(bundle));await stream.close();}catch(error){await stream.abort().catch(()=>{});throw error;}
        }
        if(!await verify())throw this.failure('HISTORY_CONFLICT');
        await this.mutate('evidence-snapshots',current=>{
          const retained=current?.entries||{};
          for(const entry of entries)if(encode(retained[entry.id])===encode(entry))delete retained[entry.id];
          return {entries:retained};
        });
        return {archived:entries.length,remaining:Object.keys(await this.retainedSnapshots()).length,bundleId:bundle.bundleId};
      });
    }
  });
})();
