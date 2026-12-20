'use strict';
// Saved preferences contain IDs. The catalog stays in the popup and worker.
// Only the active theme, OS pair and pinned themes need to reach a notebook.
const Prefs=(()=>{
  const defaults={auto:false,light:'Parchment',dark:'Iris',intensity:'balanced',font:'',spacing:'normal',
    output:true,live:false,profile:'auto'};
  const validKey=k=>typeof k==='string' && /^[a-f0-9]{64}$/.test(k);
  const fonts=['','Cascadia Code','Consolas','JetBrains Mono','Fira Code','Source Code Pro','Menlo','Courier New','DejaVu Sans Mono'];
  const options={intensity:['subtle','balanced','vivid'],spacing:['compact','normal','relaxed'],
    profile:['auto','modern','classic'],font:fonts};
  function clean(obj={}){
    const prefs={...defaults};
    for(const k of Object.keys(prefs)){
      if(options[k] ? options[k].includes(obj[k]) : typeof obj[k]===typeof prefs[k])prefs[k]=obj[k];
    }
    return prefs;
  }
  async function key(path,consent){
    if(consent!==true)return '';
    const canonical=path.replace(/^\/u\/\d+\//,'/').replace(/\/+$/,'');
    if(!/^\/(drive|github|gist|notebooks)\/.+/.test(canonical))return '';
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical));
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  }
  function selected(state,key,dark){
    return (state.pinConsent===true&&state.pins?.[key]) || (state.auto ? (dark?state.dark:state.light) : state.id);
  }
  function read(db,catalog){
    const old=db.current||{};
    const custom=[];
    for(const t of Array.isArray(db.imports)?db.imports:[]){
      try{
        if(!/^custom-[a-zA-Z0-9-]+$/.test(t.id) || typeof t.name!=='string') continue;
        custom.push({id:t.id,name:t.name.slice(0,72),custom:true,colors:Palette.normalize(t.colors)});
      }catch{ /* Ignore one invalid import without losing access to the rest. */ }
    }
    const ids=new Set([...catalog,...custom].map(t=>t.id));
    const prefs=clean(old);
    if(!ids.has(prefs.light)) prefs.light=defaults.light;
    if(!ids.has(prefs.dark)) prefs.dark=defaults.dark;
    // Older versions had no explicit consent. Discard only their notebook pins.
    const pinConsent=old.pinConsent===true;
    const pins=pinConsent?Object.fromEntries(Object.entries(old.pins||{}).filter(([k,v])=>validKey(k)&&ids.has(v))):{};
    return {...prefs,enabled:old.enabled===true,id:ids.has(old.id)?old.id:catalog[0].id,
      pinConsent,pins,imports:custom,saved:(Array.isArray(db.saved)?db.saved:[]).filter(id=>ids.has(id))};
  }
  function encode(s,catalog){
    const pinConsent=s.pinConsent===true;
    const pins=pinConsent?s.pins:{};
    const ids=new Set([s.id,s.light,s.dark,...Object.values(pins)]);
    const colors=Object.fromEntries([...catalog,...s.imports].filter(t=>ids.has(t.id)).map(t=>[t.id,t.colors]));
    return {schema:4,enabled:s.enabled,id:s.id,colors:colors[s.id],palettes:colors,pinConsent,pins,...clean(s)};
  }
  function resolve(s,key,dark){
    if (!s?.enabled) return null;
    const id=selected(s,key,dark);
    return {colors:Palette.normalize(s.palettes?.[id]||s.colors),look:clean(s)};
  }
  function reduce(state,action,catalog){
    const s={...state,pins:state.pinConsent===true?{...state.pins}:{}};
    const known=id=>catalog.some(t=>t.id===id)||s.imports.some(t=>t.id===id);
    const pick=id=>{
      if(!known(id))throw Error('Choose an available theme.');
      if(action.key){
        if(s.pinConsent!==true || !validKey(action.key))throw Error('Allow notebook pins before saving a notebook theme.');
        s.pins[action.key]=id;
      }
      else {s.id=id;s.auto=false;}
      s.enabled=true;
    };
    switch(action.kind){
      case 'choose':pick(action.id);break;
      case 'power':s.enabled=!!action.value;break;
      case 'unpin':delete s.pins[action.key];break;
      case 'pin-consent':
        if(typeof action.value!=='boolean')throw Error('Choose whether to allow notebook pins.');
        s.pinConsent=action.value;
        if(!s.pinConsent)s.pins={};
        break;
      case 'favorite':
        if(known(action.id))s.saved=action.value?[...new Set([...s.saved,action.id])]:s.saved.filter(x=>x!==action.id);
        break;
      case 'prefs':{
        const patch=clean({...s,...action.patch});
        if(!known(patch.light)||!known(patch.dark))throw Error('Select your light and dark themes again.');
        Object.assign(s,patch);break;
      }
      case 'save':{
        if(!/^custom-[a-zA-Z0-9-]+$/.test(action.id))throw Error('Invalid theme ID.');
        const others=s.imports.filter(t=>t.id!==action.id);
        if(others.length>=100)throw Error('Remove a custom theme first. Limit 100.');
        const base=action.name.trim().slice(0,55)||'My theme';
        let name=base,n=2;
        while([...catalog,...others].some(t=>t.name===name))name=base+' ('+(n++)+')';
        s.imports=[...others,{id:action.id,custom:true,name,colors:Palette.normalize(action.colors)}];
        pick(action.id);break;
      }
      case 'delete':{
        if(!s.imports.some(t=>t.id===action.id))break;
        s.imports=s.imports.filter(t=>t.id!==action.id);
        s.saved=s.saved.filter(id=>id!==action.id);
        if(s.id===action.id){s.id='Iris';if(!s.auto)s.enabled=false;}
        for(const k of ['light','dark'])if(s[k]===action.id)s[k]=defaults[k];
        for(const [k,id] of Object.entries(s.pins))if(id===action.id)delete s.pins[k];
        break;
      }
      default:throw Error('Unknown preference.');
    }
    return s;
  }
  return {defaults,clean,read,encode,resolve,reduce,selected,key,validKey,fonts};
})();
