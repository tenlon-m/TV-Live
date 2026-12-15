// 开字幕 + 从头播放测试音频，边播边打印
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
    if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0,400);
    return r.result.result.value;
  };

  const lang = process.argv[2] || 'zh';
  const secs = Number(process.argv[3] || 18);

  console.log(await ev(`(async function(){
    var d=document.getElementById('subModal'); if(d && !d.classList.contains('hidden')) document.getElementById('btnSubClose').click();
    var sel=document.getElementById('subTarget'); sel.value='${lang}'; sel.dispatchEvent(new Event('change'));
    var v=document.getElementById('video');
    if (!v || !/test-news/.test(v.currentSrc||'')) return '测试视频不在位';
    if (TVSubtitle.isOn()) TVSubtitle.stop();
    v.loop=false; v.currentTime=0; v.volume=0;
    await v.play();
    var ok=TVSubtitle.start();
    window.__log=[];
    var main=document.getElementById('subLineMain');
    if (window.__mo) window.__mo.disconnect();
    window.__mo=new MutationObserver(function(){
      var vv=document.getElementById('video');
      window.__log.push({t:Math.round((vv?vv.currentTime:0)*100)/100, main:main.textContent});
    });
    window.__mo.observe(main,{childList:true,characterData:true,subtree:true});
    return 'start=' + ok + ' target=' + TVSubtitle.config().target + ' asr=' + TVSubtitle.config().asrModel + ' mt=' + TVSubtitle.config().mtModel;
  })()`));

  for (let i=0;i<Math.ceil(secs/2);i++) {
    await sleep(2000);
    console.log(await ev(`(function(){
      var v=document.getElementById('video');
      return '[' + (v.currentTime||0).toFixed(1) + 's] ' + (document.getElementById('subLineMain').textContent||'') + '  <' + document.getElementById('subState').textContent + '>';
    })()`));
  }
  console.log('--- 时间轴 ---');
  console.log(await ev(`JSON.stringify(window.__log)`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});