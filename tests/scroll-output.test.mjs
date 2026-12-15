import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const {parseHTML} = await import(process.env.LINKEDOM || 'linkedom');
const read = f=>readFileSync(new URL('../extension/'+f,import.meta.url),'utf8');
const lib=['palette.js','preferences.js','outputs.js','../source/themes.js','../source/styles.js'].map(read).join('\n');
const {Palette,builtins,notebookStyles} = vm.runInNewContext(lib+'\n;({Palette,builtins,notebookStyles})');
const p=Palette.parse(builtins.Parchment);
function rulesFor(document,css){
  const style=document.createElement('style'); style.textContent=css;
  return style.sheet.cssRules;
}
// Match the generated rules on both DOM forms without relying on inline styles.
function match(rules,el,property){
  assert(el);
  let result;
  for(const r of rules){
    const value=r.style.getPropertyValue(property);
    if(value && !r.selectorText.includes('::') && !r.selectorText.includes(':host') && el.matches(r.selectorText)) {
      result=value;
      assert.equal(r.style.getPropertyPriority(property),'important');
    }
  }
  return result;
}
test('56 palettes × 2 native modes give the same background, gutter and token colors before and after recycling',()=>{
  const {document}=parseHTML('<html><body><div class="codecell-input-output"><div class="inputarea code"><div class="editor flex lazy-editor"></div></div></div></body></html>');
  const wrap=document.querySelector('.lazy-editor');
  for(const dark of [true,false]){
    const mapping=dark?{1:'fg',4:'param',31:'type',14:'fg',5:'string',6:'number',8:'comment',17:'fn',20:'keyword'}:
      {1:'fg',16:'param',14:'type',26:'string',12:'number',8:'comment',15:'fn',19:'keyword'};
    const spans=Object.keys(mapping).map(i=>'<span class="mtk'+i+'">x</span>').join('');
    for(const theme of Object.values(builtins)){
      const colors=Palette.parse(theme);
      const rules=rulesFor(document,notebookStyles(colors,dark));
      const code=Palette.appearance(colors).code;
      for(const live of [false,true]){
        wrap.innerHTML=live?
          '<div class="editor flex monaco"><div class="monaco-editor"><div class="margin"><span class="line-numbers">1</span></div><div class="lines-content monaco-editor-background"><div class="view-lines"><div class="view-line">'+spans+'</div></div></div></div></div>':
          '<pre class="lazy-virtualized"><pre class="lazy-gutter">1</pre><pre class="monaco-colorized colab"><span>'+spans+'</span></pre></pre>';
        for(const node of [wrap,wrap.parentElement,wrap.querySelector(live?'.monaco-editor-background':'.monaco-colorized')]){
          assert.equal(match(rules,node,'background-color'),colors.bg);
          assert.equal(match(rules,node,'transition-property'),'none');
        }
        assert.equal(match(rules,wrap.querySelector(live?'.line-numbers':'.lazy-gutter'),'color'),colors.comment);
        for(const [i,key] of Object.entries(mapping)) {
          assert.equal(match(rules,wrap.querySelector('.mtk'+i),'color'),code[key]);
        }
      }
    }
  }
});
const widget='<div class="widget-hbox jupyter-widgets"><div class="widget-label">Loading weights</div><div class="widget-progress"><div class="progress"><div class="progress-bar" style="width:67%"></div></div></div><div class="widget-readout">67%</div></div><div class="stream output_text"><pre>LOAD REPORT</pre></div><img><canvas></canvas>';
function frame(overrides={}){
  const {document}=parseHTML('<html><body><div id="output-area">'+widget+'</div></body></html>');
  const location={hostname:'ab-12-0-colab.googleusercontent.com',protocol:'https:',pathname:'/outputframe.html',ancestorOrigins:['https://colab.research.google.com'],...overrides};
  document.adoptedStyleSheets=[];
  let listener,resolve,reads=0;
  const chrome={runtime:{id:'local',sendMessage:()=>{reads++;return new Promise(done=>resolve=done);},onMessage:{addListener:fn=>listener=fn}}};
  class Sheet {replaceSync(css){this.rules=rulesFor(document,css);}}
  vm.runInNewContext(['palette.js','outputs.js','frame.js'].map(read).join('\n'),{chrome,location,document,CSSStyleSheet:Sheet,getComputedStyle:()=>({backgroundColor:'rgb(251, 244, 229)'})});
  return {document,reads,resolve,set:current=>listener({kind:'pfc-output',colors:current.enabled?current.colors:null},{id:'local'},x=>assert(x.ok)),sample:fn=>listener({kind:'pfc-sample-output',bg:p.bg},{id:'local'},fn)};
}
function assertWidget(document,rules){
  const value=(sel,k)=>match(rules,document.querySelector(sel),k);
  assert.equal(value('.widget-hbox','background-color'),p.bg);
  assert.equal(value('.stream pre','background-color'),p.bg);
  assert.equal(value('.stream pre','color'),p.fg);
  assert.equal(value('.widget-label','color'),p.fg);
  assert.equal(value('.widget-readout','color'),p.fg);
  assert.equal(value('.progress-bar','background-color'),p.fn);
  assert.equal(value('.progress-bar','width'),undefined);
  assert.equal(document.querySelector('.progress-bar').style.width,'67%');
  for(const sel of ['img','canvas']) assert.equal(value(sel,'background-color'),undefined);
}
test('static Colab outputs match the notebook and preserve progress values and graphics',()=>{
  const {document}=parseHTML('<html><body><div class="output-iframe-container"><colab-static-output-renderer>'+widget+'</colab-static-output-renderer></div></body></html>');
  assertWidget(document,rulesFor(document,notebookStyles(p,false)));
});
test('embedded Colab widget and log colors follow the theme, ignore stale reads, and reset',async()=>{
  const f=frame();
  f.set({enabled:true,colors:p});
  f.resolve({ok:true,colors:null});
  f.sample(x=>assert.equal(x.output,true));
  await new Promise(setImmediate);
  const [sheet]=f.document.adoptedStyleSheets;
  assert.equal(match(sheet.rules,f.document.body,'background-color'),p.bg);
  assertWidget(f.document,sheet.rules);
  f.set({enabled:false});
  assert.equal(sheet.rules.length,0);
  f.set({enabled:true,colors:Palette.parse(builtins.Iris)});
  assert.equal(f.document.adoptedStyleSheets.length,1);
  assert.equal(match(sheet.rules,f.document.body,'background-color'),'#201f35');
});
test('ordinary googleusercontent pages and unrelated embedding sites never contact the worker',()=>{
  for(const override of [{hostname:'photos.googleusercontent.com'},{pathname:'/outputframe.html.bak'},
    {ancestorOrigins:[]},{ancestorOrigins:['https://colab.research.google.com','https://example.com']},{protocol:'http:'}]){
    const f=frame(override);
    assert.equal(f.reads,0);
    assert.equal(f.document.adoptedStyleSheets.length,0);
  }
});
test('dark def, classic fallback and semantic annotations on independent markup',()=>{
  const {document}=parseHTML('<html><body><div class="monaco-editor vs-dark"><div class="view-lines"><div class="view-line"><span class="mtk9">def</span> <span class="mtk14">encode</span>(<span class="mtk1" data-token-type="parameter">x</span>): <span class="mtk15"># example</span></div></div></div></body></html>');
  const c=Palette.appearance(p).code;
  for(const profile of ['modern','classic']){
    const rules=rulesFor(document,notebookStyles(p,true,{profile}));
    const color=q=>match(rules,document.querySelector(q),'color');
    assert.equal(color('.mtk9'),c.keyword);assert.equal(color('.mtk1'),c.param);
    assert.equal(color('.mtk14'),profile==='classic'?c.fn:c.fg);
    assert.equal(color('.mtk15'),profile==='classic'?c.comment:c.fn);
  }
});
test('dataframe contrast rules leave custom graphics, ANSI spans and progress values alone',()=>{
  const {document}=parseHTML('<html><body><div class="output-content"><table class="dataframe"><thead><tr><th>score</th></tr></thead><tbody><tr><td>12</td></tr></tbody></table><pre><span class="ansi-red-fg">error</span></pre><progress max="100" value="55"></progress><svg></svg></div></body></html>');
  const rules=rulesFor(document,notebookStyles(p,true));
  assert.equal(match(rules,document.querySelector('th'),'color'),p.fn);
  assert.equal(match(rules,document.querySelector('td'),'color'),p.fg);
  for(const q of ['svg','.ansi-red-fg'])assert.equal(match(rules,document.querySelector(q),'color'),undefined);
  assert.equal(document.querySelector('progress').getAttribute('value'),'55');
});
