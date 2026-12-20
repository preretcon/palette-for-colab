'use strict';
(async()=>{
  const $=id=>document.getElementById(id);
  const db=await Bridge.load();
  const system=matchMedia('(prefers-color-scheme: dark)');
  let state=Prefs.read(db,catalog),filter='All',page='themes',pending=0,revision=0;
  let key=await Bridge.connect(state.pinConsent).catch(()=>''),changingPins=false;
  let delay,noticeTimer,status=['Checking Colab…',false],draft,dirty=false,sourceId;
  const rows=new Map(),list=$('list');
  const all=()=>[...catalog,...state.imports];
  const chosen=()=>all().find(t=>t.id===Prefs.selected(state,key,system.matches))||catalog[0];
  const make=(tag,cls='',text='')=>{
    const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
  };
  function notice(text,error=false){
    clearTimeout(noticeTimer);noticeTimer=null;
    $('notice').textContent=text||status[0];
    $('notice').classList.toggle('error',text?error:status[1]);
    $('retry').hidden=!!text||!status[1];
    if(text)noticeTimer=setTimeout(()=>notice(),4200);
  }
  async function verify(retry=false){
    const id=++revision;
    status=['Checking Colab…',false];notice();
    let result;
    try{result=await Bridge.check(state.enabled,chosen().colors.bg,state.output,retry);}
    catch{result=['No connection · Check Colab site access.',true];}
    if(id!==revision)return;
    status=result;if(!noticeTimer)notice();
  }
  $('retry').onclick=()=>verify(true);
  function paint(theme,temporary=false){
    const {code}=Palette.appearance(theme.colors,state.intensity,theme.syntax);
    $('name').textContent=theme.name;
    $('scope').textContent=temporary?'PREVIEW':state.pins[key]?'PINNED':state.auto?'SYSTEM':'PYTHON';
    for(const [k,v] of Object.entries(code))$('preview').style.setProperty('--'+k,v);
    $('preview').querySelector('pre').style.fontFamily=state.font?'"'+state.font+'",monospace':'';
  }
  function hover(t){
    if(page!=='themes')return;
    paint(t,true);clearTimeout(delay);
    if(state.live&&state.enabled)delay=setTimeout(()=>Bridge.preview({colors:t.colors,look:Prefs.clean(state)}),130);
  }
  function revert(){
    clearTimeout(delay);Bridge.preview(null);paint(chosen());
  }
  function addRow(t){
    const row=make('div','row'),pick=make('button','pick'),swatch=make('span','swatch');
    const code=t.syntax||Palette.syntax(t.colors);
    swatch.style.backgroundColor=t.colors.bg;
    for(const k of ['keyword','string','number','fn']){
      const dot=make('i');dot.style.backgroundColor=code[k];swatch.append(dot);
    }
    pick.append(swatch,make('span','title',t.name));pick.title='Apply '+t.name;
    pick.onmouseenter=pick.onfocus=()=>hover(t);
    pick.onmouseleave=pick.onblur=()=>{if(page==='themes')revert();};
    pick.onclick=()=>commit({kind:'choose',id:t.id,key:state.pins[key]?key:''});
    row.append(pick);
    if(t.custom){
      const remove=make('button','remove','×');
      remove.title='Delete '+t.name;remove.setAttribute('aria-label',remove.title);
      remove.onclick=()=>{if(confirm('Delete '+t.name+' and its notebook pins?'))return commit({kind:'delete',id:t.id});};
      row.append(remove);
    }
    const star=make('button','star');
    star.onclick=()=>commit({kind:'favorite',id:t.id,value:!state.saved.includes(t.id)});
    row.append(star);list.append(row);
    rows.set(t.id,{row,t,pick,star,dark:Palette.isDark(t.colors),lower:t.name.toLowerCase()});
  }
  const empty=make('p');
  let listsReady=false;
  function rebuild(){
    for(const [id,r] of rows)if(r.t.custom){r.row.remove();rows.delete(id);}
    for(const t of all())if(!rows.has(t.id))addRow(t);
    list.append(empty);
    listsReady=false;
  }
  function fillLists(){
    if(listsReady)return;
    listsReady=true;
    for(const id of ['light','dark']){
      const sel=$(id);sel.replaceChildren();
      for(const t of all()){
        const opt=make('option','',t.name);opt.value=t.id;sel.append(opt);
      }
    }
  }
  function filterRows(reveal=false){
    const query=$('search').value.toLowerCase().trim();
    let count=0,target;
    for(const b of document.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));
    const selected=chosen().id;
    for(const [id,r] of rows){
      const saved=state.saved.includes(id);
      const show=r.lower.includes(query)&&(filter==='All'||filter==='Saved'&&saved||filter==='Custom'&&r.t.custom||
        filter==='Light'&&!r.dark||filter==='Dark'&&r.dark);
      if(r.row.hidden===!!show)r.row.hidden=!show;
      if(show){count++;if(id===selected)target=r.row;}
      if(r.saved!==saved){
        r.saved=saved;
        r.star.textContent=saved?'★':'☆';r.star.title=(saved?'Unsave ':'Save ')+r.t.name;
        r.star.setAttribute('aria-label',r.star.title);r.star.setAttribute('aria-pressed',String(saved));
      }
      if(r.selected!==(id===selected)){
        r.selected=id===selected;r.row.classList.toggle('selected',r.selected);r.pick.setAttribute('aria-pressed',String(r.selected));
      }
    }
    $('count').textContent=String(count);empty.hidden=count!==0;
    empty.textContent=query?'No matches. Try another name.':filter==='Saved'?'Use the star beside a theme to save it.':'Create a theme in Studio or import a JSON file.';
    if(reveal&&target&&page==='themes')target.scrollIntoView({block:'nearest'});
  }
  const selectValue=(sel,v)=>{
    if(sel.value===v)return;
    for(const opt of sel.options)if(opt.value===v){opt.selected=true;break;}
  };
  for(const name of Prefs.fonts){
    const opt=make('option','',name||'Colab default');opt.value=name;$('font').append(opt);
  }
  function sync(reveal=false){
    $('enabled').checked=state.enabled;
    $('state').textContent=state.enabled?'On':'Off';
    $('pin').disabled=changingPins||!Bridge.connected()||(state.pinConsent&&!key);
    $('pin').checked=state.pinConsent&&!!state.pins[key];
    $('pin').title=!state.pinConsent?'Pin a theme after reviewing local data use.':key?'Pin a theme to this notebook':'Open a recognized Colab notebook to pin a theme.';
    $('pin-controls').hidden=!state.pinConsent;
    $('revoke-pins').disabled=changingPins;
    for(const id of ['auto','output','live'])$(id).checked=state[id];
    if(page==='editor')fillLists();
    for(const id of ['font','spacing','intensity','profile','light','dark'])selectValue($(id),state[id]);
    $('tip').textContent=state.font?'Uses local fonts. Custom letter spacing keeps the native editor font.':
      state.pins[key]?'This notebook is pinned. Unpin it to follow system changes.':
      'System mode follows your device. Picking a global theme returns to manual mode.';
    filterRows(reveal);paint(chosen());
  }
  // Optimistic rendering. Every edit goes immediately to the background queue.
  // Earlier acknowledgments cannot overwrite more recent interface choices.
  async function commit(action){
    let next;
    try{next=Prefs.reduce(state,action,catalog);}catch(e){notice(e.message,true);return false;}
    const redraw=['save','delete'].includes(action.kind);
    const check=action.kind!=='favorite';
    if(check){clearTimeout(delay);revision++;}
    if(action.kind==='power'&&!action.value)Bridge.preview(null);
    state=next;pending++;
    if(redraw)rebuild();
    if(check)sync(action.kind!=='choose');else filterRows();
    let result;
    try{result=await Bridge.edit(action);}catch{}
    pending--;
    if(!pending){
      if(!result?.ok){
        const restored=await Bridge.load();
        if(!pending){state=Prefs.read(restored,catalog);rebuild();sync();}
      }else if(result.state && JSON.stringify(state)!==JSON.stringify(result.state)){
        state=result.state;rebuild();sync();
      }
      if(check||needsCheck){needsCheck=false;revert();verify();}
    }else if(check)needsCheck=true;
    if(!result?.ok){notice(result?.error||'Could not save your preference.',true);return false;}
    return true;
  }
  let needsCheck=false;
  $('enabled').onchange=()=>commit({kind:'power',value:$('enabled').checked});
  const consent=$('pin-consent');
  $('pin').onchange=()=>{
    if(changingPins)return;
    if(!state.pinConsent){
      $('pin').checked=false;
      consent.showModal();
      return;
    }
    if(!key)return;
    return commit($('pin').checked?{kind:'choose',key,id:chosen().id}:{kind:'unpin',key});
  };
  $('decline-pins').onclick=()=>consent.close();
  $('allow-pins').onclick=async()=>{
    consent.close();
    if(changingPins)return;
    changingPins=true;sync();
    try{
      // Do not request a notebook key until the background has persisted consent.
      if(await commit({kind:'pin-consent',value:true})){
        key=await Bridge.connect(true).catch(()=>'');
        if(key&&state.pinConsent)await commit({kind:'choose',key,id:chosen().id});
        else notice('Open a recognized Colab notebook to pin a theme.',true);
      }
    }finally{changingPins=false;sync();}
  };
  $('revoke-pins').onclick=async()=>{
    if(changingPins)return;
    changingPins=true;sync();
    try{
      if(await commit({kind:'pin-consent',value:false})){
        key='';
        notice('Notebook pins disabled and saved pins deleted.');
      }
    }finally{changingPins=false;sync();}
  };
  for(const id of ['live','output','auto','profile','font','spacing','intensity','light','dark']){
    $(id).onchange=()=>{
      const value=typeof state[id]==='boolean'?$(id).checked:$(id).value;
      return commit({kind:'prefs',patch:{[id]:value}});
    };
  }
  $('defaults').onclick=()=>commit({kind:'prefs',patch:Prefs.defaults});
  system.addEventListener('change',()=>{if(page!=='studio'){sync(true);verify();}});
  $('search').oninput=()=>{list.scrollTop=0;revert();filterRows();};
  for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{
    filter=b.dataset.filter;list.scrollTop=0;revert();filterRows();
  };
  function openPage(id){
    page=id;revert();
    for(const b of document.querySelectorAll('[data-page]')){
      const on=b.dataset.page===id;
      b.setAttribute('aria-pressed',String(on));$(b.dataset.page).hidden=!on;
    }
    if(id==='studio'){
      if(!dirty||sourceId!==chosen().id)resetDraft();else paintDraft();
    }else if(id==='themes')filterRows(true);
    else if(id==='editor')sync();
  }
  for(const b of document.querySelectorAll('[data-page]'))b.onclick=()=>openPage(b.dataset.page);
  const inputs={};
  for(const [k,label] of Object.entries({bg:'Canvas',fg:'Text',keyword:'Keyword',fn:'Function',type:'Type',string:'String',number:'Number',comment:'Comment'})){
    const field=make('div','color'),picker=make('input'),hex=make('input');
    picker.type='color';picker.setAttribute('aria-label',label+' color');
    hex.type='text';hex.maxLength=7;hex.pattern='#[0-9a-fA-F]{6}';hex.setAttribute('aria-label',label+' hex');
    field.append(picker,make('span','',label),hex);$('colors').append(field);
    picker.oninput=()=>{hex.value=picker.value;draft[k]=picker.value;dirty=true;paintDraft();};
    hex.oninput=()=>{
      const v=hex.value.replace(/^#/,'');
      if(/^[0-9a-f]{6}$/i.test(v)){picker.value='#'+v;draft[k]=picker.value;dirty=true;paintDraft();}
    };
    hex.onblur=()=>{hex.value=draft[k];};
    inputs[k]={picker,hex};
  }
  function paintDraft(){
    const colors=Palette.normalize(draft);
    const name=$('title').value||'My theme';
    paint({name,colors},true);
    const adjusted=Object.keys(draft).some(k=>colors[k]!==draft[k].toLowerCase());
    $('contrast').textContent='Text contrast '+Palette.contrast(colors.bg,colors.fg).toFixed(2)+':1 · '+
      (adjusted?'Low-contrast colors adjusted for readability.':'Preview includes syntax and contrast adjustments.');
    clearTimeout(delay);
    if(state.live&&state.enabled)delay=setTimeout(()=>Bridge.preview({colors,look:Prefs.clean(state)}),90);
  }
  function resetDraft(){
    const t=chosen();sourceId=t.id;dirty=false;
    draft={...t.colors,type:t.colors.type||Palette.syntax(t.colors).type};
    $('title').value=t.custom?t.name:t.name+' remix';
    for(const [k,{picker,hex}] of Object.entries(inputs))picker.value=hex.value=draft[k];
    $('duplicate').hidden=!t.custom;paintDraft();
  }
  $('title').oninput=()=>{dirty=true;paintDraft();};
  $('reset').onclick=resetDraft;
  async function saveTheme(name,colors,copy=true){
    const id=copy?'custom-'+crypto.randomUUID():sourceId;
    if(await commit({kind:'save',name,id,colors,key:state.pins[key]?key:''})){
      dirty=false;filter='Custom';$('search').value='';openPage('themes');notice('Saved and applied.');
    }
  }
  $('save').onclick=()=>saveTheme($('title').value,Palette.normalize(draft),!chosen().custom);
  $('duplicate').onclick=()=>saveTheme($('title').value,Palette.normalize(draft));
  $('export').onclick=()=>{
    const p=Palette.normalize(draft);
    const data={base:Palette.isDark(p)?'vs-dark':'vs',inherit:true,colors:{'editor.background':p.bg,'editor.foreground':p.fg},
      rules:['keyword','string','number','fn','type','comment'].map(k=>({token:k==='fn'?'function':k,foreground:p[k].slice(1)}))};
    const link=make('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    link.download=($('title').value.replace(/[^a-z0-9_-]+/gi,'-')||'Palette')+'.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  };
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];if(!file)return;
    $('file').value='';
    try{
      if(file.size>512*1024)throw Error('Choose a JSON file under 512 KB.');
      const colors=Palette.parse(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
      await saveTheme(file.name.replace(/\.json$/i,''),colors);
    }catch(e){notice(e instanceof SyntaxError?'This file is not valid JSON.':e.message,true);}
  };
  $('copy').onclick=async()=>{
    const code=Palette.python(chosen().colors);
    try{await navigator.clipboard.writeText(code);notice('Copied. Run in a cell before plotting.');}
    catch{$('code').value=code;$('manual').showModal();$('code').select();}
  };
  rebuild();sync(true);verify();
})().catch(e=>{
  console.error('Palette popup',e);
  document.getElementById('notice').textContent='Could not load preferences. Reopen the extension.';
});
