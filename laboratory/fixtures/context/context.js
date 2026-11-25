const mode=document.querySelector('script[data-mode]').dataset.mode;
const trigger=document.getElementById('trigger'),dialog=document.getElementById('context-dialog');
let opened=false;
function show(){if(dialog.open)return;opened=true;dialog.showModal();}
if(mode==='focus-auto')trigger.addEventListener('focus',()=>{if(!opened)show();});
else if(mode==='focus-request')trigger.addEventListener('click',show);
else if(mode==='input-apply')document.getElementById('apply').addEventListener('click',()=>{if(trigger.checked)show();});
else trigger.addEventListener('change',()=>{if(trigger.checked)show();});
document.getElementById('close-dialog').addEventListener('click',()=>dialog.close());
document.getElementById('reset').addEventListener('click',()=>location.reload());
