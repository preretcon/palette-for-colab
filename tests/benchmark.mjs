// Alternate the previous and current popups with simulated storage and no tab.
// Pass the 2.3 extension folder as argv[2]. This is not a browser paint test.
import vm from 'node:vm';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
const {parseHTML}=await import(process.env.LINKEDOM || 'linkedom');
const chrome={storage:{local:{get:async()=>({})}},tabs:{query:async()=>[]}};
const window={addEventListener(){}},matchMedia=()=>({matches:false,addEventListener(){}});
function variant(root){
  const read=file=>fs.readFileSync(resolve(root,file),'utf8');
  const html=read('popup.html');
  const scripts=Array.from(html.matchAll(/<script[^>]+src="([^"]+)"/g),m=>m[1]);
  const source=scripts.map(read).join('\n').replace(/\(async\s*\(\)\s*=>\s*\{/,'return (async()=>{');
  const run=vm.runInThisContext('(function(document,chrome,window,matchMedia){\n'+source+'\n})');
  return async()=>{
    const {document,HTMLElement}=parseHTML(html);
    HTMLElement.prototype.scrollIntoView=()=>{};
    const start=performance.now();
    await run(document,chrome,window,matchMedia);
    const ms=performance.now()-start;
    assert.equal(document.querySelectorAll('.pick').length,56);
    return ms;
  };
}
const v=[variant(resolve(process.argv[2]||'../Palette-2.3/extension')),variant(fileURLToPath(new URL('../extension/',import.meta.url)))];
let times=[[],[]];
for(let r=-10;r<60;r++){
  for(const i of r%2?[1,0]:[0,1]){
    const ms=await v[i]();
    if(r>=0)times[i].push(ms);
  }
}
function summary(xs){const s=xs.slice().sort((x,y)=>x-y);return {medianMs:(s[29]+s[30])/2,p95Ms:s[56]};}
console.log(JSON.stringify({version:process.version,measuredPairs:60,warmupPairs:10,
  original:summary(times[0]),candidate:summary(times[1]),samplesMs:times},null,2));
