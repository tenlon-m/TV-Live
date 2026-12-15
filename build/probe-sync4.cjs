const http = require('http');
const fs = require('fs');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async()=>{
  const port = process.env.CDP_PORT;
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

  console.log('1) 播放首个频道:', await ev(`(()=>{var c=document.querySelector('.ch'); if(!c) return 'no channel'; c.click(); return (c.textContent||'').replace(/\\s+/g,' ').slice(0,30)})()`));
  await sleep(9000);
  console.log('   视频状态:', await ev(`(()=>{var v=document.getElementById('video');return JSON.stringify({src:(v.currentSrc||'').slice(0,60),paused:v.paused,t:Math.round(v.currentTime),w:v.videoWidth,h:v.videoHeight})})()`));

  console.log('2) 开字幕:', await ev(`(()=>{try{return String(TVSubtitle.start())}catch(e){return 'ERR '+e.message}})()`));

  for (let i=0;i<10;i++){
    await sleep(4000);
    const s = await ev(`(()=>{const g=id=>{const el=document.getElementById(id);if(!el)return null;const r=el.getBoundingClientRect();
      return {txt:el.textContent.slice(0,70),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}};
      const v=document.getElementById('video');
      return JSON.stringify({err:document.querySelector('.osd .st')?document.querySelector('.osd .st').textContent:'',t:Math.round(v.currentTime),paused:v.paused,state:g('subState'),main:g('subLineMain'),prev:g('subLinePrev'),win:[innerWidth,innerHeight]})})()`);
    try{ const o=JSON.parse(s); console.log(`  ${i*4+4}s main=`, JSON.stringify(o.main&&o.main.txt||''), '| state=', JSON.stringify(o.state&&o.state.txt||''), '| pos=', o.main&&(o.main.x+','+o.main.y), '| paused=', o.paused); }
    catch(e){ console.log('  raw', s); }
  }

  const shot = await send('Page.captureScreenshot',{format:'png'});
  if (shot.result && shot.result.data){
    fs.writeFileSync('C:/Users/Administrator/tvdiag/live-sub.png', Buffer.from(shot.result.data,'base64'));
    console.log('截图已存');
  }
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});