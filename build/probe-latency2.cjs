// 端到端延迟测量 v2：用一个独立 video 播放测试音频，绕开在线频道
// 用法：node probe-latency2.cjs [目标语言] [秒数]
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
  if (process.env.RELOAD === '1') { await send('Page.enable',{}); await send('Page.reload',{ ignoreCache: true }); await sleep(3000); }
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0,300);
    return r.result.result.value;
  };

  const lang = process.argv[2] || 'zh';
  const secs = Number(process.argv[3] || 20);

  // 页面刚启动时 DOM 可能还没解析完，先等 #subTarget 出现（最多 20 秒）
  for (let i = 0; i < 40; i++) {
    const st = await ev(`(function(){return (document.readyState==='complete' && !!document.getElementById('subTarget'))?'ok':'wait'})()`);
    if (st === 'ok') break;
    await sleep(500);
  }
  console.log('页面就绪检查: ' + await ev(`(function(){return 'ready=' + document.readyState + ' subTarget=' + (!!document.getElementById('subTarget'))})()`));

  console.log(await ev(`(async function(){
    var d=document.getElementById('subModal'); if(d && !d.classList.contains('hidden')) document.getElementById('btnSubClose').click();
    var sel=document.getElementById('subTarget'); sel.value='${lang}'; sel.dispatchEvent(new Event('change'));
    var ck=document.getElementById('subChunk'); if (ck) { ck.value='4'; ck.dispatchEvent(new Event('change')); }
    var old=document.getElementById('video');
    if (old) { old.id='video_main'; try{old.pause();}catch(e){} old.style.visibility='hidden'; }
    var nv=document.createElement('video');
    nv.id='video'; nv.src='assets/test-news.wav'; nv.loop=true; nv.volume=1; nv.muted=false;
    nv.style.cssText='position:absolute;left:0;top:0;width:320px;height:180px;';
    document.getElementById('screen').appendChild(nv);
    await nv.play();
    window.__cueLog=[];
    var main=document.getElementById('subLineMain'), prev=document.getElementById('subLinePrev');
    if (window.__mo) window.__mo.disconnect();
    window.__mo=new MutationObserver(function(){
      var v=document.getElementById('video');
      window.__cueLog.push({t:Math.round((v?v.currentTime:0)*100)/100, main:main.textContent, orig:document.getElementById('subLineOrig').textContent});
    });
    window.__mo.observe(main,{childList:true,characterData:true,subtree:true});
    window.__mo.observe(prev,{childList:true,characterData:true,subtree:true});
    // 确保字幕是开着的
    var b=document.getElementById('btnSub');
    if (b.textContent.indexOf('字幕开')<0) b.click();
    return 'test video playing, sub=' + b.textContent;
  })()`));

  for (let i=0;i<Math.ceil(secs/2);i++) {
    await sleep(2000);
    console.log(await ev(`(function(){
      var v=document.getElementById('video');
      return '[' + (v.currentTime||0).toFixed(1) + 's] 主:' + (document.getElementById('subLineMain').textContent||'').slice(0,44) + ' | 原:' + (document.getElementById('subLineOrig').textContent||'').slice(0,60);
    })()`));
  }

  console.log('--- 时间轴 ---');
  console.log(await ev(`JSON.stringify(window.__cueLog)`));
  console.log(await ev(`(function(){var st=document.getElementById('subState');return 'state='+st.textContent})()`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});