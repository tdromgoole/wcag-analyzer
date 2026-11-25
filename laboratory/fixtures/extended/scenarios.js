const scenario=document.body.dataset.scenario,$=id=>document.getElementById(id);let count=0;
if(scenario.startsWith('resize-')){$('trigger').onclick=()=>document.documentElement.style.fontSize='200%';$('reset').onclick=()=>document.documentElement.style.removeProperty('font-size');}
if(scenario.startsWith('shortcut-')){const select=()=>{$('outcome').textContent=(++count)+' selections';};$('trigger').onclick=select;document.addEventListener('keydown',event=>{if(event.key.toLowerCase()==='s'&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&(scenario!=='shortcut-toggle'||$('enabled').checked)&&(scenario!=='shortcut-focused'||document.activeElement===$('trigger')))select();});}
if(scenario.startsWith('updates-')&&scenario!=='updates-static'){let paused=false;setInterval(()=>{if(!paused)$('outcome').textContent='Update '+(++count);},1000);if($('trigger'))$('trigger').onclick=()=>{paused=!paused;$('trigger').textContent=paused?'Resume updates':'Pause updates';};}
if(scenario.startsWith('label-'))$('trigger').onclick=()=>$('outcome').textContent='Search requested.';
if(scenario.startsWith('instructions-'))$('trigger').onclick=()=>$('outcome').textContent=$('entry').checkValidity()?'Demo code accepted.':'Code not accepted.';
if(scenario.startsWith('deletion-')){
 const key='laboratory-demo-routes:'+location.pathname,priorKey=key+':undo';if(sessionStorage.getItem(key)===null)sessionStorage.setItem(key,JSON.stringify(['Lake route','Hill route']));
 const render=()=>{$('records').replaceChildren(...JSON.parse(sessionStorage.getItem(key)).map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));$('undo').hidden=scenario!=='deletion-undo'||sessionStorage.getItem(priorKey)===null;};
 const remove=()=>{const previous=JSON.parse(sessionStorage.getItem(key));if(scenario==='deletion-undo')sessionStorage.setItem(priorKey,JSON.stringify(previous));sessionStorage.setItem(key,JSON.stringify(previous.filter(name=>name!=='Lake route')));$('review').hidden=true;$('outcome').textContent='Selected demo route deleted.';render();};
 $('trigger').onclick=()=>{if(!$('selected').checked){$('outcome').textContent='Select a route first.';return;}if(scenario==='deletion-review')$('review').hidden=false;else remove();};
 $('confirm').onclick=()=>{if(!$('review').hidden&&$('selected').checked)remove();};$('back').onclick=()=>{$('review').hidden=true;$('selected').focus();};$('undo').onclick=()=>{sessionStorage.setItem(key,sessionStorage.getItem(priorKey));sessionStorage.removeItem(priorKey);$('outcome').textContent='Deletion reversed.';render();};render();
}
if(scenario.startsWith('auth-')){$('trigger').onclick=()=>$('outcome').textContent=(scenario==='auth-password'?$('entry').value==='trail-demo':$('entry').value==='11')?'Demo access granted.':'Demo check not satisfied.';if(scenario==='auth-puzzle')$('entry').addEventListener('paste',event=>event.preventDefault());if($('alternative'))$('alternative').onclick=()=>$('outcome').textContent='Demo access granted without calculation.';}

if(scenario.startsWith('sets-identification-'))$('search-action').onclick=()=>$('outcome').textContent='No matching demo routes.';
