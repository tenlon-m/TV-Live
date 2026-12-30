const fs=require('fs'),path=require('path');
const acorn=require(process.argv[2]+'/node_modules/acorn');
const dir=process.argv[3];
let bad=0;
for(const f of fs.readdirSync(dir)){
  if(!/\.js$/.test(f)) continue;
  const code=fs.readFileSync(path.join(dir,f),'utf8');
  try{ acorn.parse(code,{ecmaVersion:5,sourceType:'script'}); console.log('  ES5 OK  '+f); }
  catch(e){ bad++; console.log('  ✗ '+f+'  '+e.message+'  @'+(e.pos||0)); }
}
console.log(bad? ('有 '+bad+' 个文件不是纯 ES5') : '全部文件都是纯 ES5');
process.exit(bad?1:0);
