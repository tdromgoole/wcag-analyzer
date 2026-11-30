globalThis.accessLensDialogs = {
  watch({signal,timeout=30000}={}) {
    const visible=element=>{
      const rect=element.getBoundingClientRect(),style=getComputedStyle(element);
      return rect.width>0&&rect.height>0&&style.visibility==='visible'&&Number(style.opacity)>0&&
        (element.matches('dialog:modal')||element.getAttribute('aria-modal')==='true'&&element.matches('[role="dialog"],[role="alertdialog"]'));
    };
    const candidates=()=>accessLensChecks.elements().elements.filter(element=>element.matches('dialog,[role="dialog"],[role="alertdialog"]')&&visible(element));
    const initial=new Set(candidates());let trigger=null;
    return new Promise((resolve,reject)=>{
      let observer,interval,timer,done=false;
      const finish=(result,error)=>{
        if(done)return;done=true;observer?.disconnect();clearInterval(interval);clearTimeout(timer);
        document.removeEventListener('pointerdown',remember,true);document.removeEventListener('keydown',remember,true);signal?.removeEventListener('abort',abort);
        if(error)reject(new Error(error));else resolve(result);
      };
      const abort=()=>finish(null,'watch-stopped');
      const remember=event=>{
        if(!event.isTrusted||event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
        const path=event.composedPath();if(path.some(node=>node?.id==='access-lens-extension'))return;
        const control=path.find(node=>node instanceof Element&&node.matches('button,a[href],input,select,textarea,[tabindex],[role="button"],[role="link"]'));
        if(control)trigger=control;
      };
      const inspect=()=>{
        if(signal?.aborted){abort();return;}
        const current=candidates();for(const element of initial)if(!current.includes(element))initial.delete(element);
        const dialog=current.find(element=>!initial.has(element));
        if(dialog)finish({target:accessLensChecks.target(dialog),triggerTarget:trigger?.isConnected?accessLensChecks.target(trigger):null});
      };
      document.addEventListener('pointerdown',remember,true);document.addEventListener('keydown',remember,true);signal?.addEventListener('abort',abort,{once:true});
      observer=new MutationObserver(inspect);observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['open','aria-modal','hidden','style','class']});
      interval=setInterval(inspect,100);timer=setTimeout(()=>finish(null,'watch-timeout'),timeout);
      inspect();
    });
  }
};
