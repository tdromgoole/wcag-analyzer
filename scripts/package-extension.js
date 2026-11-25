const fs=require('node:fs');
const path=require('node:path');
const cp=require('node:child_process');
const crypto=require('node:crypto');
const files=require('./extension-files');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const version=require('../manifest.json').version;
if(!/^\d+(?:\.\d+){1,3}$/.test(version))throw new Error('Unsupported extension version.');
cp.execFileSync(process.execPath,[path.join(__dirname,'build.js')],{stdio:'pipe',windowsHide:true});
if(fs.realpathSync(dist)!==dist)throw new Error('Release directory must be inside the workspace.');
const archive=path.join(dist,'access-lens-'+version+'.zip'),stage=fs.mkdtempSync(path.join(dist,'.package-stage-')),temporary=stage+'.zip';
try{
  for(const name of files){
    const source=path.join(dist,'access-lens',name),target=path.join(stage,name);
    if(!fs.lstatSync(source).isFile())throw new Error('Runtime input must be a regular file.');
    fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target);
  }
  if(fs.lstatSync(archive,{throwIfNoEntry:false})&&!fs.lstatSync(archive).isFile())throw new Error('Release target must be a regular file.');
  if(process.platform==='win32'){
    // Paths are environment values, never interpolated PowerShell source.
    cp.execFileSync('powershell.exe',['-NoProfile','-Command',"$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression; Add-Type -AssemblyName System.IO.Compression.FileSystem; $labArchive=[IO.Compression.ZipFile]::Open($env:ACCESS_LENS_PACKAGE_TARGET,[IO.Compression.ZipArchiveMode]::Create); try { foreach($labFile in [IO.Directory]::EnumerateFiles($env:ACCESS_LENS_PACKAGE_SOURCE,'*',[IO.SearchOption]::AllDirectories)) { $labEntryName=$labFile.Substring($env:ACCESS_LENS_PACKAGE_SOURCE.Length+1).Replace([char]92,[char]47); $null=[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($labArchive,$labFile,$labEntryName,[IO.Compression.CompressionLevel]::Optimal) } } finally { $labArchive.Dispose() }"],
      {windowsHide:true,stdio:'pipe',env:{...process.env,ACCESS_LENS_PACKAGE_SOURCE:stage,ACCESS_LENS_PACKAGE_TARGET:temporary}});
  }else cp.execFileSync('zip',['-qr',temporary,'.'],{cwd:stage,stdio:'pipe'});
  const digest=crypto.createHash('sha256').update(fs.readFileSync(temporary)).digest('hex');
  if(fs.lstatSync(archive+'.sha256',{throwIfNoEntry:false})&&!fs.lstatSync(archive+'.sha256').isFile())throw new Error('Checksum target must be a regular file.');
  fs.renameSync(temporary,archive);
  fs.writeFileSync(archive+'.sha256',digest+'  '+path.basename(archive)+'\n');
  console.log(JSON.stringify({archive:path.relative(root,archive).replaceAll('\\','/'),files:files.length,bytes:fs.statSync(archive).size,sha256:digest,published:false}));
}finally{
  // Only the freshly created staging directory is removed. Never clean scan folders.
  if(path.dirname(stage)!==dist||!path.basename(stage).startsWith('.package-stage-')||fs.realpathSync(stage)!==stage)throw new Error('Unexpected staging directory.');
  fs.rmSync(stage,{recursive:true,force:true});
  if(fs.existsSync(temporary)){if(path.dirname(temporary)!==dist||!fs.lstatSync(temporary).isFile())throw new Error('Unexpected temporary archive.');fs.unlinkSync(temporary);}
}
