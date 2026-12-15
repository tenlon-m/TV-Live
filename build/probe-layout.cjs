// 验证：状态条是否贴在字幕上方居中；1080p / 720p / 小窗下字号是否自适应
const http = require('http'), fs = require('fs');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async()=>{
  let page = null;
  for (let i=0;i<30;i++){
    const list = await getJSON('/json');
    page = list.find(p=>p.type==='page' && String(p.url).includes('tvplayer')) || list.find(p=>p.type==='page' && p.url !== 'about:blank');
    if (page) break;
    await sleep(1000);
  }
  if (!page) { console.log('未找到已加载的页面'); process.exit(1); }
  console.log('目标页面: ' + page.url);
  const ws = await connect(page.webSocketDebuggerUrl);
  let id=0; const waiters={};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return} if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
  const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
  await send('Runtime.enable',{}); await send('Page.enable',{});
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0,200);
    return r.result.result.value;
  };
  const shoot = async (name) => {
    const s = await send('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync('C:/Users/Administrator/tvdiag/' + name, Buffer.from(s.result.data,'base64'));
  };

  if (process.env.RELOAD === '1') { await send('Page.reload',{ignoreCache:true}); await sleep(3000); }
  // 等 DOM 与脚本就绪
  for (let i=0;i<30;i++){
    const ok = await ev(`document.readyState==='complete' && !!document.getElementById('btnSub') && typeof window.TVSubtitle!=='undefined'`);
    if (ok === true) break;
    await sleep(1000);
  }
  console.log(await ev(`(function(){
    var b=document.getElementById('btnSub');
    if (b.textContent.indexOf('字幕开')<0) b.click();
    return '字幕: ' + b.textContent.trim();
  })()`));

  // 等第一句字幕
  for (let i=0;i<12;i++){
    await sleep(2000);
    const t = await ev(`document.getElementById('subLineMain').textContent`);
    if (t && t !== '…') break;
  }

  console.log(await ev(`(function(){
    var st=document.getElementById('subState'), box=document.getElementById('subBox'),
        sc=document.getElementById('screen').getBoundingClientRect();
    var sr=st.getBoundingClientRect(), br=box.getBoundingClientRect();
    return [
      '状态文字: ' + JSON.stringify(st.textContent.slice(0,40)),
      '状态条: 居中偏差=' + Math.round(Math.abs((sr.left + sr.width/2) - (sc.left + sc.width/2))) + 'px  底距=' + Math.round(sc.bottom - sr.bottom) + 'px  宽度=' + Math.round(sr.width),
      '字幕框: 顶边距屏底=' + Math.round(sc.bottom - br.top) + 'px  高度=' + Math.round(br.height),
      '两者是否重叠: ' + (sr.bottom > br.top + 2 ? '重叠（错）' : '不重叠（对）'),
      '屏幕: ' + Math.round(sc.width) + 'x' + Math.round(sc.height)
    ].join('\\n');
  })()`));
  await shoot('layout-1080p.png');

  // 模拟 720p
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await ev(`(function(){window.dispatchEvent(new Event('resize'));return 1})()`);
  await sleep(800);
  console.log(await ev(`(function(){
    var m=document.getElementById('subLineMain'), st=document.getElementById('subState'),
        box=document.getElementById('subBox'), sc=document.getElementById('screen').getBoundingClientRect();
    var br=box.getBoundingClientRect(), sr=st.getBoundingClientRect();
    return [
      '--- 模拟 1280x720 ---',
      '屏幕高: ' + Math.round(sc.height),
      '主字幕字号: ' + getComputedStyle(m).fontSize + '  占屏高 ' + (parseFloat(getComputedStyle(m).fontSize)/sc.height*100).toFixed(1) + '%',
      '字幕框高度: ' + Math.round(br.height) + 'px（占屏高 ' + (br.height/sc.height*100).toFixed(1) + '%）',
      '状态条底距: ' + Math.round(sc.bottom - sr.bottom) + 'px 与字幕不重叠=' + (sr.bottom <= br.top + 2)
    ].join('\\n');
  })()`));
  await shoot('layout-720p.png');

  // 模拟小窗 960x540
  await send('Emulation.setDeviceMetricsOverride',{width:960,height:540,deviceScaleFactor:1,mobile:false});
  await ev(`(function(){window.dispatchEvent(new Event('resize'));return 1})()`);
  await sleep(600);
  console.log(await ev(`(function(){
    var m=document.getElementById('subLineMain'), sc=document.getElementById('screen').getBoundingClientRect();
    var prev=document.getElementById('subLinePrev');
    return '--- 960x540 --- 字号=' + getComputedStyle(m).fontSize + ' 上一条显示=' + (getComputedStyle(prev).display !== 'none');
  })()`));
  await shoot('layout-540p.png');
  await send('Emulation.clearDeviceMetricsOverride',{});
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});