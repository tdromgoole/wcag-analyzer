(() => {
  const card=document.querySelector('#case-target'), source=document.querySelector('#source'), destination=document.querySelector('#destination');
  let dragging=false,moves=0;
  const update=()=>{document.querySelector('#position').textContent=destination.contains(card)?'destination':'source';document.querySelector('#moves').textContent=String(moves);};
  const move=kind=>{
    if(destination.contains(card))return;
    destination.append(card);moves++;update();if(kind==='keyboard')card.focus();
  };
  card.addEventListener('dragstart',event=>{dragging=true;event.dataTransfer.setData('text/plain','synthetic-trail-card');event.dataTransfer.effectAllowed='move';});
  card.addEventListener('dragend',()=>{dragging=false;});
  destination.addEventListener('dragover',event=>{if(dragging){event.preventDefault();event.dataTransfer.dropEffect='move';}});
  destination.addEventListener('drop',event=>{
    if(!dragging || event.dataTransfer.getData('text/plain')!=='synthetic-trail-card')return;
    event.preventDefault();move('drag');dragging=false;
  });
  card.addEventListener('keydown',event=>{
    if(document.body.dataset.mode!=='keyboard-only'||event.key!=='ArrowRight'||event.ctrlKey||event.altKey||event.metaKey)return;
    event.preventDefault();move('keyboard');
  });
  document.querySelector('#move')?.addEventListener('click',()=>move('button'));
  document.querySelector('#reset').addEventListener('click',()=>{dragging=false;moves=0;source.append(card);update();});
})();
