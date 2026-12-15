'use strict';
// Each document gets one gated USER stylesheet. All theme changes update
// locally validated CSS variables. The same template serves open shadow roots.
function styleValues(value,nativeDark,look={}) {
  const p=Palette.normalize(value);
  const {code,selected}=Palette.appearance(p,look.intensity);
  const shade=t=>Palette.mix(p.bg,p.fg,t);
  const rgb=color=>color.slice(1).match(/../g).map(c=>parseInt(c,16)).join(', ');
  const map={...p,scheme:Palette.isDark(p)?'dark':'light',panel:shade(.055),border:shade(.22),
    active:shade(.12),high:shade(.085),soft:shade(.16),bold:shade(.38),disabled:shade(.55),
    muted:shade(.85),track:shade(.15),stripe:shade(.045),outBorder:shade(.25),selected,
    rgbFn:rgb(p.fn),rgbFg:rgb(p.fg),rgbBorder:rgb(shade(.22))};
  const prefs=Prefs.clean(look);
  map.font=prefs.font ? '"'+prefs.font+'", monospace' : 'monospace';
  map.space=prefs.spacing==='compact'?'3px':'16px';
  const classic=prefs.profile==='classic';
  const roles=nativeDark
    ? {string:[5], number:[6,7,27,28], comment:[8,19], keyword:[9,10,18,20,21],
       fn:[15,17,26,32], type:[16,24,31], param:[4]}
    : {string:[21,26], number:[11,12], comment:[8], keyword:[6,18,19],
       fn:[15], type:[13,14], param:[16]};
  if(classic && nativeDark){roles.fn=[14,17,26,32];roles.comment=[8,15];roles.keyword.push(19);}
  for(let i=1;i<=32;i++)map['token'+i]=p.fg;
  for(const [role,ids] of Object.entries(roles))for(const id of ids)map['token'+id]=code[role];
  for(const [k,v] of Object.entries(code))map['code'+k]=v;
  return map;
}
function makeRules(m,withOutput=true,shadow=false) {
  const marker=attr=>shadow?':host-context(html[data-pfc-'+attr+'])':'html[data-pfc-'+attr+']';
  const p=m, {panel,border,active,selected}=m;
  const vars = {
    '--colab-editor-background':p.bg, '--colab-diff-editor-background':p.bg,
    '--colab-surface-container-color':p.bg, '--colab-surface-container-low-color': panel,
    '--colab-surface-container-lowest-color':p.bg, '--colab-surface-container-high-color': m.high,
    '--colab-surface-container-highest-color':active,
    '--colab-primary-color':p.fn, '--colab-on-primary-color':p.bg,
    '--colab-primary-color-rgb':m.rgbFn, '--colab-primary-text-color-rgb':m.rgbFg,
    '--colab-border-color-rgb':m.rgbBorder, '--colab-soft-border-color': m.soft,
    '--colab-bold-border-color':m.bold, '--colab-focus-ring-color':p.fn,
    '--colab-primary-container-color':active, '--colab-on-primary-container-color':p.fg,
    '--colab-secondary-container-color':active, '--colab-on-secondary-container-color':p.fg,
    '--colab-success-color':p.string, '--colab-disabled-text-color':m.disabled,
    '--colab-primary-surface-color': p.bg, '--colab-primary-background-color': p.bg,
    '--colab-secondary-surface-color': panel, '--colab-highlighted-surface-color': active,
    '--colab-primary-text-color': p.fg, '--colab-secondary-text-color': m.muted,
    '--colab-tertiary-text-color': p.comment, '--colab-title-color': p.fg,
    '--colab-border-color': border, '--colab-divider-color': border,
    '--colab-icon-color': m.muted, '--colab-anchor-color': p.fn,
    '--colab-active-execution-icon-color': p.string, '--colab-callout-color': p.keyword,
    '--colab-toolbar-button-color': p.fg, '--colab-input-placeholder-color': p.comment,
    '--colab-form-field-underline-color': border, '--code-cell-background': panel,
    '--colab-code-cell-background': panel, '--colab-code-cell-background-color': panel,
    '--md-sys-color-surface': p.bg, '--md-sys-color-surface-container': panel,
    '--md-sys-color-surface-container-low': panel, '--md-sys-color-surface-container-high': active,
    '--md-sys-color-on-surface': p.fg, '--md-sys-color-on-surface-variant': m.muted,
    '--md-sys-color-outline-variant': border, '--md-sys-color-primary': p.fn,
    '--md-sys-color-on-primary': p.bg, '--vscode-editor-background': p.bg,
    '--vscode-editor-foreground': p.fg, '--vscode-editor-selectionBackground': selected
  };
  const declarations = Object.entries(vars).map(([k,v])=> k+':'+v+' !important;').join('\n');
  // The virtualized preview and Monaco swap as cells enter and leave view.
  // Both need identical token rules, including before any JS observer runs.
  const sources = ':is(.monaco-editor .view-lines,.lazy-virtualized,.lazy-editor .monaco-colorized,.lazy-editor .monaco-tokenized-source,.inputarea.code .monaco-colorized)';
  const syntax=Array.from({length:32},(_,i)=>sources+' .mtk'+(i+1)+' {color:'+m['token'+(i+1)]+' !important;}').join('\n');
  // Semantic markers win when available. They are matched by CSS with no reads of code text.
  const semantic=['keyword','string','number','comment','function','type','class','parameter'].map(role=>{
    const key=({function:'fn',class:'type',parameter:'param'})[role]||role;
    return sources+' [data-token-type="'+role+'"], .cm-editor .cm-content .tok-'+role+' {color:'+m['code'+key]+' !important;}';
  }).join('\n');
  return `
    html:root, html:root body, :host { ${declarations}
    }
    html:root, html:root body {
      color-scheme: ${m.scheme} !important;
      background-color: ${p.bg} !important; color: ${p.fg} !important;
    }
    .notebook-content-background, .notebook-content, .notebook-scrolling-horizontal-container,
    .notebook-scrolling-horizontal, .cell-contents, .cell-gutter,
    colab-notebook-toolbar, #top-toolbar, colab-left-pane, .colab-left-pane, .pane-container,
    colab-status-bar, .colab-status-bar, colab-tab-header, colab-tab-layout-container, .tab-header,
    .monaco-editor .lines-content, .monaco-editor .overflow-guard,
    .monaco-editor .overflow-guard > .monaco-scrollable-element.editor-scrollable,
    .monaco-editor .overflow-guard > div:first-child, .monaco-editor .margin-view-overlays,
    #notebook-container, #notebook-main, colab-notebook, colab-toolbar,
    .monaco-editor, .monaco-editor-background, .monaco-editor .margin,
    .cm-editor, .cm-editor .cm-gutters {
      background-color: ${p.bg} !important; color: ${p.fg} !important;
    }
    .markdown, .markdown :is(p,li,h1,h2,h3,h4,h5,h6), .text-cell-section-header,
    .monaco-editor .view-lines {color:${p.fg} !important;}
    .markdown a {color:${p.fn} !important;}
    .cell.focused .cell-mask {border-color:${p.fn} !important;}
    .cell-toolbar, colab-cell-toolbar {
      background-color: ${panel} !important; border-color: ${border} !important;
    }
    .codecell-input-output, .inputarea.code, colab-code-cell .input, .inputarea-and-title,
    .lazy-editor, .lazy-virtualized, .lazy-gutter, .lazy-editor .editor.monaco,
    .lazy-editor .monaco-colorized, .lazy-editor .monaco-tokenized-source,
    .inputarea.code .monaco-colorized, .monaco-editor, .monaco-editor-background,
    .monaco-editor .lines-content, .monaco-editor .margin, .cell-gutter {
      background-color:${p.bg} !important; color:${p.fg} !important;
      transition-property:none !important;
    }
    .codecell-input-output, .inputarea.code {border-color:${border} !important;}
    .lazy-gutter, .lazy-gutter .line-numbers {color:${p.comment} !important;}
    ${sources} :is([class^="mtk"],[class*=" mtk"]) {
      color:${p.fg} !important; transition-property:none !important;
    }
    ${syntax}
    ${semantic}
    ${marker('font')} :is(.monaco-editor .view-lines,.lazy-virtualized,.lazy-virtualized .monaco-colorized,.cm-editor .cm-content) {
      --pfc-column:1ch !important;
    }
    ${marker('font')} .monaco-editor .view-lines:is([style*="letter-spacing: 0px"],[style*="letter-spacing:0px"],[style*="letter-spacing: normal"]) :is(.view-line,.view-line span),
    ${marker('font')} .monaco-editor .view-lines:not([style*="letter-spacing"]) :is(.view-line,.view-line span),
    ${marker('font')} :is(.lazy-virtualized span,.cm-editor .cm-content .cm-line) {
      font-family:${m.font} !important;
      font-variant-ligatures:none !important;
      font-feature-settings:"liga" 0,"calt" 0 !important;
      font-kerning:none !important;
      letter-spacing:calc(var(--pfc-column) - 1ch) !important;
    }
    ${marker('font')} .monaco-editor .line-numbers {font-family:${m.font} !important;}
    ${marker('space')} :is(.notebook-cell-list,.notebook-content,#notebook-container,colab-notebook) .cell {margin-block:${m.space} !important;}

    .monaco-editor .selected-text,.cm-editor .cm-selectionBackground {
      box-shadow:inset 0 -2px 0 ${p.fn} !important;
    }
    .lazy-virtualized ::selection,.monaco-editor .view-lines ::selection,.cm-editor .cm-content ::selection {
      background-color:${p.fn} !important; color:${p.bg} !important;
    }
    .monaco-editor .line-numbers, .cm-editor .cm-lineNumbers {color:${p.comment} !important;}
    .monaco-editor .cursors-layer .cursor {background-color:${p.fn} !important; border-color:${p.fn} !important;}
    .monaco-editor .selected-text, .cm-editor .cm-selectionBackground {background-color:${selected} !important;}
    .monaco-editor .current-line {border-color:${active} !important;}
    .cm-editor .cm-content {color:${p.fg} !important; caret-color:${p.fn} !important;}
    ${withOutput?outputStyles(p,false,false,{scheme:m.scheme,track:m.track,border:m.outBorder,stripe:m.stripe,shadow}):''}
  `;
}

// Build once from the same rules used by the local fallback. Each top-level
// selector must include the switch, including the ones with :is() lists.
function documentRules() {
  const names=new Proxy({}, {get:(_,key)=>'var(--pfc-'+key+')'});
  const gate='html[data-pfc-active]';
  function scope(css,marker){
    return css.replace(/([^{}]+)\{([^{}]*)\}/g,(_,selectors,declarations)=>{
      let depth=0,part='',list=[];
      for(const ch of selectors+','){
        if(ch==='(')depth++;
        if(ch===')')depth--;
        if(ch===',' && !depth){
          const value=part.trim();
          if(value!==':host')list.push(value.startsWith('html') ? value.replace(/^html/,gate+marker) : gate+marker+' '+value);
          part='';
        }else part+=ch;
      }
      return list.join(',\n')+'{'+declarations+'}\n';
    });
  }
  return scope(makeRules(names,false),'')+scope(outputStyles(names,false,false,
    {scheme:names.scheme,track:names.track,border:names.outBorder,stripe:names.stripe}),'[data-pfc-output]');
}
function notebookStyles(value,nativeDark,look={}){
  return makeRules(styleValues(value,nativeDark,look),look.output!==false);
}
