// Optional browser regression test. The browser only sees synthetic code and local assets.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const ext=path.resolve(process.argv[2]||'extension');
const read=f=>fs.readFileSync(path.join(ext,f),'utf8');
const version=JSON.parse(read('manifest.json')).version;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,channel:process.env.CHROMIUM_PATH?undefined:'msedge',headless:true});
try{
  const page=await browser.newPage({deviceScaleFactor:Number(process.env.DPR||1),viewport:{width:3400,height:500}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const assets=path.resolve('node_modules/monaco-editor/min');
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url());
    if(url.origin!=='https://palette.test')return r.abort();
    if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:`<!doctype html>
      <style>body{margin:0} @font-face{
        font-family:NativeFixture;src:local("DejaVu Sans Mono"),local("Consolas"),local("Menlo");size-adjust:86%;
      }</style>
      <div id="editor" style="width:3300px;height:370px"></div><script src="/vs/loader.js"></script>`});
    const file=path.join(assets,url.pathname);
    if(!file.startsWith(assets+path.sep)||!fs.existsSync(file))return r.abort();
    await r.fulfill({path:file});
  });
  await page.goto('https://palette.test/');
  // Simulate the extension message transport. Use the actual compiled script and stylesheet.
  await page.evaluate(css=>{
    const style=document.createElement('style');style.textContent=css;
    const colors={bg:'#201f35',fg:'#eceaf8',keyword:'#c3a2ff',string:'#a1e5c4',number:'#ffb694',fn:'#8ad7ff',comment:'#9d9ab9'};
    const current={enabled:true,colors,font:'DejaVu Sans Mono'};
    const listener={addListener(){}};
    window.chrome=window.chrome||{};
    chrome.storage={local:{get:async()=>({current})},onChanged:{addListener:fn=>{
      window.pick=(font,enabled=true)=>fn({current:{newValue:{...current,font,enabled}}},'local');
    }}};
    chrome.runtime={id:'demo',onConnect:listener,onMessage:listener,sendMessage:async msg=>{
      if(msg.kind==='pfc-sheet'){
        if(msg.enabled)document.head.append(style);else style.remove();
      }
      return {ok:true};
    }};
  },read('notebook.css'));
  await page.addScriptTag({content:read('notebook.js')});
  await page.waitForSelector('html[data-pfc-active]');
  await page.evaluate(async()=>{
    await document.fonts.load('18px NativeFixture');
    await new Promise(resolve=>window.require(['vs/editor/editor.main'],resolve));
    const value='def forward(self, input_ids, attention_mask):\n'+'iW0_.x, '.repeat(24);
    const editor=window.editor=monaco.editor.create(document.querySelector('#editor'),{
      value,language:'python',fontFamily:'NativeFixture',fontSize:18,letterSpacing:0,minimap:{enabled:false},
      cursorBlinking:'solid',scrollBeyondLastColumn:0
    });
    editor.focus();
    window.sample=(lineNumber,col)=>{
      editor.setPosition({lineNumber,column:col});editor.render(true);
      const line=document.querySelectorAll('.view-line')[lineNumber-1];
      const it=document.createTreeWalker(line,NodeFilter.SHOW_TEXT);
      let offset=col-1,node=it.nextNode();
      while(offset>node.length){offset-=node.length;node=it.nextNode();}
      const range=document.createRange();range.setStart(node,offset);range.collapse(true);
      const glyph=range.getBoundingClientRect().left;
      const cursor=document.querySelector('.monaco-editor .cursor').getBoundingClientRect().left;
      const rect=line.getBoundingClientRect();
      return {delta:glyph-cursor,x:glyph,y:rect.y+rect.height/2,family:getComputedStyle(line).fontFamily};
    };
  });
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  await settle();
  const results=[];
  // The controller can start before a notebook mounts its first editor.
  for(const col of [40,129,193]){
    const pos=await page.evaluate(col=>window.sample(2,col),col);
    await page.mouse.click(pos.x,pos.y);
    const actual=await page.evaluate(()=>editor.getPosition().column);
    results.push({size:18,font:'DejaVu Sans Mono',spacing:0,point:[2,col],x:pos.x,click:actual-col,family:pos.family});
  }
  await page.evaluate(()=>pick('',false));await settle();
  for(const r of results){
    const baseline=await page.evaluate(col=>window.sample(2,col),r.point[1]);
    r.shift=Math.abs(r.x-baseline.x);
  }
  for(const [size,font,spacing] of [[18,'DejaVu Sans Mono',0],[13,'Courier New',0],[16,'DejaVu Sans Mono',0],
    [20,'Courier New',0],[24,'DejaVu Sans Mono',0],[16,'DejaVu Sans Mono',1],[18,'',0]]){
    await page.evaluate(([size,spacing])=>{
      pick('',false);editor.updateOptions({fontSize:size,letterSpacing:spacing});
    },[size,spacing]);
    await settle();
    const points=[[1,40],[2,9],[2,49],[2,129],[2,193]];
    const sample=at=>page.evaluate(([n,col])=>window.sample(n,col),at);
    const baseline=[];
    for(const pt of points)baseline.push(await sample(pt));
    await page.evaluate(font=>pick(font),font);
    await settle();
    for(const [i,pt] of points.entries()){
      const test=await sample(pt);
      await page.mouse.click(test.x,test.y);
      const actual=await page.evaluate(()=>editor.getPosition().column);
      results.push({size,font,spacing,point:pt,shift:Math.abs(test.delta-baseline[i].delta),
        click:actual-pt[1],family:test.family});
    }
  }
  // Switch directly between existing font choices without disabling Palette.
  // This catches regressions where the first chosen font leaves a stale width.
  const directPoints=[[1,40],[2,9],[2,129],[2,193]];
  const directSample=at=>page.evaluate(([n,col])=>window.sample(n,col),at);
  const directBaseline=[];
  for(const pt of directPoints)directBaseline.push(await directSample(pt));
  for(const font of ['DejaVu Sans Mono','Courier New','DejaVu Sans Mono','','Courier New','']){
    await page.evaluate(font=>pick(font),font);
    await settle();
    assert(await page.locator('html[data-pfc-active]').count());
    for(const [i,pt] of directPoints.entries()){
      const test=await directSample(pt);
      await page.mouse.click(test.x,test.y);
      const actual=await page.evaluate(()=>editor.getPosition().column);
      results.push({size:18,font,spacing:0,point:pt,shift:Math.abs(test.delta-directBaseline[i].delta),
        click:actual-pt[1],family:test.family});
    }
  }
  const worst=Math.max(...results.map(r=>r.shift)),miss=results.filter(r=>r.click!==0);
  console.log({version,scale:await page.evaluate(()=>devicePixelRatio),positions:results.length,maxExtraDriftPx:worst,wrongClicks:miss.length});
  if(miss.length)console.log(miss[0]);
  assert.deepEqual(errors,[]);
  assert(results.every(r=>(!r.font||r.spacing)?r.family.includes('NativeFixture'):r.family.includes(r.font)));
  assert(worst<0.5,'Customized text drifted by at least half a pixel relative to the native caret');
  assert.equal(miss.length,0);
}finally{await browser.close();}
