// 端到端延迟测量：把测试音频塞进播放器，记录每条字幕出现时的 video.currentTime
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

  // 1) 准备：提示框关掉，选目标语言，注入测试音频
  console.log(await ev(`(async function(){
    document.getElementById('btnSubClose').click();
    var sel=document.getElementById('subTarget'); sel.value='${lang}'; sel.dispatchEvent(new Event('change'));
    window.__cueLog = [];
    var main=document.getElementById('subLineMain'), prev=document.getElementById('subLinePrev');
    if (window.__mo) window.__mo.disconnect();
    window.__mo = new MutationObserver(function(){
      var v=document.getElementById('video');
      var t=v?(v.currentTime||0):0;
      window.__cueLog.push({t:Math.round(t*100)/100, main:main.textContent, prev:prev.textContent});
    });
    window.__mo.observe(main,{childList:true,characterData:true,subtree:true});
    window.__mo.observe(prev,{childList:true,characterData:true,subtree:true});
    var v=document.getElementById('video');
    v.pause();
    v.src='assets/test-news.wav';
    v.loop=true;
    v.muted=false;
    v.volume=0.01;
    await v.play();
    return 'playing ' + v.currentTime;
  })()`));

  // 2) 开字幕
  console.log(await ev(`(async function(){
    var b=document.getElementById('btnSub'); 
    if (b.textContent.indexOf('字幕开')<0) b.click();
    return b.textContent + ' | ' + document.getElementById('subState').textContent;
  })()`));

  // 3) 采样 16 秒
  for (let i=0;i<8;i++) {
    await sleep(2000);
    console.log(await ev(`(function(){
      var v=document.getElementById('video');
      return '[' + (v.currentTime||0).toFixed(1) + 's] 主:' + (document.getElementById('subLineMain').textContent||'').slice(0,40) + ' | 原:' + (document.getElementById('subLineOrig').textContent||'').slice(0,50) + ' | ' + document.getElementById('subState').textContent;
    })()`));
  }

  console.log('--- 时间轴记录 ---');
  console.log(await ev(`JSON.stringify(window.__cueLog)`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});