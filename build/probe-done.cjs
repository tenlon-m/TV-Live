const http=require('http');const {connect}=require('./ws-lib.cjs');
const get=p=>new Promise((res,rej)=>http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(JSON.parse(d)))}).on('error',rej));
(async()=>{const l=await get('/json');const pg=l.find(x=>x.type==='page'&&String(x.url).includes('tvplayer'));
const ws=await connect(pg.webSocketDebuggerUrl);let id=0;const w={};
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&w[m.id]){w[m.id](m);delete w[m.id]}};
const send=(m,p)=>new Promise(r=>{const k=++id;w[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true});return r.result.result.value};
console.log(await ev(`(function(){
  var p=document.getElementById('srcProg'), t=document.getElementById('srcProgTxt'), b=document.getElementById('btnCheckAllSrc');
  return '进度条隐藏='+p.classList.contains('hidden')+' | 文字='+t.textContent+' | 全部源按钮 disabled='+b.disabled+' 文案='+b.textContent;
})()`));
process.exit(0)})();
