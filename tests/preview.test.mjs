import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const {parseHTML} = await import(process.env.LINKEDOM || 'linkedom');
test('offline sample follows all theme picks and simulated device changes',async()=>{
  const {document,HTMLElement}=parseHTML(readFileSync(new URL('../dist/Palette-Preview.html',import.meta.url),'utf8'));
  HTMLElement.prototype.scrollIntoView=()=>{};
  await vm.runInNewContext(document.querySelector('script').textContent,{document,crypto,console,setTimeout:()=>0,clearTimeout(){}});
  const el=id=>document.getElementById(id);
  const color=role=>el('sample').style.getPropertyValue('--'+role);
  assert.equal(el('activeName').textContent,'Parchment');
  assert.equal(document.querySelectorAll('.pick').length,56);
  for(const entry of document.querySelectorAll('.pick')){
    await entry.onclick();
    const bg=color('bg');
    const type=color('type');
    assert.notEqual(type,color('fn'));
    assert.equal(type,el('preview').style.getPropertyValue('--type'));
    assert.equal(bg,el('preview').style.getPropertyValue('--bg'));
  }
  document.querySelector('[data-page="editor"]').onclick();
  el('auto').checked=true;await el('auto').onchange();
  el('night').onclick();assert.equal(el('activeName').textContent,'Iris');
  el('day').onclick();assert.equal(el('activeName').textContent,'Parchment');
  el('output').checked=false;await el('output').onchange();
  assert(el('result').classList.contains('plain'));
});
