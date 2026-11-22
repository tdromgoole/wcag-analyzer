// Self-contained archives: original snapshot identities remain authoritative.
(() => {
  const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
  const encode = value => JSON.stringify(canonical(value));
  const hash = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(encode(value))))].map(byte => byte.toString(16).padStart(2,'0')).join('');
  const stateKeys = ['manualChecks','wcagCoverage','findingVerifications'];
  const exactKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every(key => keys.includes(key));
  const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  Object.assign(accessLensSettings, {
    async inspectCompactBundle(bundle) {
      if (new TextEncoder().encode(JSON.stringify(bundle)).byteLength > 25*1024*1024) throw this.failure('BUNDLE_TOO_LARGE');
      const entries = await this.expandCompactBundle(bundle);
      return {bundleId:bundle.bundleId, snapshots:entries.length, technicalPayloads:bundle.payloads.length,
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
      const body = {schemaVersion:'2.0', reportType:'compact-preserved-evidence', payloads:[...payloads.values()].sort((a,b)=>a.payloadId.localeCompare(b.payloadId)),
        snapshots:snapshots.sort((a,b)=>a.id.localeCompare(b.id)), events:events.sort((a,b)=>a.eventId.localeCompare(b.eventId))};
      const bundle = {...body, bundleId:await hash(body)};
      if (new TextEncoder().encode(JSON.stringify(bundle)).byteLength > 25*1024*1024) throw this.failure('BUNDLE_TOO_LARGE');
      await this.expandCompactBundle(bundle);
      return bundle;
    },
    async expandCompactBundle(bundle) {
      const fail = () => { throw this.failure('HISTORY_CONFLICT'); };
      if (!exactKeys(bundle,['schemaVersion','reportType','bundleId','payloads','snapshots','events']) || bundle.schemaVersion !== '2.0' || bundle.reportType !== 'compact-preserved-evidence' || !digest(bundle.bundleId) ||
          !Array.isArray(bundle.payloads) || bundle.payloads.length > 100 || !Array.isArray(bundle.snapshots) || bundle.snapshots.length > 100 || !Array.isArray(bundle.events)) fail();
      const {bundleId,...body} = bundle;
      if (await hash(body) !== bundleId) fail();
      const payloads = new Map();
      for (const payload of bundle.payloads) {
        if (!exactKeys(payload,['payloadId','report']) || !digest(payload.payloadId) || payloads.has(payload.payloadId) || await hash(payload.report) !== payload.payloadId) fail();
        const normalized = this.normalizeEvidence(payload.report);
        if (encode(normalized) !== encode(payload.report) || stateKeys.some(key=>Object.hasOwn(normalized,key)) || normalized.keyboardTest && Object.hasOwn(normalized.keyboardTest,'assessment')) fail();
        payloads.set(payload.payloadId,normalized);
      }
      const entries = [], seen = new Set(), used = new Set();
      for (const snapshot of bundle.snapshots) {
        if (!exactKeys(snapshot,['id','filename','recordedAt','payloadId','reviewState','sourceSnapshotIds']) || !digest(snapshot.id) || seen.has(snapshot.id) || !payloads.has(snapshot.payloadId) ||
            !Number.isFinite(Date.parse(snapshot.recordedAt)) || !exactKeys(snapshot.reviewState,[...stateKeys,'keyboardAssessment']) ||
            snapshot.sourceSnapshotIds && (!Array.isArray(snapshot.sourceSnapshotIds) || snapshot.sourceSnapshotIds.length>100 || !snapshot.sourceSnapshotIds.every(digest))) fail();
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
