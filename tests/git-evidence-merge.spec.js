const {test,expect}=require('@playwright/test');
const fs=require('node:fs');const path=require('node:path');const {execFileSync}=require('node:child_process');

test('separate Git checkouts preserve immutable scan archives and expose conflicting current reports',async({page},testInfo)=>{
 await page.goto('http://127.0.0.1:4178');
 for(const file of ['save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(file)});
 const evidence=await page.evaluate(async()=>{
  const filename=`access-lens-${'a'.repeat(64)}.json`,reports=[];
  for(const [index,status]of ['not-tested','pass','fail'].entries()){
   const report={schemaVersion:'2.1',privacy:{mode:'content-free'},scanId:crypto.randomUUID(),pagePath:'https://example.test/review',scannedAt:`2026-11-21T12:0${index}:00Z`,manualChecks:{'1.1.1':{status,checkedAt:`2026-11-21T12:0${index}:01Z`}},results:{violations:[],incomplete:[],passes:[],inapplicable:[]}};
   const identity=await accessLensSettings.snapshotIdentity(report,filename);
   reports.push({report,id:identity.id,payload:{schemaVersion:'1.0',reportType:'preserved-snapshot',id:identity.id,filename,recordedAt:report.scannedAt,report}});
  }
  return {filename,reports};
 });
 const root=testInfo.outputPath('isolated-git');fs.mkdirSync(root,{recursive:true});const hooks=path.join(root,'empty-hooks');fs.mkdirSync(hooks);
 const git=(cwd,args)=>execFileSync('git',['-c','core.hooksPath='+hooks,'-c','commit.gpgsign=false','-c','user.name=Evidence test','-c','user.email=evidence-test@example.invalid',...args],{cwd,encoding:'utf8',env:{...process.env,GIT_TERMINAL_PROMPT:'0'},stdio:['ignore','pipe','pipe']});
 const seed=path.join(root,'seed');fs.mkdirSync(seed);git(seed,['init','--initial-branch=main']);
 const write=(directory,item)=>{
  const archive=path.join(directory,'access-lens-history');fs.mkdirSync(archive,{recursive:true});
  fs.writeFileSync(path.join(archive,`snapshot-${item.id}.json`),JSON.stringify(item.payload,null,2)+'\n');
  fs.writeFileSync(path.join(directory,evidence.filename),JSON.stringify(item.report,null,2)+'\n');
 };
 fs.copyFileSync(path.resolve('templates/evidence.gitattributes'),path.join(seed,'.gitattributes'));
 write(seed,evidence.reports[0]);git(seed,['add','.']);git(seed,['commit','-m','Synthetic baseline']);
 const alice=path.join(root,'developer-a'),bob=path.join(root,'developer-b');
 git(root,['clone','--no-hardlinks',seed,alice]);git(root,['clone','--no-hardlinks',seed,bob]);
 write(alice,evidence.reports[1]);git(alice,['add','.']);git(alice,['commit','-m','Synthetic auditor A scan']);
 write(bob,evidence.reports[2]);git(bob,['add','.']);git(bob,['commit','-m','Synthetic auditor B scan']);
 git(alice,['fetch',bob,'main']);let conflicted=false;
 try{git(alice,['merge','--no-edit','FETCH_HEAD']);}catch(error){conflicted=error.status===1;}
 expect(conflicted).toBe(true);
 expect(git(alice,['check-attr','merge','--',evidence.filename])).toContain('merge: unset');
 // The binary merge policy leaves an unmerged Git entry rather than synthesizing JSON.
 expect(JSON.parse(fs.readFileSync(path.join(alice,evidence.filename),'utf8'))).toEqual(evidence.reports[1].report);
 expect(git(alice,['diff','--name-only','--diff-filter=U']).trim()).toBe(evidence.filename);
 for(const item of evidence.reports)expect(JSON.parse(fs.readFileSync(path.join(alice,'access-lens-history',`snapshot-${item.id}.json`),'utf8'))).toEqual(item.payload);
 // Resolve only the mutable projection; neither developer's immutable history is removed.
 fs.writeFileSync(path.join(alice,evidence.filename),JSON.stringify(evidence.reports[2].report,null,2)+'\n');
 git(alice,['add',evidence.filename]);git(alice,['commit','-m','Synthetic explicit current-report resolution']);
 const merged=evidence.reports.map(item=>JSON.parse(fs.readFileSync(path.join(alice,'access-lens-history',`snapshot-${item.id}.json`),'utf8')));
 const verified=await page.evaluate(async snapshots=>{
  return Promise.all(snapshots.map(async snapshot=>(await accessLensSettings.snapshotIdentity(snapshot.report,snapshot.filename)).id===snapshot.id));
 },merged);
 expect(verified).toEqual([true,true,true]);expect(git(alice,['status','--porcelain']).trim()).toBe('');
 // Re-merging the same evidence is idempotent.
 git(alice,['merge','--no-edit','FETCH_HEAD']);expect(fs.readdirSync(path.join(alice,'access-lens-history'))).toHaveLength(3);
});
