const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = f => fs.readFileSync(__dirname+'/../extension/'+f,'utf8');
const lib = ['palette.js','preferences.js','outputs.js','../source/themes.js','../source/styles.js'].map(read).join('\n');
const {Palette,builtins,notebookStyles} = vm.runInNewContext(lib+'\n;({Palette,builtins,notebookStyles})');
test('Colab-only worker and a constrained output frame script',()=>{
  const m=JSON.parse(read('manifest.json'));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions,['storage','scripting']);
  assert.deepEqual(m.host_permissions,m.content_scripts[0].matches);
  assert.equal(m.content_scripts.length,2);
  const frame=m.content_scripts[1];
  assert.deepEqual(frame.matches,['https://*.googleusercontent.com/outputframe.html*']);
  assert.deepEqual(frame.include_globs,['https://*-colab.googleusercontent.com/outputframe.html*','https://colab.googleusercontent.com/outputframe.html*']);
  assert.equal(frame.all_frames,true);
  for(const file of frame.js) assert(read(file).length);
  assert.deepEqual(m.content_scripts[0].matches,['https://colab.research.google.com/*']);
  assert(!m.content_scripts[0].all_frames);
  for(const file of [...m.content_scripts[0].js,m.background.service_worker,m.action.default_popup,...Object.values(m.icons)]) assert(read(file).length);
});
test('all palettes give readable colors, CSS and Python',()=>{
  assert.equal(Object.keys(builtins).length,56);
  for(const item of Object.values(builtins)){
    const p=Palette.parse(item);
    assert.deepEqual(Palette.normalize(p),p);
    for(const [k,v] of Object.entries(p)) {
      assert.match(v,/^#[a-f0-9]{6}$/);
      if(k!=='bg') assert(Palette.contrast(p.bg,v)>=4.5);
    }
    for(const mode of [true,false]){
      const css=notebookStyles(p,mode);
      assert(!/undefined|NaN|url\(/.test(css));
      assert(css.includes(mode?'.mtk19 ':'.mtk26 '));
      assert(css.includes('--colab-primary-surface-color:'+p.bg));
      assert(css.includes('--colab-editor-background:'+p.bg));
      assert(css.includes('.notebook-content-background'));
    }
    assert(Palette.python(p).includes(p.bg));
  }
});
test('normalize Monaco imports, ignore arbitrary fields and reject invalid data',()=>{
  const theme = {colors:{'editor.background':'#fff','editor.foreground':'010101aa'},rules:[]};
  const p = Palette.parse(theme);
  assert.equal(p.bg,'#ffffff');
  assert.equal(p.fg,'#010101');
  assert.throws(()=>Palette.parse({}));
  assert.throws(()=>Palette.parse({...theme,rules:[null]}));
  assert.throws(()=>Palette.parse({...theme,rules:[{token:'number',foreground:'red;display:none'}]}));
  assert.throws(()=>Palette.python({...p,fn:'";print(1)'}));
  assert.throws(()=>notebookStyles({...p,fg:'url(bad)'},true));
  assert(!Palette.python({...p,other:'print(1)'}).includes('print(1)'));
});
test('syntax uses five distinct accents and keeps the original UI and plot palette',()=>{
  for (const t of Object.values(builtins)) {
    const p = Palette.parse(t);
    const before = JSON.stringify(p);
    const snippet = Palette.python(p);
    const c = Palette.syntax(p);
    assert.equal(JSON.stringify(p),before);
    assert.equal(Palette.python(p),snippet);
    assert.equal(c.fg,p.fg);
    assert.equal(c.bg,p.bg);
    assert.equal(new Set([c.fg,c.type,c.keyword,c.fn,c.string,c.number]).size,6);
    for(const [role,color] of Object.entries(c)) {
      if(role!=='bg') assert(Palette.contrast(c.bg,color)>=4.5,role+' '+color+' '+c.bg);
    }
    assert.deepEqual(Palette.syntax(p),c);
  }
});
test('a saved theme with identical source accents is differentiated without a storage migration',()=>{
  const old = {bg:'#161616',fg:'#ebebeb',comment:'#888888',keyword:'#efefef',
    string:'#efefef',fn:'#efefef',number:'#efefef'};
  const c=Palette.syntax(old);
  assert.equal(new Set([c.keyword,c.type,c.fn,c.string,c.number]).size,5);
  assert(!('type' in old));
});
const {catalog,Prefs,styleValues,documentRules}=vm.runInNewContext(lib+'\n'+read('catalog.js')+'\n;({catalog,Prefs,styleValues,documentRules})',{crypto,TextEncoder});
test('catalog reproduces source colors, all 1,344 selected and unselected pairs reach 4.5:1',()=>{
  let count=0;
  for(const t of catalog){
    assert.equal(JSON.stringify(t.colors),JSON.stringify(Palette.parse(builtins[t.id])));
    assert.equal(JSON.stringify(t.syntax),JSON.stringify(Palette.syntax(t.colors)));
    for(const level of ['subtle','balanced','vivid']){
      const {code,selected}=Palette.appearance(t.colors,level,t.syntax);
      for(const [role,color] of Object.entries(code))if(role!=='bg'){
        for(const target of [code.bg,selected])assert(Palette.contrast(target,color)>=4.5,t.name+' '+level+' '+role);
        count++;
      }
    }
  }
  assert.equal(count,1344);
});
test('packaged document CSS is gated, current and uses populated properties',()=>{
  const css=read('notebook.css');
  assert.equal(css,documentRules());
  const m=styleValues(catalog[0].colors,true,{spacing:'compact',font:'Consolas'});
  for(const [,name] of css.matchAll(/var\(--pfc-([a-z0-9]+)/ig))assert(name in m||name==='column',name);
  assert(!css.includes('undefined'));
  assert.equal(m.space,'3px');assert.match(m.font,/Consolas/);
  for(const [,selectors] of css.matchAll(/([^{}]+)\{[^{}]*\}/g)){
    for(const sel of selectors.replace(/:[a-z-]+\([^()]*\)/gi,'').split(','))assert(sel.trim().startsWith('html[data-pfc-active]'),sel);
  }
  assert.match(css,/html\[data-pfc-active\]\[data-pfc-output\] .outputview/);
  assert(!notebookStyles(catalog[0].colors,false,{output:false}).includes('dataframe'));
});
test('v2 migration preserves imports, favorites and power, refreshes built-in colors, and deletes references safely',async()=>{
  const old={current:{id:'Iris',enabled:true,colors:catalog[1].colors},saved:['Iris','custom-abc'],
    imports:[{id:'custom-abc',name:'Lab',colors:catalog[1].colors}]};
  let s=Prefs.read(old,catalog);
  assert.equal(Prefs.encode(s,catalog).colors.bg,catalog[0].colors.bg);
  assert.equal(s.saved.length,2);
  assert.equal(s.imports.length,1);
  const a=await Prefs.key('/drive/abc',true);
  assert.equal(a,await Prefs.key('/u/2/drive/abc/',true));
  assert.notEqual(a,await Prefs.key('/drive/xyz',true));
  assert.equal(await Prefs.key('/',true),'');
  assert.equal(a.length,64);
  s=Prefs.reduce(s,{kind:'pin-consent',value:true},catalog);
  s=Prefs.reduce(s,{kind:'choose',key:a,id:'custom-abc'},catalog);
  s=Prefs.reduce(s,{kind:'prefs',patch:{dark:'custom-abc',auto:true}},catalog);
  const db=Prefs.encode(s,catalog);
  assert.equal(db.schema,4);assert(!JSON.stringify(db).includes('/drive/'));
  assert.equal(Prefs.selected(s,a,false),'custom-abc');
  assert.equal(Prefs.selected(s,'',false),'Parchment');
  s=Prefs.reduce(s,{kind:'delete',id:'custom-abc'},catalog);
  assert.equal(s.dark,'Iris');assert.equal(s.saved.length,1);assert(!s.pins[a]);
  assert.equal(Prefs.resolve({...db,enabled:false},a,true),null);
});
test('open shadow roots get explicit widget and typography hooks, disabled output omits the widget hooks',()=>{
  const {makeRules}=vm.runInNewContext(lib+'\n;({makeRules})');
  const values=styleValues(catalog[0].colors,false,{font:'Consolas'});
  const css=makeRules(values,true,true);
  assert(css.includes(':host-context(html[data-pfc-font])'));
  assert(css.includes(':host(colab-static-output-renderer)'));
  assert(!makeRules(values,false,true).includes('dataframe'));
  assert(!documentRules().includes(':host'));
});
test('font switching derives each column from its native layer without a guessed width',()=>{
  const css=documentRules();
  assert.match(css,/--pfc-column:1ch !important/);
  assert.match(css,/letter-spacing:calc\(var\(--pfc-column\) - 1ch\)/);
  assert.doesNotMatch(css,/font-size-adjust|pfc-advance/);
  assert.doesNotMatch(read('notebook.js'),/getAdvance\(|measureText\(/);
});

test('the generated notebook wrapper explicitly enables strict mode', () => {
  const bundle = read('notebook.js');
  const header = "// Generated by build.py\n(() => {\n  'use strict';";
  assert(bundle.startsWith(header + '\n'));
  assert.equal((bundle.match(/^\s*['"]use strict['"];\s*$/gm) || []).length, 1);

  // Execute the actual wrapper prologue with a strict-mode probe in isolation.
  const context = {};
  const probe = bundle.replace(
    header,
    header + '\nglobalThis.strict = (function () { return this === undefined; })();\nreturn;'
  );
  vm.runInNewContext(probe, context);
  assert.equal(context.strict, true);
});


test('notebook identifiers, migration and storage are gated by explicit consent', async()=>{
  const id=await Prefs.key('/drive/abc',true);
  assert.equal(await Prefs.key('/drive/abc'),'');
  assert.equal(await Prefs.key('/drive/abc',false),'');
  // No path processing or cryptography is possible when consent is absent.
  assert.equal(await Prefs.key({replace(){throw Error('URL accessed without consent');}},false),'');
  const old={current:{schema:3,id:'Iris',enabled:true,pins:{[id]:'Nord'}},saved:['Nord']};
  let s=Prefs.read(old,catalog);
  assert.equal(s.pinConsent,false);
  assert.equal(Object.keys(s.pins).length,0);
  assert.equal(Prefs.selected({...s,pins:old.current.pins},id,false),'Iris');
  assert.throws(()=>Prefs.reduce(s,{kind:'choose',id:'Nord',key:id},catalog),/Allow notebook pins/);
  assert.equal(Prefs.reduce(s,{kind:'prefs',patch:{pinConsent:true}},catalog).pinConsent,false);
  assert.equal(Prefs.encode({...s,pins:old.current.pins},catalog).pinConsent,false);
  assert.equal(Object.keys(Prefs.encode({...s,pins:old.current.pins},catalog).pins).length,0);
  s=Prefs.reduce(s,{kind:'pin-consent',value:true},catalog);
  s=Prefs.reduce(s,{kind:'choose',id:'Nord',key:id},catalog);
  assert.equal(Prefs.selected(s,id,false),'Nord');
  s=Prefs.reduce(s,{kind:'pin-consent',value:false},catalog);
  assert.equal(s.pinConsent,false);
  assert.equal(Object.keys(s.pins).length,0);
  assert.equal(s.id,'Iris');
  assert.equal(s.saved[0],'Nord');
  assert.equal(Prefs.selected(s,id,false),'Iris');
});
