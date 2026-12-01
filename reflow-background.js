// Bounded viewport emulation for an explicit reflow test. No arbitrary protocol
// commands or dimensions are accepted from page messages.
globalThis.accessLensReflowDriver = {
  session: null,
  async end() {
    const session = this.session;
    if (!session) return;
    if (session.ending) return session.ending;
    session.stopping = true;
    session.ending = (async () => {
      clearTimeout(session.timer);
      await session.setup?.catch(() => {});
      try {
        if (session.attached && session.overridden) await chrome.debugger.sendCommand({tabId:session.tabId}, 'Emulation.clearDeviceMetricsOverride');
      } finally {
        if (session.attached) await chrome.debugger.detach({tabId:session.tabId}).catch(() => {});
        if (this.session === session) this.session = null;
      }
    })();
    return session.ending;
  },
  async handle(message, sender) {
    if (!sender.tab?.id || sender.frameId !== 0 || !sender.documentId || !/^https?:/.test(sender.url || '')) return {error:'Reflow testing requires the top-level website.'};
    if (message.action === 'end') {
      const session = this.session;
      if (session && (session.tabId !== sender.tab.id || session.documentId !== sender.documentId || session.token !== message.token)) return {error:'Reflow session does not belong to this document.'};
      await this.end(); return {ok:true};
    }
    const profiles={reflow:{width:320,height:800},portrait:{width:600,height:900},landscape:{width:900,height:600}};
    const profile=message.profile||'reflow';
    if(!Object.hasOwn(profiles,profile))return {error:'Unsupported layout profile.'};
    if (message.action !== 'begin') return {error:'Unsupported reflow action.'};
    if (globalThis.accessLensDialogDriver?.session) return {error:'Dialog testing is running.'};
    if (globalThis.accessLensStateContrastDriver?.session) return {error:'State contrast testing is running.'};
    const busy = () => this.session || globalThis.accessLensKeyboardDriver?.session || globalThis.accessLensTooltipDriver?.session || globalThis.accessLensControlDiscoveryDriver?.session;
    if (busy()) return {error:'Another active test is running. Stop it before reflow testing.'};
    const settings = await accessLensSettings.read();
    if (accessLensFeatures.policy(settings, sender.url).excluded) return {error:'This page is excluded in Settings.'};
    if (!await chrome.permissions.contains({permissions:['debugger']})) return {error:'Browser debugger access is unavailable.'};
    const [active] = await chrome.tabs.query({active:true,windowId:sender.tab.windowId});
    if (active?.id !== sender.tab.id) return {error:'Keep this page active during reflow testing.'};
    if (busy()) return {error:'Another active test is running.'};
    const session = {tabId:sender.tab.id,documentId:sender.documentId,token:crypto.randomUUID(),attached:false,overridden:false};
    this.session = session;
    session.timer = setTimeout(() => { if (this.session === session) this.end().catch(() => {}); }, 15000);
    session.setup = (async () => {
      const target = {tabId:session.tabId};
      await chrome.debugger.attach(target,'1.3'); session.attached = true;
      if (session.stopping) throw new Error();
      await chrome.debugger.sendCommand(target,'Page.enable');
      const tree = await chrome.debugger.sendCommand(target,'Page.getFrameTree');
      if (session.stopping || tree.frameTree?.frame?.url !== sender.url) throw new Error();
      session.overridden = true;
      await chrome.debugger.sendCommand(target,'Emulation.setDeviceMetricsOverride',{...profiles[profile],deviceScaleFactor:0,mobile:false,screenOrientation:{type:profile==='landscape'?'landscapePrimary':'portraitPrimary',angle:profile==='landscape'?90:0}});
      if (session.stopping) throw new Error();
    })();
    try { await session.setup; return {token:session.token}; }
    catch { await this.end(); return {error:'Could not resize the test viewport. Close DevTools, keep this tab active, and retry.'}; }
  }
};
chrome.debugger?.onDetach.addListener(source => {
  if (accessLensReflowDriver.session?.tabId === source.tabId) { accessLensReflowDriver.session.attached = false; accessLensReflowDriver.end().catch(() => {}); }
});
chrome.debugger?.onEvent.addListener((source,method,params) => {
  if (accessLensReflowDriver.session?.tabId === source.tabId && ((method === 'Page.frameNavigated' && !params.frame.parentId) || method === 'Page.navigatedWithinDocument')) accessLensReflowDriver.end().catch(() => {});
});
