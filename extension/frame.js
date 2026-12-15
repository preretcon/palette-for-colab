'use strict';
(()=>{
  const a=location.ancestorOrigins;
  if(!a?.length||a[a.length-1]!=='https://colab.research.google.com'||
     location.protocol!=='https:'||location.pathname!=='/outputframe.html'||
     !/^(?:[a-z0-9-]+-)?colab\.googleusercontent\.com$/.test(location.hostname))return;
  let sheet,last='',bg=null,changed=false;
  function apply(colors){
    let css='';
    bg=null;
    if(colors){
      const p=Palette.normalize(colors);
      bg=p.bg;
      css=outputStyles(p,true,Palette.isDark(p));
    }
    if(!css&&!sheet)return;
    sheet??=new CSSStyleSheet();
    if(!document.adoptedStyleSheets.includes(sheet))document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
    if(css!==last){sheet.replaceSync(css);last=css;}
  }
  chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
    if(sender.id!==chrome.runtime.id)return;
    if(msg?.kind==='pfc-output'){
      changed=true;
      try{apply(msg.colors);reply({ok:true});}catch{reply({ok:false});}
    }else if(msg?.kind==='pfc-sample-output'){
      if(!bg || !document.body){reply({output:null});return;}
      const rgb='rgb('+bg.slice(1).match(/../g).map(c=>parseInt(c,16)).join(', ')+')';
      reply({output:bg===msg.bg && getComputedStyle(document.body).backgroundColor===rgb});
    }
  });
  // The top document owns the per-notebook override. No path, cell contents
  // or output data are shared with the output renderer.
  chrome.runtime.sendMessage({kind:'pfc-frame-ready'}).then(data=>{
    if(!changed&&data?.ok)apply(data.colors);
  }).catch(()=>{});
})();
