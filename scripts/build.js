const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function ensureDirectory(target) {
  const relative=path.relative(root,target);
  if(relative.startsWith('..')||path.isAbsolute(relative)||fs.realpathSync(root)!==root)throw new Error('Build target must stay inside the workspace.');
  let current=root;
  for(const part of relative.split(path.sep).filter(Boolean)){
    current=path.join(current,part);
    if(!fs.existsSync(current))fs.mkdirSync(current);
    if(!fs.lstatSync(current).isDirectory()||fs.lstatSync(current).isSymbolicLink()||fs.realpathSync(current)!==current)throw new Error('Build directories must not be links.');
  }
}
function copy(source,target){
  ensureDirectory(path.dirname(target));
  if(!fs.lstatSync(source).isFile()||(fs.lstatSync(target,{throwIfNoEntry:false})&&!fs.lstatSync(target).isFile()))throw new Error('Build inputs and outputs must be regular files.');
  fs.copyFileSync(source,target);
}
copy(require.resolve('axe-core/axe.min.js'), path.join(root, 'vendor/axe.min.js'));
copy(require.resolve('axe-core/LICENSE'), path.join(root, 'vendor/AXE-LICENSE'));
const dest = path.join(root, 'dist/access-lens');
ensureDirectory(dest);
for (const file of require('./extension-files')) {
  copy(path.join(root,file==='README.md'?'EXTENSION-README.md':file),path.join(dest,file));
}
console.log('Load dist/access-lens as an unpacked browser extension.');
