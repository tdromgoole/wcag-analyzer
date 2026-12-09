// Deterministic fixture construction from authored markup, never scanner output.
const fs = require('node:fs');
const path = require('node:path');
const authored = require('../laboratory/check-cases');
const { rows } = require('../laboratory/check-inventory');
const directory = path.resolve(__dirname, '../laboratory/fixtures/checks');
fs.mkdirSync(directory, { recursive: true });
function write(name, body, {head='', html='lang="en"', attributes='', viewport=true, title=name}={}) {
  fs.writeFileSync(path.join(directory,name+'.html'), `<!doctype html>\n<html ${html}><head><meta charset="utf-8">${viewport?'<meta name="viewport" content="width=device-width,initial-scale=1">':''}<title>${title} — Access Lens check lab</title><style>body{font:16px/1.5 system-ui;margin:16px;color:#172b46;background:white}main{min-height:100px}button,input,select{font:inherit}iframe{width:200px;height:80px}img{width:160px;height:120px}</style>${head}</head><body ${attributes}><main><h1>${title}</h1>${body}</main></body></html>\n`);
}
for(const row of rows.filter(row=>row.kind==='axe'))for(const side of ['good','bad']) {
  if(!row[side].fixture.startsWith('fixtures/checks/'))continue;
  const spec=authored[row.id];
  write(row.id+'-'+side,spec[side],{head:spec[side+'Head'],html:spec[side+'Html']||'lang="en"',attributes:spec[side+'Body'],viewport:!spec.replaceViewport,title:row.id+' '+side});
}
write('reflow-clipped-control', '<style>body{margin:0}main{min-height:1600px}#clip-region{width:100%;overflow:clip}#case-target{width:100%}@media(max-width:400px){#case-target{margin-left:360px;width:180px}}</style><h2>Book Cedar route</h2><p>The Confirm booking control is required to finish this task.</p><div id="clip-region"><button id="case-target">Confirm booking</button></div>');
write('tabindex-good','<button id="case-target">Choose route</button>');
write('tabindex-bad','<button id="case-target" tabindex="4">Choose route</button>');
write('autoplay-good','<audio id="case-target" controls autoplay loop src="/laboratory/assets/description.wav"></audio><p>Pause and independent volume are available through native controls.</p>');
write('autoplay-bad','<audio id="case-target" autoplay loop src="/laboratory/assets/description.wav"></audio><p>No pause or volume mechanism is authored. Actual audibility depends on browser policy.</p>');
write('animation-good','<p id="case-target">Static route status.</p>');
write('animation-bad','<style>@keyframes drift{to{transform:translateX(40px)}}#case-target{animation:drift 8s linear infinite}</style><p id="case-target">Moving route status without a pause mechanism.</p>');
write('orientation-landscape-bad','<style>@media(orientation:landscape) and (max-width:1000px){#case-target{display:none}}</style><section id="case-target"><h2>Required booking task</h2><button>Confirm route</button></section><p>The task is available at the 1280-pixel baseline and in portrait, but is lost at the landscape test profile (900 by 600 CSS pixels).</p>');
write('dialog-managed-good','<button id="trigger">Open route dialog</button><dialog id="case-target" aria-labelledby="dialog-title"><h2 id="dialog-title">Route details</h2><label for="first-field">Route name</label><input id="first-field" autofocus><button id="close">Close dialog</button></dialog><script>const modal=document.querySelector("#case-target"),opener=document.querySelector("#trigger"),first=document.querySelector("#first-field"),last=document.querySelector("#close");opener.onclick=()=>modal.showModal();last.onclick=()=>modal.close();modal.addEventListener("close",()=>opener.focus());modal.addEventListener("keydown",event=>{if(event.key!=="Tab")return;if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}});</script>');
for(const [id,good,bad]of [
  ['alt-empty','<img id="case-target" src="/laboratory/assets/mountain.svg" alt="Cedar route crosses the mountain">','<p>This map is needed to choose the route.</p><img id="case-target" src="/laboratory/assets/mountain.svg" alt="">'],
  ['alt-suspicious','<img id="case-target" src="/laboratory/assets/mountain.svg" alt="Cedar route crosses the mountain">','<img id="case-target" src="/laboratory/assets/mountain.svg" alt="image">'],
  ['alt-redundant','<img id="case-target" src="/laboratory/assets/mountain.svg" alt="Cedar route crosses the mountain"><p>Choose a departure time.</p>','<img id="case-target" src="/laboratory/assets/mountain.svg" alt="Cedar route"><p>Cedar route</p>']
]){write(id+'-good',good);write(id+'-bad',bad);}
write('applicability-empty','<p>Route information only; no forms or media in this observed state.</p>');
write('applicability-media','<audio id="case-target" controls src="/laboratory/assets/quiet-tone.wav"></audio>');
write('applicability-input','<label for="case-target">Your email</label><input id="case-target" type="email">');
write('flash-analysis-bad','<section id="case-target"><h2>Inert flash-analysis specimen</h2><p>No flashing is rendered. These synthetic full-field luminance transitions are an analysis exercise, not a live page measurement.</p><pre>{"windowSeconds":1,"fullFlashes":4,"luminanceLow":0.05,"luminanceHigh":0.9,"areaSteradians":0.02,"redFlash":false}</pre></section>');
for(const side of ['good','bad'])write('state-control-'+side,`<style>#case-target{margin:20px;padding:16px;color:#111;background:white;border:2px solid #111}#case-target:hover,#case-target:focus{color:${side==='good'?'#111':'#eee'};background:white;outline:3px solid #111;outline-offset:3px}</style><button id="case-target">Choose Cedar route</button>`);
const keyboardBad={
  covered:'<span class="cover" style="width:100%;background:#fff"></span>',
  partial:'<span class="cover" style="width:50%;background:#fff"></span>',
  uncertain:'<span class="cover" style="width:100%;background:rgba(255,255,255,.5)"></span>',
  indicator:'<style>#case-target:focus{outline:none;box-shadow:none}</style>',
  hidden:'<style>#case-target{width:0!important;height:0!important;padding:0!important;border:0!important;overflow:hidden}</style>',
  outside:'<style>#case-target{position:fixed;left:-1000px;top:200px}</style>',
  repeat:'<script>document.querySelector("#case-target").addEventListener("keydown",event=>{if(event.key==="Tab")event.preventDefault()});</script>'
};
for(const [kind,bad]of Object.entries(keyboardBad))for(const side of ['good','bad'])write(`keyboard-${kind}-${side}`,`<style>.holder{position:relative;width:200px;height:60px;margin:20px}#case-target{width:200px;height:60px}#case-target:focus{outline:3px solid #111;outline-offset:2px}.cover{position:absolute;left:0;top:0;height:60px;z-index:2}</style><button id="start">Start traversal</button><div class="holder"><button id="case-target" aria-label="Choose route">Choose route</button>${side==='bad'?bad:''}</div><button id="end">End traversal</button>`);
const inventory=require('../laboratory/check-inventory');
fs.writeFileSync(path.resolve(directory,'../../check-inventory.json'),JSON.stringify({schemaVersion:'1.0',...inventory.validate(),rows:inventory.rows},null,2)+'\n');
console.log(JSON.stringify(inventory.validate()));
