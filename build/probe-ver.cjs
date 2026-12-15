const http = require('http');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
(async()=>{
  const list = await getJSON('/json');
  const page = list.find(p=>p.type==='page');
  const ws = await connect(page.webSocketDebuggerUrl);
  let id=0; const waiters={};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return} if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
  const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
  await send('Runtime.enable',{});
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0,220);
    return r.result.result.value;
  };
  console.log(await ev(`(async function(){
    var t = await (await fetch('assets/tv-subtitle.js',{cache:'no-store'})).text();
    var cfg = JSON.parse(localStorage.getItem('tv_sub_cfg_v1')||'{}');
    return '脚本字符数=' + t.length + ' 含openSrc=' + (t.indexOf('openSrc')>=0) + ' 含needSil=' + (t.indexOf('needSil')>=0) +
      '\\ncfg.chunk=' + cfg.chunk + ' target=' + cfg.target + ' on=' + cfg.on;
  })()`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});