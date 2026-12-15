const http = require('http');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
(async()=>{
  const list = await getJSON('/json');
  const page = list.find(p=>p.type==='page'&&/tv-live-player/.test(p.url));
  if(!page){console.log('页面未加载');process.exit(1);}
  const ws = await connect(page.webSocketDebuggerUrl);
  let id=0; const waiters={};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return} if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
  const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
  await send('Runtime.enable',{});
  const r = await send('Runtime.evaluate',{expression:`JSON.stringify({
    sub: typeof TVSubtitle,
    btn: !!document.getElementById('btnSub'),
    btnTxt: (document.getElementById('btnSub')||{}).textContent,
    fs: !!document.getElementById('fsSubBtn'),
    modal: !!document.getElementById('subModal'),
    boxBottom: (function(){var b=document.getElementById('subBox');if(!b)return null;return getComputedStyle(b).bottom})(),
    settingsBtn: !!document.getElementById('btnSubCfg')
  })`,returnByValue:true});
  console.log(r.result.result.value);
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});