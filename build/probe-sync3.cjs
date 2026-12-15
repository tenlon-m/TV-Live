const http = require('http');
const fs = require('fs');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async()=>{
  const WAV = process.argv[2];
  const b64 = fs.readFileSync(WAV).toString('base64');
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

  console.log('0) 关弹窗:', await ev(`(()=>{TVSubtitle.closeSettings();return 'ok'})()`));

  console.log('1) 注入本地英文音轨…');
  const setup = await ev(`(async()=>{
    const bin = atob("${b64}");
    const u8 = new Uint8Array(bin.length);
    for (let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i);
    const blob = new Blob([u8], {type:'audio/wav'});
    const v = document.getElementById('video');
    if (window.__hls && window.__hls.destroy) { try{ window.__hls.destroy(); }catch(e){} }
    v.src = URL.createObjectURL(blob);
    v.loop = true; v.muted = false; v.volume = 0.6;
    try { await v.play(); } catch(e) { return 'play failed: '+e.message; }
    return 'playing, duration='+Math.round(v.duration)+'s';
  })()`);
  console.log('   ', setup);

  console.log('2) 开启字幕:', await ev(`(()=>{try{return String(TVSubtitle.start())}catch(e){return 'ERR '+e.message}})()`));

  const samples = [];
  for (let i=0;i<24;i++){
    await sleep(3000);
    const s = await ev(`(()=>{
      const g=id=>{const el=document.getElementById(id);if(!el)return null;const r=el.getBoundingClientRect();const c=getComputedStyle(el);
        return {txt:el.textContent.slice(0,80),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),fs:c.fontSize,disp:c.display};};
      const v=document.getElementById('video');
      return JSON.stringify({t:Math.round(v.currentTime),paused:v.paused,state:g('subState'),main:g('subLineMain'),prev:g('subLinePrev'),orig:g('subLineOrig'),box:g('subBox'),win:[innerWidth,innerHeight]});
    })()`);
    samples.push(s);
    try { const o=JSON.parse(s); console.log('  t='+o.t+'s', 'state='+(o.state&&o.state.txt), '| main='+(o.main?o.main.txt:''), '| y='+(o.main?o.main.y:'-'), 'fs='+(o.main?o.main.fs:'-')); }
    catch(e){ console.log('  raw:', s); }
    if (i>6 && samples.slice(-3).every(x=>{try{return !JSON.parse(x).main.txt}catch(e){return true}})) { /* 继续等 */ }
  }

  const shot = await send('Page.captureScreenshot',{format:'png'});
  if (shot.result && shot.result.data){
    const dir='C:/Users/Administrator/tvdiag'; if(!fs.existsSync(dir)) fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(dir+'/sync-sub.png', Buffer.from(shot.result.data,'base64'));
    console.log('截图已存');
  }
  fs.writeFileSync('C:/Users/Administrator/tvdiag/sync-samples.json', JSON.stringify(samples,null,1));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});