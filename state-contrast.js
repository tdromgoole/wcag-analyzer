globalThis.accessLensStateContrast = {
  async outline(element,stateCapture) {
    const unsupported={indicatorStatus:'unsupported',indicatorReason:'unsupported-outline'};
    const style=getComputedStyle(element),width=parseFloat(style.outlineWidth),offset=parseFloat(style.outlineOffset);
    if(style.outlineStyle==='none'||!width)return {indicatorStatus:'not-observed'};
    if(style.outlineStyle!=='solid'||width<1||offset<0||style.boxShadow!=='none')return unsupported;
    const color=/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/.exec(style.outlineColor);
    if(!color)return unsupported;
    try{accessLensContrast.foreground(element);}catch{return unsupported;}
    const foreground='#'+color.slice(1).map(channel=>Number(channel).toString(16).padStart(2,'0')).join('');
    const box=element.getBoundingClientRect(),pad=width+offset+3;
    const rect={x:box.left-pad,y:box.top-pad,width:box.width+2*pad,height:box.height+2*pad};
    if(rect.x<0||rect.y<0||rect.x+rect.width>innerWidth||rect.y+rect.height>innerHeight)return unsupported;
    let background;
    for(let owner=element.parentElement || element.getRootNode().host;owner;owner=owner.parentElement || owner.getRootNode().host){
      background=accessLensContrast.solidBackground(owner,[rect]);
      if(background)break;
      const current=getComputedStyle(owner);
      if(current.backgroundImage!=='none'||!['rgba(0, 0, 0, 0)','transparent'].includes(current.backgroundColor))return unsupported;
    }
    if(!background)return unsupported;
    try{
      let response;
      try{response=await accessLensFeatures.sendRuntime({type:'access-lens-contrast-capture',viewport:{width:innerWidth,height:innerHeight},rect,...(stateCapture?{stateCapture}:{})});}
      catch{return {indicatorStatus:'unsupported',indicatorReason:'capture-unavailable'};}
      if(!response?.image)return {indicatorStatus:'unsupported',indicatorReason:'capture-unavailable'};
      const bitmap=await createImageBitmap(await(await fetch(response.image.dataUrl)).blob());
      try{
        const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
        const ctx=canvas.getContext('2d',{colorSpace:'srgb',willReadFrequently:true});ctx.drawImage(bitmap,0,0);
        const sx=response.image.scaleX || canvas.width/rect.width,sy=response.image.scaleY || canvas.height/rect.height;
        const matches=(x,y,expected)=>{
          const px=Math.floor((x-rect.x)*sx+(response.image.offsetX || 0)),py=Math.floor((y-rect.y)*sy+(response.image.offsetY || 0));
          if(px<0||py<0||px>=canvas.width||py>=canvas.height)return false;
          const pixel=ctx.getImageData(px,py,1,1,{colorSpace:'srgb'}).data;
          return accessLensContrast.rgb(expected).every((channel,index)=>Math.abs(channel-pixel[index])<=2);
        };
        for(const fraction of [.25,.5,.75]){
          for(const [x,y,dx,dy] of [[box.left+box.width*fraction,box.top,0,-1],[box.left+box.width*fraction,box.bottom,0,1],[box.left,box.top+box.height*fraction,-1,0],[box.right,box.top+box.height*fraction,1,0]]){
            if(!matches(x+dx*(offset+width/2),y+dy*(offset+width/2),foreground)||!matches(x+dx*(offset+width+2),y+dy*(offset+width+2),background))return unsupported;
          }
        }
      }finally{bitmap.close();}
    }catch{return unsupported;}
    const indicatorRatio=accessLensContrast.ratio(foreground,background);
    return {indicatorStatus:indicatorRatio>=3?'meets-threshold':'below-threshold',indicatorRatio,indicatorExpectedRatio:3,indicatorForeground:foreground,indicatorBackground:background,indicatorMethod:'css-solid-outline-with-pixel-verification'};
  },
  async measure(target,phase,activated,signal,token) {
    const measurements={phase,stateActivated:activated===true,textStatus:'not-activated',indicatorStatus:'not-tested'};
    if(!activated)return {target,measurements};
    signal?.throwIfAborted();
    const results={violations:[],passes:[],inapplicable:[],incomplete:[{id:'color-contrast',tags:['wcag143'],nodes:[{target,any:[{id:'color-contrast',data:{messageKey:'bgOverlap'}}],all:[],none:[]}]}]};
    const stateCapture=token?{token,phase}:undefined;
    await accessLensFeatures.secondPass(results,{signal,allowScroll:false,stateCapture});
    const bucket=['violations','passes','incomplete'].find(bucket=>results[bucket].some(rule=>rule.id==='color-contrast'));
    const node=results[bucket]?.find(rule=>rule.id==='color-contrast')?.nodes[0];
    measurements.textStatus=bucket==='passes'?'pass':bucket==='violations'?'fail':'unresolved';
    if(measurements.textStatus==='unresolved')measurements.textReason=accessLensStateContrastTextReasons.includes(node?.secondPass?.reason)?node.secondPass.reason:'unsupported-check';
    const check=node&&[...node.any,...node.all,...node.none].find(check=>check.id==='color-contrast');
    if(check){Object.assign(measurements,accessLensFeatures.contrastEvidence(check).measurements);if(['computed-css-solid-background','rendered-background-with-text-temporarily-hidden'].includes(check.data?.automaticBackground?.method))measurements.method=check.data.automaticBackground.method;}
    if(phase==='focus'){
      let scope=document,element;for(const selector of target){element=scope.querySelector(selector);if(!element)break;scope=element.shadowRoot || element;}
      Object.assign(measurements,element?await this.outline(element,stateCapture):{indicatorStatus:'unsupported',indicatorReason:'unsupported-outline'});
    }
    return {target,measurements};
  }
};
