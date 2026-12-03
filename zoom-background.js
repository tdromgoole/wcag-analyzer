// Real browser zoom, isolated to one tab. Restore the original browser settings.
globalThis.accessLensZoomDriver = {
  session:null,
  async persist(session){await accessLensSettings.write(session || {},'browser-zoom-session');},
  async sameDocument(session){
    const frames=await chrome.scripting.executeScript({target:{tabId:session.tabId,frameIds:[0]},func:()=>true});
    return frames[0]?.documentId===session.documentId;
  },
  async end(){
    const session=this.session;if(!session)return {ok:true,restored:false};
    if(session.ending)return session.ending;
    session.ending=(async()=>{
      clearTimeout(session.timer);
      try{
        if(chrome.tabs.get){
          try{await chrome.tabs.get(session.tabId);}catch{await this.persist(null);await chrome.alarms.clear('access-lens-zoom-restore');this.session=null;return {ok:true,restored:false,verified:false};}
        }
        const same=await this.sameDocument(session);
        let observedZoom=null,restored=false;
        if(same){
          observedZoom=await chrome.tabs.getZoom(session.tabId);
          const settings=await chrome.tabs.getZoomSettings(session.tabId);
          // A reviewer changing zoom/settings takes precedence over our preview.
          if(settings.mode==='automatic'&&settings.scope==='per-tab'&&Math.abs(observedZoom-session.factor)<.01){
            await chrome.tabs.setZoom(session.tabId,session.originalFactor);
            await chrome.tabs.setZoomSettings(session.tabId,{mode:session.originalSettings.mode,scope:session.originalSettings.scope});
            restored=true;
          }
        }
        await this.persist(null);await chrome.alarms.clear('access-lens-zoom-restore');this.session=null;
        return {ok:true,observedZoom,restored,verified:same&&Math.abs(observedZoom-session.factor)<.01};
      }catch{
        session.ending=null;
        return {error:'Could not restore browser zoom. Keep this tab open, restore site access, and retry Restore browser zoom. The original setting remains stored for recovery.'};
      }
    })();return session.ending;
  },
  async recover(){
    const previous=await accessLensSettings.read('browser-zoom-session');
    if(!previous.tabId)return;
    this.session=previous;await this.end();
  },
  async handle(message,sender){
    await this.ready;
    if(!sender.tab?.id||sender.frameId!==0||!sender.documentId||!/^https?:/.test(sender.url || ''))return {error:'Browser zoom requires the top-level website.'};
    if(message.action==='recover'){
      if(this.session&&(this.session.tabId!==sender.tab.id||this.session.documentId!==sender.documentId))return {error:'Restore browser zoom in its original page first.'};
      return this.end();
    }
    if(message.action==='end'){
      if(this.session&&(this.session.tabId!==sender.tab.id||this.session.documentId!==sender.documentId||this.session.token!==message.token))return {error:'Zoom session belongs to another document.'};
      return this.end();
    }
    if(message.action!=='begin'||![2,4].includes(message.factor))return {error:'Choose 200% or 400% browser zoom.'};
    if(this.session)return {error:'Restore the active browser zoom preview first.'};
    if(['accessLensKeyboardDriver','accessLensTooltipDriver','accessLensControlDiscoveryDriver','accessLensReflowDriver','accessLensDialogDriver','accessLensStateContrastDriver'].some(id=>globalThis[id]?.session))return {error:'Stop the other active test first.'};
    const settings=await accessLensSettings.read();
    if(accessLensFeatures.policy(settings,sender.url).excluded)return {error:'This page is excluded in Settings.'};
    const [active]=await chrome.tabs.query({active:true,windowId:sender.tab.windowId});
    if(active?.id!==sender.tab.id)return {error:'Keep this page active.'};
    const session={tabId:sender.tab.id,documentId:sender.documentId,token:crypto.randomUUID(),factor:message.factor,
      originalFactor:await chrome.tabs.getZoom(sender.tab.id),originalSettings:await chrome.tabs.getZoomSettings(sender.tab.id)};
    if(session.originalSettings.mode==='disabled'||session.originalSettings.mode==='manual')return {error:'Browser zoom is controlled by another setting. Use browser zoom manually and record the review.'};
    if(this.session)return {error:'Another zoom preview started. Restore it first.'};
    this.session=session;
    try{
      await this.persist(session);await chrome.alarms.create('access-lens-zoom-restore',{delayInMinutes:1});
      await chrome.tabs.setZoomSettings(session.tabId,{mode:'automatic',scope:'per-tab'});
      await chrome.tabs.setZoom(session.tabId,session.factor);
      const actual=await chrome.tabs.getZoom(session.tabId);
      if(Math.abs(actual-session.factor)>.01)throw new Error();
      session.timer=setTimeout(()=>this.end(),60000);
      return {token:session.token,factor:session.factor,actualFactor:actual,originalFactor:session.originalFactor};
    }catch{const restored=await this.end();return {error:restored.error || 'Browser zoom could not be applied and verified.'};}
  }
};
accessLensZoomDriver.ready=accessLensZoomDriver.recover().catch(()=>{});
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name==='access-lens-zoom-restore')accessLensZoomDriver.end();});
chrome.tabs.onRemoved.addListener(tabId=>{if(accessLensZoomDriver.session?.tabId===tabId){clearTimeout(accessLensZoomDriver.session.timer);accessLensZoomDriver.session=null;accessLensZoomDriver.persist(null).catch(()=>{});}});
