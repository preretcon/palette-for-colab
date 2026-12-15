// README example using the same balanced syntax colors as the popup.
const fs = require('node:fs');
const vm = require('node:vm');
const source = ['palette.js', 'catalog.js'].map(file =>
  fs.readFileSync('extension/' + file, 'utf8')).join('\n');
const { Palette, catalog } = vm.runInNewContext(source + '\n;({Palette,catalog})');
const lines = [
  [['keyword','from '],['fg','torch '],['keyword','import '],['type','Tensor']],
  [],
  [['comment','# Convert logits to probabilities']],
  [['keyword','def '],['fn','predict'],['fg','('],['param','x'],['fg',': '],['type','Tensor'],['fg',', '],['param','dim'],['fg','='],['number','1'],['fg','):']],
  [['keyword','    return '],['fg','x.'],['fn','softmax'],['fg','(dim).'],['fn','to'],['fg','('],['string','"cpu"'],['fg',')']]
];
function panel(id, x) {
  const theme = catalog.find(t => t.id === id);
  const c = Palette.appearance(theme.colors, 'balanced', theme.syntax).code;
  const swatches = ['keyword', 'fn', 'string', 'number'].map((key,i) =>
    `<circle cx="${422+22*i}" cy="34" r="6" fill="${c[key]}"/>`).join('');
  const code = lines.map((row,i) => {
    const spans = row.map(([key,text]) => `<tspan fill="${c[key]}">${text}</tspan>`).join('');
    return `<text x="23" y="${98+i*29}" fill="${c.comment}">${i+1}</text><text x="57" y="${98+i*29}" xml:space="preserve">${spans}</text>`;
  }).join('\n');
  return `<g transform="translate(${x} 0)">
<rect width="520" height="248" rx="18" fill="${c.bg}"/>
<text x="23" y="41" font-family="system-ui, sans-serif" font-size="21" font-weight="600" fill="${c.fg}">${id}</text>
${swatches}
<path d="M22 65H498" stroke="${c.fg}" opacity=".18"/>
<g font-family="DejaVu Sans Mono, Consolas, monospace" font-size="18">
${code}
</g></g>`;
}
fs.writeFileSync('docs/themes.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="1056" height="248" viewBox="0 0 1056 248">
<title>Python syntax in Parchment and Iris</title>
${panel('Parchment', 0)}
${panel('Iris', 536)}
</svg>
`);
