// Observe one user-opened modal, then use native Tab/Shift+Tab/Escape only.
globalThis.accessLensDialogDriver = {
  session:null,
  bind(target,triggerTarget) {
    const resolve=target=>{let scope=document,node;for(const selector of target||[]){node=scope.querySelector(selector);if(!node)return null;scope=node.shadowRoot||node;}return node;};
    const dialog=resolve(target),trigger=resolve(triggerTarget);
    if(!dialog?.matches('dialog,[role="dialog"],[role="alertdialog"]'))return null;
    for(let owner=dialog;owner;owner=owner.parentElement||owner.getRootNode().host)if(owner.id==='access-lens-extension')return null;
    const locate=element=>{
      const safe=new Set('html body main header footer nav section article aside div span p a button input select option textarea label img svg ul ol li table thead tbody tr th td h1 h2 h3 h4 h5 h6 form fieldset legend video audio iframe dialog details summary canvas'.split(' ')),parts=[];
      while(element?.nodeType===1){parts.unshift(`${safe.has(element.localName)?element.localName:'*'}:nth-child(${[...element.parentNode.children].indexOf(element)+1})`);if(element.parentElement)element=element.parentElement;else{const host=element.getRootNode().host;return host?[...locate(host),parts.join(' > ')]:[parts.join(' > ')];}}return [];
    };
    return {dialog,trigger,target,triggerTarget,document,resolve,locate};
  },
  inspect() {
    let focused=document.activeElement;while(focused?.shadowRoot?.activeElement)focused=focused.shadowRoot.activeElement;
    let inside=focused;while(inside&&inside!==this.dialog)inside=inside.parentElement||inside.getRootNode().host;
    const rect=this.dialog.getBoundingClientRect(),style=getComputedStyle(this.dialog);
    const nativeModal=this.dialog.matches('dialog:modal'),declaredModal=this.dialog.getAttribute('aria-modal')==='true';
    const dialogVisible=this.dialog.isConnected&&rect.width>0&&rect.height>0&&style.visibility==='visible'&&style.display!=='none'&&Number(style.opacity)>0;
    const triggerConnected=Boolean(this.trigger?.isConnected&&this.resolve(this.triggerTarget)===this.trigger);
    const focusTarget=this.locate(focused),target=focusTarget.length&&focusTarget.length<=30&&focusTarget.every(part=>part.length<=4000)?focusTarget:this.target;
    return {valid:this.document===document&&(this.resolve(this.target)===this.dialog||!this.dialog.isConnected&&!this.resolve(this.target)),available:document.visibilityState==='visible',
      target,measurements:{dialogVisible,nativeModal,declaredModal,focusInside:inside===this.dialog,documentFocused:document.hasFocus(),
        browserBoundary:!focused||['html','body'].includes(focused.localName)||!document.hasFocus(),frameBoundary:focused?.localName==='iframe',
        triggerConnected,triggerReturned:triggerConnected?focused===this.trigger:null}};
  },
  async end(reason='stopped-by-user') {
    const session=this.session;if(!session)return;if(session.ending)return session.ending;
    session.reason ||= reason;session.stopping=true;
    session.ending=(async()=>{
      clearTimeout(session.timer);await session.setup?.catch(()=>{});await session.pending?.catch(()=>{});
      if(session.attached){
        if(session.keyDown)await chrome.debugger.sendCommand({tabId:session.tabId},'Input.dispatchKeyEvent',{...session.keyDown,type:'keyUp'}).catch(()=>{});
        await chrome.debugger.sendCommand({tabId:session.tabId},'Runtime.releaseObjectGroup',{objectGroup:session.group}).catch(()=>{});
        await chrome.debugger.detach({tabId:session.tabId}).catch(()=>{});
      }
      if(this.session===session)this.session=null;
    })();return session.ending;
  },
  async handle(message,sender) {
    if(!sender.tab?.id||sender.frameId!==0||!sender.documentId||!/^https?:/.test(sender.url||''))return {error:'Dialog testing requires the top-level website.'};
    if(message.action==='cancel'){
      if(this.session?.tabId===sender.tab.id&&this.session.documentId===sender.documentId&&this.session.runId===message.runId)await this.end();
      return {ok:true};
    }
    if(message.action!=='run')return {error:'Unsupported dialog action.'};
    const busy=()=>this.session||globalThis.accessLensKeyboardDriver?.session||globalThis.accessLensTooltipDriver?.session||globalThis.accessLensControlDiscoveryDriver?.session||globalThis.accessLensReflowDriver?.session||globalThis.accessLensStateContrastDriver?.session;
    if(busy())return {error:'Another active test is running.'};
    const validTarget=value=>Array.isArray(value)&&value.length>0&&value.length<=30&&value.every(part=>typeof part==='string'&&part.length<=4000&&/^(?:[a-z*]+:nth-child\(\d+\))(?: > [a-z*]+:nth-child\(\d+\))*$/.test(part));
    const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
    if(!validTarget(message.target)||message.triggerTarget!==null&&!validTarget(message.triggerTarget)||!uuid.test(message.scanId||'')||!uuid.test(message.runId||''))return {error:'Scan the current page and watch a modal opening first.'};
    const settings=await accessLensSettings.read();if(accessLensFeatures.policy(settings,sender.url).excluded)return {error:'This page is excluded in Settings.'};
    if(!await chrome.permissions.contains({permissions:['debugger']}))return {error:'Browser debugger access is unavailable.'};
    const [active]=await chrome.tabs.query({active:true,windowId:sender.tab.windowId});if(active?.id!==sender.tab.id)return {error:'Keep this tab active.'};
    if(busy())return {error:'Another active test is running.'};
    const recordedAt=new Date().toISOString(),check={id:'dialog-behavior',name:'Modal dialog behavior',runId:message.runId,scanId:message.scanId,recordedAt,finishedAt:recordedAt,status:'interrupted',reason:'driver-unavailable',criteria:['2.1.1','2.1.2','2.4.3'],target:message.target,triggerTarget:message.triggerTarget,dialogMeasurements:[],observations:[],truncated:false,reviewRequired:true,completeEnumeration:false};
    const session={tabId:sender.tab.id,documentId:sender.documentId,runId:message.runId,group:'access-lens-dialog-'+message.runId,attached:false};this.session=session;
    const target={tabId:session.tabId};
    session.timer=setTimeout(()=>{if(this.session===session)this.end('time-limit').catch(()=>{});},15000);
    const command=async(method,params)=>{if(session.stopping)throw new Error();session.pending=chrome.debugger.sendCommand(target,method,params);const result=await session.pending;if(session.stopping)throw new Error();return result;};
    const record=async phase=>{
      const response=await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function '+this.inspect.toString(),returnByValue:true});
      const state=response.result?.value;if(!state?.valid||!state.available){session.reason='dialog-changed';throw new Error();}
      const observation={target:state.target,measurements:{phase,step:check.dialogMeasurements.length,...state.measurements}};check.dialogMeasurements.push(observation);return observation.measurements;
    };
    const press=async(key,reverse=false)=>{
      const params={key,code:key,windowsVirtualKeyCode:key==='Tab'?9:27,nativeVirtualKeyCode:key==='Tab'?9:27,modifiers:reverse?8:0};
      session.keyDown=params;await command('Input.dispatchKeyEvent',{...params,type:'rawKeyDown'});
      await command('Input.dispatchKeyEvent',{...params,type:'keyUp'});session.keyDown=null;
      await new Promise(resolve=>setTimeout(resolve,100));
    };
    try{
      session.setup=(async()=>{
        await chrome.debugger.attach(target,'1.3');session.attached=true;if(session.stopping)throw new Error();
        await command('Page.enable');const tree=await command('Page.getFrameTree');if(tree.frameTree?.frame?.url!==sender.url){session.reason='page-navigated';throw new Error();}
        const response=await command('Runtime.evaluate',{expression:`(function ${this.bind.toString()})(${JSON.stringify(message.target)},${JSON.stringify(message.triggerTarget)})`,objectGroup:session.group});
        if(!response.result?.objectId||response.exceptionDetails)throw new Error();session.objectId=response.result.objectId;
      })();await session.setup;
      const entry=await record('entry');
      if(!entry.dialogVisible||!entry.nativeModal&&!entry.declaredModal){session.reason='not-modal';throw new Error();}
      if(entry.frameBoundary){session.reason='frame-boundary';throw new Error();}
      if(!entry.focusInside||entry.browserBoundary){session.reason=entry.browserBoundary?'browser-boundary':'initial-focus-outside';throw new Error();}
      for(const phase of ['tab','shift-tab'])for(let step=0;step<8;step++){
        const before=await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function '+this.inspect.toString(),returnByValue:true});
        const current=before.result?.value;
        if(!current?.valid||!current.available||!current.measurements.dialogVisible||!current.measurements.focusInside||current.measurements.browserBoundary){session.reason='dialog-changed';throw new Error();}
        if(current.measurements.frameBoundary){session.reason='frame-boundary';throw new Error();}
        if(!current.measurements.nativeModal&&!current.measurements.declaredModal){session.reason='not-modal';throw new Error();}
        await press('Tab',phase==='shift-tab');const state=await record(phase);
        if(state.frameBoundary){session.reason='frame-boundary';throw new Error();}
        if(!state.focusInside||state.browserBoundary){session.reason=state.browserBoundary?'browser-boundary':'focus-escaped';throw new Error();}
      }
      const closing=await command('Runtime.callFunctionOn',{objectId:session.objectId,functionDeclaration:'function '+this.inspect.toString(),returnByValue:true});
      if(!closing.result?.value?.valid||!closing.result.value.available||!closing.result.value.measurements.dialogVisible||!closing.result.value.measurements.focusInside||closing.result.value.measurements.browserBoundary||closing.result.value.measurements.frameBoundary){session.reason='dialog-changed';throw new Error();}
      await press('Escape');await record('escape');check.status='completed-for-scope';check.reason='sequence-complete';
    }catch{check.reason=session.reason||'driver-unavailable';}
    finally{await this.end();}
    check.finishedAt=new Date().toISOString();check.observations=check.dialogMeasurements.filter(item=>item.measurements.phase==='escape'?item.measurements.dialogVisible||item.measurements.triggerReturned!==true:!item.measurements.focusInside&&!item.measurements.browserBoundary);
    return {check:accessLensDialogCheck(check)};
  }
};
chrome.debugger?.onDetach.addListener(source=>{if(accessLensDialogDriver.session?.tabId===source.tabId){accessLensDialogDriver.session.attached=false;accessLensDialogDriver.end('driver-disconnected').catch(()=>{});}});
chrome.debugger?.onEvent.addListener((source,method,params)=>{if(accessLensDialogDriver.session?.tabId===source.tabId&&((method==='Page.frameNavigated'&&!params.frame.parentId)||method==='Page.navigatedWithinDocument'))accessLensDialogDriver.end('page-navigated').catch(()=>{});});
