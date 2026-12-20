import {test} from 'node:test';
import assert from 'node:assert/strict';
import {harness,setting,Prefs,tick} from './harness.mjs';
test('installation, already-open tabs, one sheet across changes, navigation and native mode',async()=>{
  const h=harness({current:setting('Iris')});const t=h.tab();
  await h.install();t.start();
  assert.equal(h.db.current.schema,4);assert.equal(t.listeners,1);
  assert.equal((await t.check()).state,'verified');assert.deepEqual(h.calls,['insert1']);
  const root=t.document.documentElement;
  const before=root.style.getPropertyValue('--pfc-token5');
  t.mode('dark');await t.check();assert.notEqual(root.style.getPropertyValue('--pfc-token5'),before);
  await h.edit({kind:'choose',id:'Parchment'});await t.check();
  assert.equal(t.bg(),'#fbf4e5');assert.deepEqual(h.calls,['insert1']);
  await h.edit({kind:'power',value:false});assert.equal((await t.check()).state,'off');
  assert.equal(h.active.size,0);assert(!root.hasAttribute('data-pfc-active'));
});
test('failed cleanup immediately disables rules and retry clears the previous browser sheet',async()=>{
  const h=harness({current:setting('Iris')});const t=h.tab();t.start();await t.check();
  h.rejectRemove=true;await h.edit({kind:'power',value:false});
  assert.equal((await t.check()).state,'reset-failed');
  assert(!t.document.documentElement.hasAttribute('data-pfc-active'));
  assert(h.active.has(1));assert.deepEqual(h.calls,['insert1','remove1','remove1']);
  h.rejectRemove=false;assert.equal((await t.check(true)).state,'off');assert(!h.active.size);
});
test('local fallback, missing document and shadow sheets, and retry after browser recovery',async()=>{
  const h=harness({current:setting('Parchment')});const t=h.tab();h.rejectInsert=true;
  const root=t.document.querySelector('.notebook-content').attachShadow({mode:'open'});root.adoptedStyleSheets=[];
  t.start();assert((await t.check()).fallback);assert.equal(root.adoptedStyleSheets.length,1);
  t.document.adoptedStyleSheets=[];root.adoptedStyleSheets=[];
  assert.equal((await t.check()).state,'mismatch');
  assert.equal((await t.check(true)).state,'verified');assert.equal(root.adoptedStyleSheets.length,1);
  h.rejectInsert=false;assert(!(await t.check(true)).fallback);assert.equal(t.document.adoptedStyleSheets.length,0);
  h.active.clear();assert.equal((await t.check(true)).state,'verified');assert(h.active.has(1));
  assert.equal(root.adoptedStyleSheets.length,1);
});
test('offscreen matches cannot mask visible errors, partial and missing surfaces are explicit',async()=>{
  const h=harness({current:setting('Parchment')});
  const t=h.tab('/drive/x','<div class="notebook-content"></div><div class="monaco-editor far"></div><div class="monaco-editor bad"></div><div class="lazy-virtualized"></div>');
  t.start();const a=await t.check();assert.equal(a.state,'mismatch');assert.equal(a.live,false);assert.equal(a.lazy,true);
  t.document.body.innerHTML='<div class="notebook-content"></div>';
  assert.equal((await t.check()).editor,null);
  t.document.body.innerHTML='<div class="monaco-editor"></div>';
  assert.equal((await t.check()).notebook,null);
  t.document.body.innerHTML='';assert.equal((await t.check()).state,'no-notebook');
});
test('100 virtual/live replacements skip token trees, nested additions visit 1,051 unique elements once',async()=>{
  const h=harness({current:setting('Parchment')});const t=h.tab();t.start();await t.check();
  const doc=t.document,host=doc.querySelector('.notebook-content');
  let visits=0;
  const count=el=>Object.defineProperty(el,'shadowRoot',{get(){visits++;return null;}});
  for(let i=0;i<100;i++){
    host.innerHTML='<div class="'+(i%2?'monaco-editor':'lazy-virtualized')+'"><span></span></div>';
    const el=host.firstElementChild;count(el.firstElementChild);
    t.tree([{target:host,addedNodes:[el]},{target:el,addedNodes:[el.firstElementChild]}]);
  }
  assert.equal(visits,0);
  const rec=[];
  const add=parent=>{
    const el=doc.createElement('div');count(el);parent.append(el);
    rec.push({target:parent,addedNodes:[el]});return el;
  };
  const top=add(host);
  for(let i=0;i<50;i++){const child=add(top);for(let j=0;j<20;j++)add(child);}
  t.tree(rec);assert.equal(visits,1051);assert.deepEqual(h.calls,['insert1']);
  assert.equal((await t.check()).state,'verified');
});
test('two tabs, device preferences, pins, navigation, frame handshake, previews and disconnect',async()=>{
  const h=harness({current:setting('Iris')});const a=h.tab('/drive/first'),b=h.tab('/drive/second');
  a.start();b.start();await Promise.all([a.check(),b.check()]);
  await h.edit({kind:'prefs',patch:{auto:true}});
  await h.edit({kind:'pin-consent',value:true});
  await h.edit({kind:'choose',id:'Nord',key:await Prefs.key('/drive/first',true)});
  const nord=setting('Nord').colors.bg;
  await a.check();await b.check();assert.equal(a.bg(),nord);assert.equal(b.bg(),'#fbf4e5');
  for(const t of [a,b]){t.system.matches=true;t.system.fire();await t.check();}
  assert.equal(a.bg(),nord);assert.equal(b.bg(),'#201f35');
  const port=a.port();port.post({colors:setting('Parchment').colors});await a.check();
  assert.equal(a.bg(),'#fbf4e5');assert.equal(b.bg(),'#201f35');
  port.close();await a.check();assert.equal(a.bg(),nord);
  const frame={...a.sender,frameId:4,url:'https://abc-colab.googleusercontent.com/outputframe.html'};
  const get=()=>h.send({kind:'pfc-frame-ready'},frame);
  assert.equal((await get()).colors.bg,nord);
  await h.edit({kind:'prefs',patch:{output:false}});assert.equal((await get()).colors,null);
  a.location.pathname='/drive/next';a.navigate();await tick();await a.check(true);
  assert.equal(a.bg(),'#201f35');
});
test('queue preserves a delayed first edit and subsequent picks, a failed write does not break the next',async()=>{
  const h=harness();let release;h.hold=new Promise(r=>release=r);
  const promises=['Iris','Nord','Parchment'].map(id=>h.edit({kind:'choose',id}));
  promises.push(h.edit({kind:'favorite',id:'Nord',value:true}));
  await tick();assert(!h.db.current);release();await Promise.all(promises);
  assert.equal(h.db.current.id,'Parchment');assert.deepEqual(h.db.saved,['Nord']);
  h.rejectWrite=true;assert(!(await h.edit({kind:'choose',id:'Nord'})).ok);
  assert((await h.edit({kind:'choose',id:'Iris'})).ok);assert.equal(h.db.current.id,'Iris');
});
test('denied access, unrelated pages and frames cannot inject, active tab reconnects, output status is qualified',async()=>{
  const h=harness({current:setting('Iris')});const bridge=h.bridge();
  await bridge.connect();assert((await bridge.check(true,'#201f35',true))[1]);
  const t=h.tab();await bridge.connect();h.deny=true;
  await assert.rejects(bridge.check(true,'#201f35',true));assert(!h.calls.length);h.deny=false;
  for(const patch of [{id:'other'},{url:'https://example.com'},{frameId:1},{documentId:null}]){
    assert.equal(await h.send({kind:'pfc-sheet',enabled:true},{...t.sender,...patch}),undefined);
  }
  assert.equal(await h.send({kind:'pfc-edit',action:{kind:'power',value:false}},t.sender),undefined);
  assert.match((await bridge.check(true,'#201f35',true))[0],/unchecked/);
  h.sample={output:false};assert((await bridge.check(true,'#201f35',true))[1]);
  h.sample={output:true};assert.match((await bridge.check(true,'#201f35',true))[0],/1 output/);
});
test('a late Off after a delayed selection survives reopening, a disconnected root can be reattached',async()=>{
  const h=harness({current:setting('Iris')});const t=h.tab();t.start();await t.check();
  const host=t.document.createElement('section'),root=host.attachShadow({mode:'open'});
  root.adoptedStyleSheets=[];
  const attach=()=>{t.document.body.append(host);t.tree([{target:t.document.body,addedNodes:[host]}]);};
  attach();assert.equal(root.adoptedStyleSheets.length,1);
  host.remove();root.adoptedStyleSheets=[];attach();assert.equal(root.adoptedStyleSheets.length,1);
  let release;h.hold=new Promise(r=>release=r);
  const a=h.edit({kind:'choose',id:'Nord'}),b=h.edit({kind:'power',value:false});
  await tick();release();await Promise.all([a,b]);
  assert.equal((await t.check()).state,'off');assert(!h.active.size);
  assert.equal(root.adoptedStyleSheets[0].css,'');
  const next=h.tab('/drive/reopen');next.start();assert.equal((await next.check()).state,'off');
  assert.equal(h.db.current.id,'Nord');assert.equal(h.db.current.enabled,false);
});
test('a document starting before its HTML element adopts the current theme once a root appears',async()=>{
  const h=harness({current:setting('Iris')});const t=h.tab();
  const root=t.document.documentElement;root.remove();t.start();await tick();
  t.document.append(root);t.document.dispatchEvent(new t.document.defaultView.Event('DOMContentLoaded'));
  assert.equal((await t.check()).state,'verified');assert.deepEqual(h.calls,['insert1']);
});
test('unsupported typed CSS properties keep the native font and still apply theme colors',async()=>{
  const h=harness({current:{...setting('Iris'),font:'Consolas'}});
  const t=h.tab();t.start();
  assert.equal((await t.check()).state,'verified');
  assert.equal(t.bg(),'#201f35');
  assert(!t.document.documentElement.hasAttribute('data-pfc-font'));
});

