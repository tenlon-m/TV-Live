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
    if(r.result.exceptionDetails) return 'EXC '+JSON.stringify(r.result.exceptionDetails.exception&&r.result.exceptionDetails.exception.description);
    return r.result.result&&r.result.result.value;};
  console.log(await ev(`(()=>{
    const out={};
    ['subBox','subLineMain','subLinePrev','subLineOrig','subState'].forEach(function(id){
      const el=document.getElementById(id); if(!el){out[id]='MISSING';return;}
      const r=el.getBoundingClientRect(); const c=getComputedStyle(el);
      out[id]={cls:el.className, disp:c.display, vis:c.visibility, x:Math.round(r.x), y:Math.round(r.y), w:Math.round(r.width), h:Math.round(r.height), fs:c.fontSize, text:(el.textContent||'').slice(0,24)};
    });
    const sc=document.getElementById('screen'); const rs=sc.getBoundingClientRect();
    out.screen={x:Math.round(rs.x),y:Math.round(rs.y),w:Math.round(rs.width),h:Math.round(rs.height),pos:getComputedStyle(sc).position};
    out.win=[innerWidth,innerHeight];
    return JSON.stringify(out,null,1);
  })()`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});