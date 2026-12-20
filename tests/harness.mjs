import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
export const {parseHTML}=await import(process.env.LINKEDOM || 'linkedom');
export const read=file=>readFileSync(new URL('../extension/'+file,import.meta.url),'utf8');
export const lib=['palette.js','preferences.js','catalog.js'].map(read).join('\n');
export const {Prefs,catalog}=vm.runInNewContext(lib+'\n;({Prefs,catalog})',{crypto,TextEncoder});
export const tick=()=>new Promise(setImmediate);
export const host='https://colab.research.google.com',popup='chrome-extension://test/popup.html';
export const setting=(id,enabled=true)=>({id,enabled,colors:catalog.find(t=>t.id===id).colors});
export function harness(db={}){
  const storage=new Set(),tabs=new Map(),calls=[],active=new Set(),events=[];
  const h={db,tabs,calls,active,events,digests:0,pathReads:0,tabURLReads:0};
  const trackedCrypto={subtle:{digest:(...args)=>{h.digests++;return crypto.subtle.digest(...args);}},randomUUID:()=>crypto.randomUUID()};
  const local={
    get:async()=>structuredClone(db),
    set:async delta=>{
      if(h.hold)await h.hold;
      if(h.rejectWrite){h.rejectWrite=false;throw Error('Storage unavailable');}
      Object.assign(db,structuredClone(delta));
      if(delta.current)for(const fn of storage)fn({current:{newValue:structuredClone(delta.current)}},'local');
    }
  };
  function idOf(spec){
    assert.equal(spec.origin,'USER');assert.equal(spec.files[0],'notebook.css');
    const id=spec.target.tabId;assert.equal(spec.target.documentIds[0],tabs.get(id).sender.documentId);
    return id;
  }
  const chrome={storage:{local},runtime:{id:'test',getURL:()=>popup,getManifest:()=>JSON.parse(read('manifest.json')),
    onInstalled:{addListener:fn=>h.install=fn},onMessage:{addListener:fn=>h.worker=fn}},
    scripting:{
      insertCSS:async spec=>{const id=idOf(spec);calls.push('insert'+id);if(h.rejectInsert)throw Error('Insert failed');active.add(id);},
      removeCSS:async spec=>{const id=idOf(spec);calls.push('remove'+id);if(h.rejectRemove)throw Error('Removal failed');active.delete(id);},
      executeScript:async spec=>{if(h.deny)throw Error('No access');tabs.get(spec.target.tabId).start();}
    },
    tabs:{
      query:async()=>[...tabs.values()].map(({sender})=>h.withheld?{id:sender.tab.id}:({id:sender.tab.id,get url(){h.tabURLReads++;return sender.url;}})),
      sendMessage:async(id,msg,opts)=>{
        if(msg.kind==='pfc-output'){events.push([id,msg.colors?.bg]);return {ok:true};}
        if(msg.kind==='pfc-sample-output')return h.sample||null;
        const t=tabs.get(id);
        if(!t?.listen||h.deny)throw Error('No receiver');
        return new Promise(resolve=>t.listen(msg,{id:'test'},resolve));
      }
    }};
  vm.runInNewContext(lib+'\n'+read('worker.js'),{chrome,importScripts(){},console});
  h.send=(msg,sender={url:popup,id:'test'})=>new Promise(resolve=>{
    if(!h.worker(msg,sender,resolve))resolve(undefined);
  });
  h.edit=action=>h.send({kind:'pfc-edit',action});
  h.bridge=()=>vm.runInNewContext(lib+'\n'+read('connection.js')+'\n;Bridge',{
    chrome:{...chrome,runtime:{...chrome.runtime,sendMessage:msg=>h.send(msg)}},crypto:trackedCrypto,TextEncoder,URL,window:{addEventListener(){}}});
  h.tab=(path='/drive/test',html='<div class="notebook-content"><div class="monaco-editor"><div class="view-lines"></div></div></div>')=>{
    const id=tabs.size+1;
    const sender={url:host+path,id:'test',frameId:0,tab:{id},documentId:'doc'+id};
    const {document,HTMLElement}=parseHTML('<html theme="light"><body>'+html+'</body></html>');
    const system={matches:false,addEventListener:(_,fn)=>system.fire=fn};
    let pathname=path;
    const t={sender,document,id,system,location:{get pathname(){h.pathReads++;return pathname;},set pathname(v){pathname=v;}},listeners:0};
    tabs.set(id,t);
    document.adoptedStyleSheets=[];
    const observers=[];
    class Observer{
      constructor(fn){this.fn=fn;observers.push(this);}
      observe(){this.observing=true;}
      disconnect(){this.observing=false;}
    }
    class Sheet {replaceSync(css){this.css=css;}}
    HTMLElement.prototype.getBoundingClientRect=function(){
      const top=this.classList.contains('far')?2000:20;
      return {top,bottom:top+100,left:0,right:780};
    };
    const getComputedStyle=el=>{
      const root=document.documentElement;
      const color=root.style.getPropertyValue('--pfc-bg');
      const on=(active.has(id)||document.adoptedStyleSheets.some(s=>s.css))&&root.hasAttribute('data-pfc-active');
      const rgb=on&&color?'rgb('+color.slice(1).match(/../g).map(c=>parseInt(c,16)).join(', ')+')':'white';
      return {backgroundColor:el.classList.contains('bad')?'red':rgb};
    };
    const context=vm.createContext({document,location:t.location,innerWidth:900,innerHeight:900,crypto:trackedCrypto,TextEncoder,
      getComputedStyle,matchMedia:()=>system,MutationObserver:Observer,CSSStyleSheet:Sheet,console,
      navigation:{addEventListener:(_,fn)=>t.navigate=fn},setTimeout:fn=>setImmediate(fn),
      chrome:{storage:{local,onChanged:{addListener:f=>storage.add(f)}},runtime:{
        id:'test',sendMessage:msg=>h.send(msg,sender),onConnect:{addListener:fn=>t.connect=fn},
        onMessage:{addListener:fn=>{t.listeners++;t.listen=fn;}}}}});
    t.start=()=>vm.runInContext(read('notebook.js'),context);
    t.check=(retry=false)=>chrome.tabs.sendMessage(id,{kind:'pfc-check',retry});
    t.bg=()=>document.documentElement.style.getPropertyValue('--pfc-bg');
    t.tree=records=>observers[0].fn(records);
    t.mode=mode=>{document.documentElement.setAttribute('theme',mode);observers[1].fn();};
    t.port=()=>{
      const p={name:'pfc-live',sender:{id:'test'},onMessage:{addListener:fn=>p.post=fn},onDisconnect:{addListener:fn=>p.close=fn}};
      t.connect(p);return p;
    };
    return t;
  };
  return h;
}
