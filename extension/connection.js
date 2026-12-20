'use strict';
const Bridge=(()=>{
  let tab,port;
  async function connect(allowPins=false){
    // Let Chrome filter the active tab. Do not fetch or parse its URL path unless consented.
    const [active]=await chrome.tabs.query({active:true,currentWindow:true,url:'https://colab.research.google.com/*'});
    if(tab&&tab.id!==active?.id)close();
    tab=null;
    // Chrome can ignore a URL query filter when site access is withheld.
    // Check that URL metadata is available without reading its value.
    if(!active || !Object.hasOwn(active,'url'))return '';
    tab={id:active.id};
    if(!allowPins || (await chrome.storage.local.get('current')).current?.pinConsent!==true)return '';
    const url=new URL(active.url);
    if(url.origin!=='https://colab.research.google.com')return '';
    return Prefs.key(url.pathname,true);
  }
  async function check(enabled,bg,output,retry=false){
    if(retry)await connect();
    if(!tab)return ['Open a Colab tab and allow site access.',true];
    const ask=()=>chrome.tabs.sendMessage(tab.id,{kind:'pfc-check',bg:enabled?bg:null,retry},{frameId:0});
    let result;
    try{result=await ask();}catch{}
    if(!result){
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:['notebook.js'],injectImmediately:true});
      result=await ask();
    }
    if(result?.state==='reset-failed')return ['Colors off · Chrome cleanup pending',true];
    if(!enabled&&result?.state==='off')return ['Connected · Theme off',false];
    if(result?.state==='no-notebook')return ['Connected · Open a notebook',true];
    if(result?.state==='mismatch')return ['Visible '+(result.notebook===false?'page':'editor')+' color mismatch',true];
    if(!enabled||result?.state!=='verified'||result.bg!==bg)return ['Refresh the notebook and retry.',true];
    const what=result.editor&&result.notebook?'Page + editor':result.notebook?'Page only':'Editor only';
    let extra='';
    if(output){
      const response=await chrome.tabs.sendMessage(tab.id,{kind:'pfc-sample-output',bg}).catch(()=>null);
      if(response?.output===false)return ['Output sample mismatch',true];
      extra=response?.output===true?' + 1 output':' · frames unchecked';
    }
    return [what+' sampled'+(result.fallback?' · fallback':extra),!!result.fallback];
  }
  function preview(data){
    if(!tab||(!data&&!port))return;
    if(!port){
      const next=chrome.tabs.connect(tab.id,{name:'pfc-live',frameId:0});
      port=next;
      next.onDisconnect.addListener(()=>{void chrome.runtime.lastError;if(next===port)port=null;});
    }
    try{port.postMessage(data||{});}catch{port=null;}
  }
  function close(){if(port)port.disconnect();port=null;}
  window.addEventListener('pagehide',close);
  return {connect,check,preview,close,connected:()=>!!tab,
    load:()=>chrome.storage.local.get(['current','saved','imports']),
    edit:action=>chrome.runtime.sendMessage({kind:'pfc-edit',action})};
})();