test('no URL reads or hashes before opt-in; revoke clears all keys and stops route processing',async()=>{
  const first=await Prefs.key('/drive/first',true);
  const old={...setting('Iris'),schema:3,pins:{[first]:'Nord'}};
  const h=harness({current:old,saved:['Iris']});
  const t=h.tab('/drive/first');const bridge=h.bridge();
  t.start();await t.check();
  assert.equal(t.bg(),'#201f35');
  h.withheld=true;assert.equal(await bridge.connect(),'');assert.equal(bridge.connected(),false);
  h.withheld=false;assert.equal(await bridge.connect(),'');assert.equal(bridge.connected(),true);
  assert.equal(await bridge.connect(true),''); // Cannot bypass stored consent.
  t.location.pathname='/drive/next';t.navigate();await t.check();
  assert.equal(h.pathReads,0);assert.equal(h.tabURLReads,0);assert.equal(h.digests,0);
  await h.install();
  assert.deepEqual(h.db.current.pins,{});
  assert.equal(h.db.current.pinConsent,false);
  assert.equal((await h.edit({kind:'choose',id:'Nord',key:first})).ok,false);
  await h.edit({kind:'pin-consent',value:true});await t.check();
  assert.equal(h.pathReads,0);assert.equal(h.digests,0); // No pins yet.
  assert.equal(await bridge.connect(true),first);
  assert.equal(h.tabURLReads,1);assert.equal(h.digests,1);
  t.location.pathname='/drive/first';
  await h.edit({kind:'choose',id:'Nord',key:first});await t.check();
  assert.equal(t.bg(),setting('Nord').colors.bg);
  assert(h.pathReads>0);assert(h.digests>1);
  await h.edit({kind:'pin-consent',value:false});await t.check();
  assert.deepEqual(h.db.current.pins,{});
  assert.equal(t.bg(),'#201f35');
  const {pathReads,digests,tabURLReads}=h;
  t.location.pathname='/drive/other';t.navigate();await t.check(true);
  assert.equal(await bridge.connect(true),'');
  assert.equal(h.pathReads,pathReads);assert.equal(h.digests,digests);assert.equal(h.tabURLReads,tabURLReads);
  assert.equal(h.db.saved[0],'Iris');
});
