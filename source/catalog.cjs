const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const {Palette,builtins}=vm.runInNewContext(read('extension/palette.js')+'\n'+read('source/themes.js')+'\n;({Palette,builtins})');
const entries=Object.entries(builtins).map(([id,t])=>{
 const colors=Palette.parse(t);
 return {id,name:id,colors,syntax:Palette.syntax(colors)};
});
fs.writeFileSync('extension/catalog.js','const catalog = '+JSON.stringify(entries)+';\n');
