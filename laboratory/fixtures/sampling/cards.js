(() => {
  const mode=document.body.dataset.scenario,container=document.querySelector('#case-target');
  const count=['cards-many','cards-late-defect'].includes(mode)?150:3;
  const make=(tag,text,attrs={})=>{const element=document.createElement(tag);if(text!==undefined)element.textContent=text;for(const [name,value] of Object.entries(attrs))element.setAttribute(name,value);return element;};
  const titles=['Forest trail access improvements announced','New seasonal route information is available','Community briefing on woodland route planning'];
  for(let index=0;index<count;index++){
    const title=(index===0&&['cards-long-headline','cards-clipped','cards-responsive'].includes(mode)?'An extended synthetic headline covering seasonal woodland access, route changes, alternative paths, weather conditions and community events across multiple districts. '.repeat(3):titles[index%titles.length])+(count>3?' '+(index+1):'');
    const card=make('div',undefined,{class:'news-card','data-lab-family':'news-card-v1','data-lab-card':String(index+1)});
    const missingImage=mode==='cards-optional'&&index===0,missingMetadata=mode==='cards-optional'&&index===1;
    if(!missingImage){
      const image=make('img',undefined,{class:'card-thumbnail',src:'../../assets/mountain.svg',width:'185',height:'185'});
      const defect=(mode==='cards-missing-alt'&&index===0)||(mode==='cards-late-defect'&&index===136);
      if(!defect)image.alt=mode==='cards-repeated-alt'?title:'Synthetic mountain landscape';
      if(defect)image.id='card-defect';card.append(image);
    }else card.classList.add('no-thumbnail');
    const copy=make('div',undefined,{class:'card-copy'}),heading=make('h3',undefined,{class:'card-title'});
    const empty=mode==='cards-empty-link'&&index===0;
    const link=make('a',empty?'':title,{href:'#story-destination'});if(index===0)link.id=empty?'card-defect':'first-headline';if(empty)link.classList.add('empty-name');heading.append(link);copy.append(heading);
    if(mode==='cards-clipped'&&index===0)card.classList.add('clipped-card');
    copy.append(make('p','Synthetic information about trail access, community activities and route planning. Record-specific content remains separate from shared layout and behavior.',{class:'card-excerpt'}));
    if(!missingMetadata){
      const meta=make('div',undefined,{class:'card-meta'});
      const author=make('div');author.append(make('span','●',{'aria-hidden':'true',class:'metadata-icon'}),make('a','Trail editor '+(index+1),{href:'#story-destination'}));
      const date=make('div');date.append(make('span','▦',{'aria-hidden':'true',class:'metadata-icon'}),make('time','November 1, 2026',{datetime:'2026-11-01'}));
      const comments=make('div');comments.append(make('span','▣',{'aria-hidden':'true',class:'metadata-icon'}),make('a',String(index%3)+' comments',{href:'#story-destination','aria-label':String(index%3)+' comments on '+title}));
      meta.append(author,date,comments);copy.append(meta);
    }
    if(mode==='cards-nested'){
      const decoration=make('div',undefined,{class:'nested-decoration','aria-hidden':'true'});for(let i=0;i<3;i++)decoration.append(make('div'));copy.append(decoration);
    }
    card.append(copy);container.append(card);
  }
})();