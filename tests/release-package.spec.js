const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const cp=require('node:child_process');
const crypto=require('node:crypto');
const files=require('../scripts/extension-files');
test('local release archive contains exactly runtime files and matching bytes, excluding stale development data',()=>{
  test.skip(process.platform!=='win32','Windows archive reader used by this packaging check.');
  const root=path.resolve('.');cp.execFileSync(process.execPath,['scripts/build.js'],{cwd:root,windowsHide:true});
  const stale=path.join(root,'dist/access-lens','private-sentinel-'+crypto.randomUUID()+'.json');fs.writeFileSync(stale,'PRIVATE_SENTINEL');
  try{
    const output=JSON.parse(cp.execFileSync(process.execPath,['scripts/package-extension.js'],{cwd:root,encoding:'utf8',windowsHide:true}));
    expect(output.published).toBe(false);expect(output.files).toBe(files.length);
    const archive=path.resolve(output.archive);expect(path.dirname(archive)).toBe(path.join(root,'dist'));
    const entries=JSON.parse(cp.execFileSync('powershell.exe',['-NoProfile','-Command',"Add-Type -AssemblyName System.IO.Compression.FileSystem; $labZip=[IO.Compression.ZipFile]::OpenRead($env:ACCESS_LENS_VERIFY_ARCHIVE); try { @($labZip.Entries | ForEach-Object { $labEntryStream=$_.Open(); $labHasher=[Security.Cryptography.SHA256]::Create(); try { [pscustomobject]@{name=$_.FullName;hash=([BitConverter]::ToString($labHasher.ComputeHash($labEntryStream))).Replace('-','').ToLowerInvariant()} } finally {$labEntryStream.Dispose();$labHasher.Dispose()} }) | ConvertTo-Json -Compress } finally {$labZip.Dispose()}"],{encoding:'utf8',windowsHide:true,env:{...process.env,ACCESS_LENS_VERIFY_ARCHIVE:archive}}));
    expect(entries.map(entry=>entry.name).sort()).toEqual([...files].sort());expect(entries.every(entry=>!entry.name.includes('\\'))).toBe(true);
    for(const entry of entries)expect(entry.hash).toBe(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'dist/access-lens',entry.name))).digest('hex'));
    expect(output.sha256).toBe(crypto.createHash('sha256').update(fs.readFileSync(archive)).digest('hex'));expect(fs.readFileSync(archive+'.sha256','utf8')).toContain(output.sha256);
    const manifest=JSON.parse(fs.readFileSync(path.join(root,'dist/access-lens/manifest.json'),'utf8'));expect(files).toContain(manifest.background.service_worker);expect(files).toContain(manifest.options_ui.page);
    expect(fs.readFileSync(stale,'utf8')).toBe('PRIVATE_SENTINEL');
  }finally{fs.unlinkSync(stale);}
});
