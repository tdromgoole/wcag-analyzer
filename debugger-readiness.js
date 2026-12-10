// Probe access before a full scan. Never sends input or reads page content.
globalThis.accessLensDebuggerReadiness = {
  busy:false,
  async check(sender) {
    if(this.busy)return {ready:false,reason:'active-test'};
    if(!sender.tab?.id||sender.frameId!==0||!sender.documentId||!/^https?:/.test(sender.url||''))return {ready:false,reason:'page-unavailable'};
    this.busy=true;
    let attached=false,ready=false,reason='debugger-unavailable';
    const target={tabId:sender.tab.id};
    try{
      if(!await chrome.permissions.contains({permissions:['debugger']}))return {ready:false,reason:'permission-missing'};
      const drivers=['accessLensKeyboardDriver','accessLensStateContrastDriver','accessLensDialogDriver','accessLensTooltipDriver','accessLensControlDiscoveryDriver','accessLensReflowDriver','accessLensZoomDriver'];
      if(drivers.some(name=>globalThis[name]?.session))return {ready:false,reason:'active-test'};
      const current=async()=>{
        const [active]=await chrome.tabs.query({active:true,windowId:sender.tab.windowId});
        const tab=await chrome.tabs.get(sender.tab.id);
        return active?.id===sender.tab.id&&tab.url===sender.url&&(!tab.pendingUrl||tab.pendingUrl===sender.url);
      };
      if(!await current())return {ready:false,reason:'page-unavailable'};
      await chrome.debugger.attach(target,'1.3');attached=true;
      const tree=await chrome.debugger.sendCommand(target,'Page.getFrameTree');
      ready=tree.frameTree?.frame?.url===sender.url&&await current();
      if(!ready)reason='page-unavailable';
    }catch{/* Only fixed setup reasons leave the worker. */}
    finally{
      if(attached)try{await chrome.debugger.detach(target);}catch{ready=false;}
      this.busy=false;
    }
    return ready?{ready:true}:{ready:false,reason};
  }
};
