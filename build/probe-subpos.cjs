// 量字幕位置/字号并截图（布局回归检查）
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
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0,200);
    return r.result.result.value;
  };
  for (let i=0;i<20;i++){ if (await ev(`document.readyState`)==='complete') break; await sleep(500); }

  console.log(await ev(`(function(){
    var box=document.getElementById('subBox'), main=document.getElementById('subLineMain'),
        prev=document.getElementById('subLinePrev'), orig=document.getElementById('subLineOrig');
    box.style.display='flex';
    main.textContent='这是一条测试字幕，检查位置与字号';
    prev.textContent='上一条字幕示例';
    orig.textContent='This is a test subtitle used to check layout';
    var r=box.getBoundingClientRect(), sc=document.getElementById('screen').getBoundingClientRect();
    var cs=getComputedStyle(main);
    return [
      '字幕框: left=' + Math.round(r.left) + ' 宽=' + Math.round(r.width) + ' 高=' + Math.round(r.height),
      '屏幕: 宽=' + Math.round(sc.width) + ' 高=' + Math.round(sc.height),
      '底边距: ' + Math.round(sc.bottom - r.bottom) + 'px（应在 58~80px 之间）',
      '水平偏差: ' + Math.round(Math.abs((r.left + r.width/2) - (sc.left + sc.width/2))) + 'px（应为 0~2px）',
      '主字幕字号: ' + cs.fontSize + ' 字重=' + cs.fontWeight + ' 对齐=' + cs.textAlign,
      '宽度占屏比: ' + Math.round(r.width / sc.width * 100) + '%'
    ].join('\\n');
  })()`));

  const shot = await send('Page.captureScreenshot',{format:'png'});
  const file = process.env.SHOT || 'C:/Users/Administrator/tvdiag/subpos.png';
  fs.writeFileSync(file, Buffer.from(shot.result.data,'base64'));
  console.log('截图已存: ' + file);
  await ev(`(function(){document.getElementById('subBox').style.display='';document.getElementById('subLineMain').textContent='';document.getElementById('subLinePrev').textContent='';document.getElementById('subLineOrig').textContent='';return 1})()`);
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});