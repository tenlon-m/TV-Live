const http = require('http');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async()=>{
  const list = await getJSON('/json');
  const page = list.find(p=>p.type==='page'&&/tv-live-player/.test(p.url));
  const ws = await connect(page.webSocketDebuggerUrl);
  let id=0; const waiters={};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return} if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
  const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
  await send('Runtime.enable',{});
  const ev=async (expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if(r.result.exceptionDetails) return 'EXC '+JSON.stringify(r.result.exceptionDetails.exception&&r.result.exceptionDetails.exception.description||r.result.exceptionDetails.text);
    return r.result.result&&r.result.result.value;};

  console.log('测试接口完整输出:\n' + await ev(`document.getElementById('subTestOut').textContent`));

  console.log('\n全部频道:');
  console.log(await ev(`(()=>{var a=[].slice.call(document.querySelectorAll('.ch')).map(function(e,i){return i+': '+(e.textContent||'').replace(/\\s+/g,' ').trim().slice(0,60)});return a.join('\\n')})()`));

  console.log('\n分组:', await ev(`(()=>{var g=[].slice.call(document.querySelectorAll('[data-group],.chip,.group')).slice(0,20).map(function(e){return (e.textContent||'').trim().slice(0,12)});return JSON.stringify(g)})()`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});