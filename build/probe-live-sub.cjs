// 在真实频道上开字幕，量位置并截图
const http = require('http'), fs = require('fs');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async()=>{
  const list = await getJSON('/json');
  const page = list.find(p=>p.type==='page');
  const ws = await connect(page.webSocketDebuggerUrl);
  let id=0; const waiters={};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return} if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
  const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
  await send('Runtime.enable',{}); await send('Page.enable',{});
  if (process.env.RELOAD === '1') { await send('Page.reload',{ignoreCache:true}); await sleep(4000); }
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0,200);
    return r.result.result.value;
  };
  const secs = Number(process.argv[2] || 12);
  console.log(await ev(`(function(){
    var b=document.getElementById('btnSub');
    if (b.textContent.indexOf('字幕开')<0) b.click();
    var v=document.getElementById('video');
    return '点击后: ' + b.textContent.trim() + ' | 视频: ' + (v? (v.paused?'暂停':'播放中') + ' 音量=' + v.volume + ' 静音=' + v.muted : '无');
  })()`));
  for (let i=0;i<secs/3;i++){
    await sleep(3000);
    console.log(await ev(`(function(){
      var box=document.getElementById('subBox'), main=document.getElementById('subLineMain');
      var st=document.getElementById('subState');
      var r=box.getBoundingClientRect(), sc=document.getElementById('screen').getBoundingClientRect();
      return '[' + (document.getElementById('video')||{}).currentTime + 's] 状态=' + st.textContent +
        ' 字幕=' + JSON.stringify((main.textContent||'').slice(0,40)) +
        ' 位置: 底距=' + Math.round(sc.bottom-r.bottom) + 'px 宽=' + Math.round(r.width) + ' 字号=' + getComputedStyle(main).fontSize;
    })()`));
  }
  const shot = await send('Page.captureScreenshot',{format:'png'});
  const file = process.env.SHOT || 'C:/Users/Administrator/tvdiag/live-sub-v4.png';
  fs.writeFileSync(file, Buffer.from(shot.result.data,'base64'));
  console.log('截图: ' + file);
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});