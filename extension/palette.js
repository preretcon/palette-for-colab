'use strict';
// Only a fixed set of opaque colors crosses from an import into CSS or Python.
const Palette = (() => {
  const keys = ['bg', 'fg', 'keyword', 'string', 'number', 'fn', 'comment'];
  const hex = value => {
    if (typeof value !== 'string' || !/^#?(?:[a-f\d]{3}|[a-f\d]{6}|[a-f\d]{8})$/i.test(value)) {
      throw new Error('Use hex colors such as #282a36 in the theme.');
    }
    const s = value.replace('#', '');
    return '#' + (s.length === 3 ? [...s].map(c => c+c).join('') : s.slice(0,6)).toLowerCase();
  };
  const rgb = color => [1,3,5].map(i => parseInt(color.slice(i,i+2), 16));
  function mix(a,b,t) {
    const target = rgb(b);
    return '#' + rgb(a).map((v,i) => Math.round(v*(1-t) + target[i]*t).toString(16).padStart(2,'0')).join('');
  }
  function linear(color) {
    return rgb(color).map(x => x/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
  }
  function lum(color) {
    const [r,g,b] = linear(color);
    return .2126*r + .7152*g + .0722*b;
  }
  function contrast(a,b) {
    const x = lum(a), y = lum(b);
    return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  }
  function legible(start,bg,ink) {
    let color=start;
    for (let i=1; i<=20 && contrast(bg,color)<4.5; i++) color=mix(start,ink,i/20);
    return color;
  }
  function normalize(value) {
    const p = Object.fromEntries(keys.map(k => [k, hex(value[k])]));
    const nearWhite = contrast(p.bg,'#ffffff') > contrast(p.bg,'#000000');
    const ink = nearWhite ? '#ffffff' : '#000000';
    for (const k of keys.slice(1)) p[k]=legible(p[k],p.bg,ink);
    if(value.type!=null)p.type=legible(hex(value.type),p.bg,ink);
    return p;
  }
  function parse(theme) {
    const colors = theme?.colors;
    if (!colors?.['editor.background'] || !colors['editor.foreground'] || !Array.isArray(theme.rules)) {
      throw new Error('Choose a Monaco JSON with rules, editor.background and editor.foreground.');
    }
    if (theme.rules.length > 3000) throw new Error('Choose a theme with at most 3,000 rules.');
    const bg = hex(colors['editor.background']), fg = hex(colors['editor.foreground']);
    const tokens = new Map();
    for (const rule of theme.rules) {
      if (typeof rule?.token !== 'string') throw new Error('Each Monaco rule needs a token name.');
      if (rule.foreground != null) tokens.set(rule.token.toLowerCase(), hex(rule.foreground));
    }
    function pick(fallback, ...names) {
      for (const name of names) if (tokens.has(name)) return tokens.get(name);
      for (const name of names) {
        for (const [k,v] of tokens) if (k.startsWith(name+'.')) return v;
      }
      return fallback;
    }
    const dark = lum(bg) < .18;
    return normalize({
      bg, fg, ...(tokens.has('type') ? {type:tokens.get('type')} : {}), keyword: pick(dark?'#c3a2ff':'#8a3384','keyword','keyword.control','storage','storage.type'),
      string: pick(dark?'#a1e5c4':'#18643d','string','string.quoted'),
      number: pick(dark?'#ffb694':'#ae4600','number','constant.numeric','constant.language'),
      fn: pick(dark?'#8ad7ff':'#1c5497','function','entity.name.function','support.function','type.identifier'),
      comment: pick(mix(bg,fg,.66),'comment')
    });
  }
  // Distances in OKLab help identify colors that look alike even when their
  // hex codes differ. This runs on palette changes, never on notebook text.
  function lab(color) {
    const [r,g,b] = linear(color);
    const l = Math.cbrt(.41222147*r+.53633254*g+.05144599*b);
    const m = Math.cbrt(.21190350*r+.68069955*g+.10739696*b);
    const s = Math.cbrt(.08830246*r+.28171884*g+.62997870*b);
    return [.21045426*l+.79361779*m-.00407205*s,
            1.97799850*l-2.42859221*m+.45059371*s,
            .02590404*l+.78277177*m-.80867577*s];
  }
  function distance(a,b) {
    return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  }
  // Derived colors stay separate from the stored theme, UI and plot defaults.
  function syntax(value) {
    const p = normalize(value);
    const dark = lum(p.bg)<.18;
    const ink = contrast(p.bg,'#ffffff')>contrast(p.bg,'#000000') ? '#ffffff' : '#000000';
    const readable = color => legible(color,p.bg,ink);
    const fallbacks = dark
      ? ['#cea6fa','#8cd5b3','#83c5f6','#efb278','#eea2bc','#7bd4d8','#d4ce86','#a8affa']
      : ['#93365d','#276840','#215e92','#984610','#714f92','#066969','#765a11','#4051a3'];
    const options = fallbacks.map(readable).map(hex=>({hex,lab:lab(hex)}));
    const picked = [lab(p.fg)];
    const nearest = c => Math.min(...picked.map(prev=>distance(c,prev)));
    const result = {...p};
    for (const [i,key] of ['keyword','string','fn','number','type'].entries()) {
      // Preserve an existing accent when possible. Subdue only unusually
      // intense colors and move near-duplicates toward a distinct hue.
      let color = p[key] || fallbacks[i];
      const [,a,b] = lab(color);
      if (Math.hypot(a,b)>.19) color=mix(color,p.fg,.19);
      color=readable(color);
      const start = lab(color);
      if (!(key==='type'&&p.type) && (nearest(start)<.082 || Math.hypot(start[1],start[2])<.034)) {
        const score = option => Math.min(.145,nearest(option.lab)) -
          .10*distance(start,option.lab) + (option===options[i] ? .025 : 0);
        const best = options.reduce((x,y)=>score(x)>=score(y)?x:y);
        const blended = readable(mix(color,best.hex,.78));
        color=nearest(lab(blended))>=.082 ? blended : best.hex;
      }
      result[key]=color;
      picked.push(lab(color));
    }
    // A soft tint for parameter names uses the function hue. Leave normal
    // identifiers, arithmetic and delimiters at the theme's foreground.
    result.param = readable(mix(p.fg,result.fn,.42));
    result.comment = readable(mix(p.comment,mix(p.bg,p.fg,.62),.40));
    return result;
  }
  // The selection fill shares syntax foregrounds with the editor. Choose a
  // modest tint, darken/lighten borderline accents, and add an edge in CSS.
  function appearance(value,intensity='balanced',balanced) {
    const p=normalize(value), code={...(balanced||syntax(p))};
    const ink=contrast(p.bg,'#ffffff')>contrast(p.bg,'#000000')?'#ffffff':'#000000';
    for (const k of ['keyword','fn','type','number','string','param']) {
      if(intensity==='subtle') code[k]=mix(code[k],p.fg,.31);
      if(intensity==='vivid'){
        const channels=rgb(code[k]),avg=channels.reduce((a,b)=>a+b)/3;
        code[k]='#'+channels.map(v=>Math.max(0,Math.min(255,Math.round(v+(v-avg)*.37))).toString(16).padStart(2,'0')).join('');
      }
      code[k]=legible(code[k],p.bg,ink);
    }
    // A very narrow contrast budget (some medium-gray imports) can require
    // an outline-only selection. Never lose ordinary foreground contrast.
    for(let i=18;i>=0;i--){
      const selected=mix(p.bg,p.fn,i/100);
      if(contrast(selected,p.fg)<4.5) continue;
      const adjusted={...code};
      let valid=true;
      for(const k of Object.keys(adjusted)){
        if(k==='bg'||k==='fg')continue;
        let c=code[k];
        for(let j=1;j<=4 && contrast(selected,c)<4.5;j++)c=mix(code[k],ink,j*.05);
        if(contrast(selected,c)<4.5||contrast(p.bg,c)<4.5){valid=false;break;}
        adjusted[k]=c;
      }
      if(valid)return {code:adjusted,selected};
    }
    return {code,selected:p.bg};
  }
  function python(value) {
    const p = normalize(value);
    const lines = [...new Set([p.fn,p.number,p.string,p.keyword,p.fg])];
    return [
      'import matplotlib.pyplot as plt',
      'from cycler import cycler',
      '',
      'plt.rcParams.update({',
      ...Object.entries({
        'figure.facecolor':p.bg, 'axes.facecolor':p.bg, 'savefig.facecolor':p.bg,
        'axes.edgecolor':p.comment, 'axes.labelcolor':p.fg, 'text.color':p.fg,
        'xtick.color':p.fg, 'ytick.color':p.fg, 'grid.color':mix(p.bg,p.fg,.22)
      }).map(([k,v]) => '    "' + k + '": "' + v + '",'),
      '    "axes.prop_cycle": cycler(color=' + JSON.stringify(lines) + '),',
      '})'
    ].join('\n');
  }
  return {parse, normalize, syntax, appearance, mix, contrast, python, isDark: p => lum(p.bg)<.18};
})();
