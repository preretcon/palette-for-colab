import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {parseHTML,read,lib,harness,setting,tick,Prefs} from './harness.mjs';
async function open(h,live=true){
  const {document,HTMLElement}=parseHTML(read('popup.html'));
  HTMLElement.prototype.scrollIntoView=()=>{};
  const ui={document,previews:[],timers:[]};
  const get=id=>document.getElementById(id);
  const all=sel=>[...document.querySelectorAll(sel)];
  const click=async sel=>all(sel)[0].onclick();
  const search=val=>{get('search').value=val;get('search').oninput();};
  const visible=()=>all('.row').filter(r=>!r.hidden);
  const toggle=async (id,v)=>{get(id).checked=v;await get(id).onchange();};
  const select=async(id,v)=>{all('#'+id+' option').find(opt=>opt.value===v).selected=true;await get(id).onchange();};
  const load=(text,name='Nord.json')=>{
    get('file').files=[{size:text.length,name,text:async()=>text}];
    return get('file').onchange();
  };
  const ctx=vm.createContext({console,document,crypto,TextEncoder,Blob,
    URL:{createObjectURL:blob=>{ui.blob=blob;return 'blob:test';},revokeObjectURL(){}},
    confirm:()=>true,navigator:{clipboard:{writeText:async text=>ui.code=text}},
    setTimeout:(fn,ms)=>ui.timers.push({fn,ms}),clearTimeout:n=>{if(n)ui.timers[n-1]=null;},
    matchMedia:()=>({matches:false,addEventListener(){}}),
    Bridge:{load:async()=>structuredClone(h.db),connect:async()=>live?Prefs.key('/drive/first'):'',
      edit:h.edit,preview:data=>ui.previews.push(data),check:async()=>['Sampled',false]}});
  await vm.runInContext(lib+'\n'+read('popup.js'),ctx);
  return Object.assign(ui,{get,all,click,search,visible,toggle,select,load});
}
test('search and favorites reuse all rows, import, reset, delete, copy and escaped titles',async()=>{
  const h=harness();let ui=await open(h,false);
  assert.equal(ui.visible().length,56);assert.equal(ui.get('state').textContent,'Off');assert(ui.get('pin').disabled);
  const before=ui.all('.row');
  let created=0;
  const make=ui.document.createElement.bind(ui.document);
  ui.document.createElement=(...args)=>{created++;return make(...args);};
  for(const s of ['N','No','Nor','Nord','Nor','No','N',''])ui.search(s);
  assert.equal(created,0);assert(ui.all('.row').every((r,i)=>r===before[i]));
  ui.search('nOrD');assert.equal(ui.visible().length,1);
  await ui.visible()[0].querySelector('.pick').onclick();
  assert.equal(h.db.current.id,'Nord');assert.equal(h.db.current.enabled,true);
  await ui.visible()[0].querySelector('.star').onclick();await ui.click('#copy');
  assert(ui.code.includes('#2e3440'));
  ui=await open(h);
  assert.equal(ui.get('name').textContent,'Nord');await ui.click('[data-filter=Saved]');
  assert.equal(ui.visible().length,1);await ui.visible()[0].querySelector('.star').onclick();
  assert.equal(ui.visible().length,0);await ui.click('[data-filter=Light]');
  assert(!ui.visible().some(b=>b.querySelector('.pick').textContent==='Nord'));
  await ui.load('broken');assert.match(ui.get('notice').textContent,/not valid JSON/);
  const theme=JSON.stringify({rules:[],colors:{'editor.background':'#322','editor.foreground':'fff'}});
  await ui.load(theme);
  assert.equal(ui.get('name').textContent,'Nord (2)');assert.equal(h.db.imports.length,1);
  assert.equal(h.db.current.colors.bg,'#332222');
  await ui.toggle('enabled',false);assert.equal(h.db.current.enabled,false);
  await ui.toggle('enabled',true);assert.equal(h.db.current.colors.bg,'#332222');
  await ui.click('.remove');assert.equal(h.db.imports.length,0);assert.equal(h.db.current.enabled,false);
  await ui.load(theme,'<img src=x>.json');
  assert.equal(ui.get('name').textContent,'<img src=x>');assert.equal(ui.get('name').childElementCount,0);
});
test('editor preferences, pin, Studio color edits, export/import, editing and duplication',async()=>{
  const h=harness({current:setting('Iris')});const ui=await open(h);
  await ui.toggle('pin',true);
  await ui.click('[data-page=editor]');
  await ui.select('font','Consolas');await ui.select('intensity','vivid');await ui.select('spacing','compact');
  await ui.select('profile','classic');await ui.select('dark','Nord');await ui.toggle('auto',true);
  for(const [k,v] of Object.entries({font:'Consolas',intensity:'vivid',spacing:'compact',profile:'classic',dark:'Nord',auto:true}))assert.equal(h.db.current[k],v,k);
  await ui.click('[data-page=studio]');assert.equal(ui.all('#colors .color').length,8);
  const hex=ui.all('[aria-label="Canvas hex"]')[0];hex.value='#212337';hex.oninput();
  ui.get('title').value='Notebook custom';ui.get('title').oninput();
  await ui.click('#export');const file=await ui.blob.text();assert.equal(JSON.parse(file).colors['editor.background'],'#212337');
  await ui.click('#save');assert.equal(h.db.imports[0].name,'Notebook custom');
  assert.equal(h.db.current.pins[await Prefs.key('/drive/first')],h.db.imports[0].id);
  assert.equal(h.db.current.id,'Iris');
  await ui.click('[data-page=studio]');ui.get('title').value='Changed';await ui.click('#save');
  assert.equal(h.db.imports.length,1);assert.equal(h.db.imports[0].name,'Changed');
  await ui.click('[data-page=studio]');await ui.click('#duplicate');assert.equal(h.db.imports.length,2);
  await ui.load(file,'Roundtrip.json');assert.deepEqual(h.db.imports[2].colors,h.db.imports[0].colors);
  await ui.toggle('pin',false);assert.equal(ui.get('name').textContent,'Parchment');
  await ui.click('[data-page=editor]');await ui.click('#defaults');
  assert.equal(h.db.current.intensity,'balanced');assert.equal(h.db.current.font,'');
});
test('preview is opt-in and transient, fast choices persist in order and failed edits restore state',async()=>{
  const h=harness({current:setting('Iris')});const ui=await open(h);
  const pick=name=>ui.all('.pick').find(x=>x.textContent===name);
  pick('Nord').onmouseenter();assert.equal(ui.timers.length,0);
  await ui.toggle('live',true);pick('Nord').onmouseenter();ui.timers.at(-1).fn();
  assert.equal(ui.previews.at(-1).colors.bg,'#2e3440');assert.equal(h.db.current.id,'Iris');
  pick('Nord').onmouseleave();assert.equal(ui.previews.at(-1),null);
  let release;h.hold=new Promise(r=>release=r);
  const edits=['Nord','Parchment'].map(id=>pick(id).onclick());
  assert.equal(ui.get('name').textContent,'Parchment');await tick();release();await Promise.all(edits);
  assert.equal(h.db.current.id,'Parchment');
  h.rejectWrite=true;await pick('Iris').onclick();
  assert.equal(ui.get('name').textContent,'Parchment');assert.match(ui.get('notice').textContent,/unavailable/);
});
