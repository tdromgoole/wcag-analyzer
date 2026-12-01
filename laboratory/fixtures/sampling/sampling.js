(() => {
  const mode=document.body.dataset.scenario,fixture=document.querySelector('#fixture');
  const make=(tag,text,attributes={})=>{const element=document.createElement(tag);if(text!==undefined)element.textContent=text;for(const [key,value] of Object.entries(attributes))element.setAttribute(key,value);return element;};
  const feedback=make('p','No rows selected.',{id:'feedback',role:'status'});
  if(mode==='process-review'){
    const section=make('section',undefined,{id:'case-target','aria-label':'Review selected record'});fixture.append(section);
    const selected=sessionStorage.getItem('sampling-lab-selection');
    section.append(make('h2','Confirm record review'),make('p',selected?'Selected synthetic record: '+selected:'No selection is available. Start with the selection page.',{id:'selected-record'}));
    const confirm=make('button','Confirm review',{id:'confirm',type:'button'});confirm.disabled=!selected;
    confirm.onclick=()=>{feedback.textContent='Synthetic record review complete.';sessionStorage.removeItem('sampling-lab-selection');confirm.disabled=true;};
    section.append(confirm,feedback,make('a','Return to selection',{href:'process-start.html'}));return;
  }
  const region=make('section',undefined,{'aria-label':'Synthetic records'});fixture.append(region);
  const controls=make('div',undefined,{class:'controls'}),sort=make('button','Sort records',{id:'sort',type:'button'}),next=make('button','Next page',{id:'next',type:'button'}),showError=make('button','Simulate loading error',{id:'show-error',type:'button'});
  controls.append(sort,next,showError);region.append(controls);
  const error=make('p','Synthetic data could not be loaded. Retry to restore the records.',{id:'error-message',role:'alert',hidden:''}),retry=make('button','Retry loading',{id:'retry',type:'button',hidden:''});region.append(error,retry,feedback);
  const scroll=make('div',undefined,{class:'table-scroll'}),table=make('table',undefined,{id:'case-target','data-lab-family':'records-table-v1'});
  table.append(make('caption','Synthetic trail records'));
  const thead=make('thead'),head=make('tr');for(const title of ['Select','Record','Description','Action'])head.append(make('th',title,{scope:'col'}));thead.append(head);table.append(thead);
  const tbody=make('tbody');table.append(tbody);scroll.append(table);region.append(scroll);
  const count=mode==='empty'?0:['many-rows','late-defect'].includes(mode)?240:3;
  const rows=Array.from({length:count},(_,index)=>({id:'R'+String(index+1).padStart(3,'0'),description:mode==='repeat'?'Synthetic alternate record '+(index+1):['long-text','clipped-long-text'].includes(mode)?'A long synthetic trail description with seasonal information, alternate access details, and extended notes. '.repeat(8):'Synthetic trail record '+(index+1)}));
  let page=1,ascending=false;
  const render=()=>{
    tbody.replaceChildren();table.classList.toggle('clip',mode==='clipped-long-text');
    const displayed=[...rows];if(ascending)displayed.sort((a,b)=>a.id.localeCompare(b.id));else displayed.reverse();
    displayed.forEach((record,index)=>{
      const tr=make('tr',undefined,{'data-lab-row':String(index+1)}),select=make('input',undefined,{type:'checkbox','aria-label':'Select '+(page===1?record.id:'P2-'+record.id)});select.value=page===1?record.id:'P2-'+record.id;if(index===0)select.id='select-first';
      select.onchange=()=>{feedback.textContent=tbody.querySelectorAll('input:checked').length+' rows selected.';};
      const tdSelect=make('td');tdSelect.append(select);const tdName=make('td',page===1?record.id:'P2-'+record.id);
      const description=make('td',undefined,{class:'description'});description.append(make('span',record.description,{class:'record-text'}));
      const defect=(mode==='missing-label'&&index===0)||(mode==='late-defect'&&index===136);
      const action=make('button',defect?'':'Review '+(page===1?record.id:'P2-'+record.id),{type:'button'});if(index===0)action.id='first-review';if(defect)action.id='case-defect';
      action.onclick=()=>{feedback.textContent='Review requested for '+record.id+'.';};const tdAction=make('td');tdAction.append(action);tr.append(tdSelect,tdName,description,tdAction);tbody.append(tr);
    });
    if(!rows.length){const tr=make('tr'),cell=make('td','No records match this sample.',{colspan:'4'});tr.append(cell);tbody.append(tr);}
    next.disabled=rows.length===0;feedback.textContent='Page '+page+'. '+rows.length+' records. No rows selected.';
  };
  sort.onclick=()=>{ascending=!ascending;head.children[1].setAttribute('aria-sort',ascending?'ascending':'descending');render();};
  next.onclick=()=>{page=page===1?2:1;render();};
  showError.onclick=()=>{error.hidden=false;retry.hidden=false;feedback.textContent='Loading failed.';};
  retry.onclick=()=>{error.hidden=true;retry.hidden=true;render();};render();
  if(mode==='process-start'){
    const proceed=make('button','Continue to record review',{id:'continue',type:'button'});
    proceed.onclick=()=>{if(!tbody.querySelector('input:checked')){error.hidden=false;error.textContent='Select a synthetic record before continuing.';return;}sessionStorage.setItem('sampling-lab-selection',tbody.querySelector('input:checked').value);location.href='process-review.html';};region.append(proceed);
  }
  if(mode==='overlay'){
    const button=document.querySelector('#first-review'),box=button.getBoundingClientRect(),cover=make('div',undefined,{class:'cover','aria-hidden':'true'});
    Object.assign(cover.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});document.body.append(cover);
  }
})();