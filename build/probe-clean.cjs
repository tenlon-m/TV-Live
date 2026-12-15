// 干净测量：重开字幕、从头播一遍，记录每条字幕的时间点与原文
const http = require('http');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async()=>{
  const list = await getJSON('/json');
  const page = list.find(p=>p.type==='page'&&/tv-live-player/.test(p.url));
  const ws = await connect(page.webSocketDebuggerUrl);
  let id=0; const waiters={};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return} if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
  const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
  await send('Runtime.enable',{});
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0,300);
    return r.result.result.value;
  };

  const lang = process.argv[2] || 'zh';

  console.log(await ev(`(async function(){
    TVSubtitle.stop();
    var sel=document.getElementById('subTarget'); sel.value='${lang}'; sel.dispatchEvent(new Event('change'));
    var v=document.getElementById('video');
    if (!v || v.id!=='video' || !/test-news/.test(v.src)) return '测试视频不在位：' + (v?v.src:'no video');
    v.loop=false; v.currentTime=0;
    await v.play();
    await new Promise(function(r){setTimeout(r,200)});
    var ok = TVSubtitle.start();
    window.__log=[];
    var main=document.getElementById('subLineMain');
    if (window.__mo) window.__mo.disconnect();
    window.__mo=new MutationObserver(function(){
      var vv=document.getElementById('video');
      window.__log.push({t:Math.round((vv?vv.currentTime:0)*100)/100, main:main.textContent, orig:document.getElementById('subLineOrig').textContent});
    });
    window.__mo.observe(main,{childList:true,characterData:true,subtree:true});
    window.__mo.observe(document.getElementById('subLineOrig'),{childList:true,characterData:true,subtree:true});
    return 'started=' + ok + ' showOrig=' + TVSubtitle.config().showOriginal + ' videoDur=' + (v.duration||0).toFixed(2);
  })()`));

  for (let i=0;i<9;i++) {
    await sleep(2000);
    console.log(await ev(`(function(){
      var v=document.getElementById('video');
      return '[' + (v.currentTime||0).toFixed(1) + 's] 主:' + (document.getElementById('subLineMain').textContent||'').slice(0,40) + ' | 原:' + (document.getElementById('subLineOrig').textContent||'').slice(0,64);
    })()`));
  }
  console.log('--- 时间轴 ---');
  console.log(await ev(`JSON.stringify(window.__log)`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});