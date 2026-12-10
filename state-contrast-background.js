// Native hover and keyboard-modality focus for one explicitly selected control.
// No clicks, typing, page-provided protocol commands or arbitrary selectors.
globalThis.accessLensStateContrastDriver = {
  session:null,
  bind(target) {
    let scope=document,element;
    for(const selector of target){element=scope.querySelector(selector);if(!element)return null;scope=element.shadowRoot || element;}
    if(!element.matches('a[href],button,input:not([type="hidden"]),select,textarea,[tabindex],[role="button"],[role="link"],[role="tab"],[role="menuitem"]') || element.disabled || element.closest('[inert]'))return null;
    for(let owner=element;owner;owner=owner.parentElement || owner.getRootNode().host)if(owner.id==='access-lens-extension')return null;
    const binding={element,document,target,pointerInside:false};
    binding.enter=event=>{if(event.isTrusted)binding.pointerInside=true;};binding.leave=event=>{if(event.isTrusted)binding.pointerInside=false;};
    element.addEventListener('mouseenter',binding.enter);element.addEventListener('mouseleave',binding.leave);
    binding.cleanupTimer=setTimeout(()=>{element.removeEventListener('mouseenter',binding.enter);element.removeEventListener('mouseleave',binding.leave);},21000);
    return binding;
  },
  state() {
    let scope=document,current;
    for(const selector of this.target){current=scope.querySelector(selector);if(!current)break;scope=current.shadowRoot || current;}
    const box=this.element.getBoundingClientRect();
    let focused=document.activeElement;while(focused?.shadowRoot?.activeElement)focused=focused.shadowRoot.activeElement;
    const x=box.left+box.width/2,y=box.top+box.height/2;
    let hit=document.elementFromPoint(x,y);while(hit?.shadowRoot?.elementFromPoint(x,y)&&hit.shadowRoot.elementFromPoint(x,y)!==hit)hit=hit.shadowRoot.elementFromPoint(x,y);
    let inside=hit;while(inside && inside!==this.element)inside=inside.parentElement || inside.getRootNode().host;
    const park=[[0,0],[innerWidth-1,0],[0,innerHeight-1],[innerWidth-1,innerHeight-1]].find(([px,py])=>px<box.left||px>=box.right||py<box.top||py>=box.bottom) || [0,0];
    return {valid:this.document===document && current===this.element && this.element.isConnected,
      available:document.visibilityState==='visible' && document.hasFocus(),hit:inside===this.element,
      x,y,parkX:park[0],parkY:park[1],width:innerWidth,height:innerHeight,hovered:this.pointerInside||this.element.matches(':hover'),focused:focused===this.element,focusVisible:this.element.matches(':focus-visible')};
  },
  async capture(request,sender) {
    const session=this.session;
    if(!session||!request||Object.keys(request).some(key=>!['token','phase'].includes(key))||
        request.token!==session.token||request.phase!==session.phase||!['normal','hover','focus'].includes(request.phase)||
        sender.tab?.id!==session.tabId||sender.tab?.windowId!==session.windowId||sender.documentId!==session.documentId||sender.frameId!==0||sender.url!==session.url||
        !session.attached||session.stopping||session.working)throw new Error('State capture session unavailable.');
    session.working=true;
    const valid=()=>{if(this.session!==session||session.stopping||!session.attached)throw new Error('State capture interrupted.');};
    const command=async(method,params)=>{valid();const result=await chrome.debugger.sendCommand({tabId:session.tabId},method,params);valid();return result;};
    const verify=async()=>{
      const [active]=await chrome.tabs.query({active:true,windowId:session.windowId});
      if(active?.id!==session.tabId)throw new Error('State capture lost the active tab.');
      const tree=await command('Page.getFrameTree');
      if(tree.frameTree?.frame?.url!==session.url)throw new Error('State capture navigated.');
      const response=await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function '+this.state.toString(),returnByValue:true});
      const state=response.result?.value;
      if(!state?.valid||!state.available||!(request.phase==='hover'?state.hovered&&!state.focused:request.phase==='focus'?state.focused&&state.focusVisible&&!state.hovered:!state.hovered&&!state.focused))throw new Error('State capture changed.');
    };
    const pending=(async()=>{
      await verify();
      const image=await command('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
      if(typeof image.data!=='string'||!image.data)throw new Error('State capture unavailable.');
      await verify();valid();return 'data:image/png;base64,'+image.data;
    })();
    session.pending=pending;
    try{return await pending;}finally{session.working=false;}
  },
  async end() {
    const session=this.session;if(!session)return;if(session.ending)return session.ending;
    session.stopping=true;
    session.ending=(async()=>{
      clearTimeout(session.timer);await session.setup?.catch(()=>{});await session.pending?.catch(()=>{});
      if(session.attached){
        if(session.objectId)await chrome.debugger.sendCommand({tabId:session.tabId},'Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function(){clearTimeout(this.cleanupTimer);this.element.removeEventListener("mouseenter",this.enter);this.element.removeEventListener("mouseleave",this.leave);}'}).catch(()=>{});
        if(session.shiftDown)await chrome.debugger.sendCommand({tabId:session.tabId},'Input.dispatchKeyEvent',{type:'keyUp',key:'Shift',code:'ShiftLeft',windowsVirtualKeyCode:16,nativeVirtualKeyCode:16}).catch(()=>{});
        await chrome.debugger.sendCommand({tabId:session.tabId},'Runtime.releaseObjectGroup',{objectGroup:session.group}).catch(()=>{});
        await chrome.debugger.detach({tabId:session.tabId}).catch(()=>{});
      }
      if(this.session===session)this.session=null;
    })();return session.ending;
  },
  async handle(message,sender,approvedAction=false) {
    if(!sender.tab?.id || sender.frameId!==0 || !sender.documentId || !/^https?:/.test(sender.url || ''))return {error:'State contrast requires the top-level website.'};
    if(message.action==='begin'){
      if(globalThis.accessLensDialogDriver?.session)return {error:'Dialog testing is running.'};
      const busy=()=>this.session || globalThis.accessLensKeyboardDriver?.session || globalThis.accessLensTooltipDriver?.session || globalThis.accessLensControlDiscoveryDriver?.session || globalThis.accessLensReflowDriver?.session;
      if(busy())return {error:'Another active test is running.'};
      if(!Array.isArray(message.target)||!message.target.length||message.target.length>30||message.target.some(part=>typeof part!=='string'||part.length>4000||!/^(?:[a-z*]+:nth-child\(\d+\))(?: > [a-z*]+:nth-child\(\d+\))*$/.test(part)))return {error:'Select a current control from the scan.'};
      const settings=await accessLensSettings.read();if(accessLensFeatures.policy(settings,sender.url).excluded)return {error:'This page is excluded in Settings.'};
      if(!await chrome.permissions.contains({permissions:['debugger']}))return {error:'Browser debugger access is unavailable.'};
      const [active]=await chrome.tabs.query({active:true,windowId:sender.tab.windowId});if(active?.id!==sender.tab.id)return {error:'Keep this page active during the test.'};
      if(busy())return {error:'Another active test is running.'};
      const session={tabId:sender.tab.id,windowId:sender.tab.windowId,url:sender.url,documentId:sender.documentId,token:crypto.randomUUID(),group:'access-lens-state-'+crypto.randomUUID(),attached:false};this.session=session;
      session.timer=setTimeout(()=>{if(this.session===session)this.end().catch(()=>{});},20000);
      session.setup=(async()=>{
        const target={tabId:session.tabId};await chrome.debugger.attach(target,'1.3');session.attached=true;if(session.stopping)throw new Error();
        await chrome.debugger.sendCommand(target,'Page.enable');
        const tree=await chrome.debugger.sendCommand(target,'Page.getFrameTree');if(session.stopping||tree.frameTree?.frame?.url!==sender.url)throw new Error();
        const result=await chrome.debugger.sendCommand(target,'Runtime.evaluate',{expression:`(function ${this.bind.toString()})(${JSON.stringify(message.target)})`,objectGroup:session.group});
        if(!result.result?.objectId||result.exceptionDetails||session.stopping)throw new Error();session.objectId=result.result.objectId;
      })();
      try{await session.setup;return {token:session.token};}catch{await this.end();return {error:'Could not prepare this control. Close DevTools and rescan the current page.'};}
    }
    const session=this.session;
    if(!session||session.tabId!==sender.tab.id||session.documentId!==sender.documentId||session.token!==message.token)return {error:'State contrast session ended.'};
    if(message.action==='end'){await this.end();return {ok:true};}
    if(message.action==='activate-bypass'||message.action==='approved-activate'&&approvedAction){
      if(session.working||session.stopping)return {error:'An interaction is already running.'};
      session.working=true;
      const command=(method,params)=>chrome.debugger.sendCommand({tabId:session.tabId},method,params);
      try{
        if(message.action==='activate-bypass'){
          const allowed=await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function(){const el=this.element;if(!el.matches("a[href]")||el.hasAttribute("download")||!["","_self"].includes(el.target))return false;const url=new URL(el.href),here=new URL(location.href);const hash=url.hash;url.hash="";here.hash="";if(url.href!==here.href||!hash||/^#[!\\/]/.test(hash)||hash.includes(":~:"))return false;let id=hash.slice(1),destination=document.getElementById(id);if(!destination){try{destination=document.getElementById(decodeURIComponent(id));}catch{}}const main=document.querySelector("main,[role=main]");return Boolean(main&&destination&&(destination===main||main.contains(destination)));}',returnByValue:true});
          if(allowed.result?.value!==true)throw new Error();session.allowFragmentNavigation=true;
          await command('DOM.focus',{objectId:(await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function(){return this.element;}'})).result.objectId});
          for(const [key,code] of [['Enter',13],['Tab',9]]){
            await command('Input.dispatchKeyEvent',{type:'rawKeyDown',key,code:key,windowsVirtualKeyCode:code,nativeVirtualKeyCode:code});
            await command('Input.dispatchKeyEvent',{type:'keyUp',key,code:key,windowsVirtualKeyCode:code,nativeVirtualKeyCode:code});
            await new Promise(resolve=>setTimeout(resolve,200));
          }
        }else{
          const result=await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function '+this.state.toString(),returnByValue:true});
          const state=result.result?.value;if(!state?.valid||!state.available||!state.hit||state.x<0||state.y<0||state.x>=state.width||state.y>=state.height)throw new Error();
          for(const type of ['mousePressed','mouseReleased'])await command('Input.dispatchMouseEvent',{type,x:state.x,y:state.y,button:'left',buttons:type==='mousePressed'?1:0,clickCount:1});
        }
        return {ok:true};
      }catch{return {error:'The selected interaction could not complete. Inspect the page before retrying.'};}
      finally{session.working=false;}
    }
    if(!['state','verify'].includes(message.action)||!['normal','hover','focus'].includes(message.phase)||session.stopping||session.working)return {error:'Unsupported state contrast action.'};
    session.working=true;
    session.phase=null;
    const target={tabId:session.tabId};
    const command=async(method,params)=>{if(session.stopping)throw new Error();session.pending=chrome.debugger.sendCommand(target,method,params);const result=await session.pending;if(session.stopping)throw new Error();return result;};
    const read=async()=>{const response=await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function '+this.state.toString(),returnByValue:true});const state=response.result?.value;if(!state?.valid||!state.available)throw new Error();return state;};
    try{
      const before=await read();
      if(message.action==='verify')return {activated:message.phase==='hover'?before.hovered&&!before.focused:message.phase==='focus'?before.focused&&before.focusVisible&&!before.hovered:!before.hovered&&!before.focused};
      if(message.phase==='hover'){
        if(!before.hit||before.x<0||before.y<0||before.x>=before.width||before.y>=before.height)throw new Error();
        await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:before.x,y:before.y,button:'none',buttons:0});
      }else{
        await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:before.parkX,y:before.parkY,button:'none',buttons:0});
        if(message.phase==='normal')await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function(){this.element.blur();}'});
        else{
          // A real modifier press establishes keyboard modality without Tab
          // navigation to unrelated controls. Reachability is tested separately.
          session.shiftDown=true;
          try{
            await command('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Shift',code:'ShiftLeft',windowsVirtualKeyCode:16,nativeVirtualKeyCode:16,modifiers:8});
            const element=await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function(){return this.element;}',objectGroup:session.group});
            if(!element.result?.objectId)throw new Error();
            await command('DOM.focus',{objectId:element.result.objectId});
          }finally{
            if(!session.stopping&&session.attached)try{await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Shift',code:'ShiftLeft',windowsVirtualKeyCode:16,nativeVirtualKeyCode:16});session.shiftDown=false;}catch{}
          }
        }
      }
      await new Promise(resolve=>setTimeout(resolve,350));const after=await read();
      const activated=message.phase==='hover'?after.hovered&&!after.focused:message.phase==='focus'?after.focused&&after.focusVisible&&!after.hovered:!after.hovered&&!after.focused;
      session.phase=activated?message.phase:null;
      return {activated,focusVisible:after.focusVisible};
    }catch{await this.end();return {error:'The control changed, became unavailable, or the page lost focus. Rescan and retry.'};}
    finally{session.working=false;}
  }
};
chrome.debugger?.onDetach.addListener(source=>{if(accessLensStateContrastDriver.session?.tabId===source.tabId){accessLensStateContrastDriver.session.attached=false;accessLensStateContrastDriver.end().catch(()=>{});}});
chrome.debugger?.onEvent.addListener((source,method,params)=>{if(accessLensStateContrastDriver.session?.tabId===source.tabId&&((method==='Page.frameNavigated'&&!params.frame.parentId)||method==='Page.navigatedWithinDocument'&&!accessLensStateContrastDriver.session.allowFragmentNavigation))accessLensStateContrastDriver.end().catch(()=>{});});
