'use strict';
importScripts('palette.js','preferences.js','catalog.js');
const host='https://colab.research.google.com/';
const extensionId=chrome.runtime.id;
const popupURL=chrome.runtime.getURL('popup.html');
const isFrame=url=>/^https:\/\/(?:[a-z0-9-]+-)?colab\.googleusercontent\.com\/outputframe\.html(?:[?#]|$)/.test(url);
const readStore=()=>chrome.storage.local.get(['current','saved','imports']);
let edits=Promise.resolve();
// The popup can disappear while a write is pending. Serialize actions here,
// reading the latest state for each edit, including actions from other windows.
function edit(action){
  const next=edits.then(async()=>{
    const db=await readStore();
    const previous=Prefs.read(db,catalog);
    const state=action?Prefs.reduce(previous,action,catalog):previous;
    const patch={};
    if(action?.kind==='favorite'||action?.kind==='delete')patch.saved=state.saved;
    if(action?.kind==='save'||action?.kind==='delete')patch.imports=state.imports;
    if(action?.kind!=='favorite'){
      const current=Prefs.encode(state,catalog);
      if(JSON.stringify(current)!==JSON.stringify(db.current))patch.current=current;
    }
    if(Object.keys(patch).length)await chrome.storage.local.set(patch);
    return {ok:true,state};
  });
  edits=next.catch(()=>{});
  return next;
}
async function sheet(sender,enable){
  const spec={target:{tabId:sender.tab.id,documentIds:[sender.documentId]},origin:'USER',files:['notebook.css']};
  if(enable)await chrome.scripting.insertCSS(spec);
  else {
    try { await chrome.scripting.removeCSS(spec); }
    catch { await chrome.scripting.removeCSS(spec); }
  }
  return {ok:true};
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==extensionId || !msg)return;
  const tabId=sender.tab?.id;
  let task;
  if(sender.url===popupURL && msg.kind==='pfc-edit')task=edit(msg.action);
  else if(Number.isInteger(tabId) && sender.frameId===0 && sender.url?.startsWith(host) && sender.documentId){
    if(msg.kind==='pfc-sheet')task=sheet(sender,msg.enabled===true);
    if(msg.kind==='pfc-broadcast')task=chrome.tabs.sendMessage(tabId,{kind:'pfc-output',colors:msg.colors}).catch(()=>null);
  }else if(Number.isInteger(tabId)&&sender.frameId>0&&isFrame(sender.url) && msg.kind==='pfc-frame-ready'){
    task=chrome.tabs.sendMessage(tabId,{kind:'pfc-frame-query'},{frameId:0}).catch(()=>null);
  }
  if(!task)return;
  task.then(reply,e=>reply({ok:false,error:String(e.message||e)}));
  return true;
});
chrome.runtime.onInstalled.addListener(async()=>{
  await edit(null);
  const tabs=await chrome.tabs.query({url:chrome.runtime.getManifest().host_permissions});
  await Promise.allSettled(tabs.filter(t=>!t.discarded).map(tab=>
    chrome.scripting.executeScript({target:{tabId:tab.id},files:['notebook.js']})));
});
