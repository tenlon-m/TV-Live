// 检查当前页面到底加载了哪份 HTML/脚本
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
    if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0,200);
    return r.result.result.value;
  };
  console.log(await ev(`(function(){
    var h = document.documentElement.outerHTML;
    return 'url=' + location.href + '\\nhtml长度=' + h.length +
      '\\n含subModal=' + (h.indexOf('subModal')>=0) +
      '\\n含subTarget=' + (h.indexOf('subTarget')>=0) +
      '\\n含btnSubFast=' + (h.indexOf('btnSubFast')>=0) +
      '\\n含fsSubBtn=' + (h.indexOf('fsSubBtn')>=0) +
      '\\n含btnSub=' + (h.indexOf('id="btnSub"')>=0) +
      '\\n脚本=' + Array.from(document.scripts).map(function(s){return s.src.split('/').pop()}).join(',');
  })()`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});