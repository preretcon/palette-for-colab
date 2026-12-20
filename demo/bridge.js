const demoKey='a'.repeat(64), byId=id=>document.getElementById(id);
const demoSystem={matches:false,events:[],addEventListener(_,fn){this.events.push(fn);}};
let savedState=Prefs.read({current:{id:'Parchment',enabled:true}},catalog),pendingPreview;
function paintSample(){
  const look=pendingPreview?.look||savedState;
  const id=Prefs.selected(savedState,demoKey,demoSystem.matches);
  const choice=[...catalog,...savedState.imports].find(t=>t.id===id);
  const raw=pendingPreview?.colors||(savedState.enabled?choice.colors:catalog.find(t=>t.id==='GitHub').colors);
  const {code,selected}=Palette.appearance(raw,look.intensity);
  const el=byId('sample');
  for(const [k,v] of Object.entries(code))el.style.setProperty('--'+k,v);
  el.style.setProperty('--border',Palette.mix(code.bg,code.fg,.2));
  el.style.setProperty('--selected',selected);
  el.style.setProperty('--gap',({compact:3,normal:10,relaxed:16})[look.spacing]+'px');
  el.querySelector('pre').style.fontFamily=look.font?'"'+look.font+'",monospace':'';
  byId('result').classList.toggle('plain',!look.output);
  byId('activeName').textContent=pendingPreview?'Preview':savedState.enabled?choice.name:'Preview off';
}
for(const option of ['day','night'])byId(option).onclick=()=>{
  demoSystem.matches=option==='night';
  for(const x of ['day','night'])byId(x).setAttribute('aria-pressed',String(x===option));
  demoSystem.events.forEach(f=>f());paintSample();
};
const Bridge={
  connect:async allowPins=>allowPins&&savedState.pinConsent?demoKey:'',
  connected:()=>true,
  load:async()=>({current:Prefs.encode(savedState,catalog),imports:savedState.imports,saved:savedState.saved}),
  edit:async action=>{
    savedState=Prefs.reduce(savedState,action,catalog);paintSample();
    return {ok:true,state:savedState};
  },
  preview:data=>{pendingPreview=data;paintSample();},
  check:async()=>['Offline example · Settings reset on reload',false]
};
paintSample();
