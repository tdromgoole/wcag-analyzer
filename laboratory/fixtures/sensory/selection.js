for(const [id,label]of [['lake','Lake route'],['hill','Hill route']])document.getElementById(id)?.addEventListener('click',()=>{document.getElementById('outcome').textContent=label+' selected.';});
document.getElementById('reset').addEventListener('click',()=>location.reload());
