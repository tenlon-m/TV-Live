const http = require('http');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
(async()=>{
  const list = await getJSON('/json');
  const page = list.find(p=>p.type==='page'&&/tv-live-player/.test(p.url));
  const ws = await connect(page.webSocketDebuggerUrl);
  let id=0; const waiters={};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return} if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
  const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
  await send('Runtime.enable',{});
  const ev=async (expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if(r.result.exceptionDetails) return 'EXC';
    return r.result.result&&r.result.result.value;};
  console.log(await ev(`(()=>{try{TVSubtitle.stop();var c=TVSubtitle.config();c.on=false;localStorage.setItem('tv_sub_cfg_v1',JSON.stringify(c));return '复位完成 on='+c.on}catch(e){return 'ERR '+e.message}})()`));
  console.log(await ev(`JSON.stringify({ch:(document.querySelector('.ch')||{}).textContent||''})`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});