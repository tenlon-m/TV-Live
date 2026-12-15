const http = require('http');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async()=>{
  const list = await getJSON('/json');
  const page = list.find(p=>p.type==='page'&&/tv-live-player/.test(p.url));
  if(!page) { console.log('no page', JSON.stringify(list.map(x=>x.url))); process.exit(1); }
  const ws = await connect(page.webSocketDebuggerUrl);
  let id=0; const waiters={};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return} if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
  const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
  await send('Runtime.enable',{});
  const ev=async (expr)=>{const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if(r.result.exceptionDetails) return 'EXC '+JSON.stringify(r.result.exceptionDetails.exception&&r.result.exceptionDetails.exception.description||r.result.exceptionDetails.text);
    return r.result.result&&r.result.result.value;};
  const click = id => ev(`(()=>{var e=document.getElementById('${id}');if(!e)return 'no ${id}';e.click();return 'ok'})()`);

  console.log('1) 模块与按钮:', await ev(`JSON.stringify({
    sub: typeof TVSubtitle, btn: !!document.getElementById('btnSub'), cfgBtn: !!document.getElementById('btnSubCfg'),
    fsBtn: !!document.getElementById('fsSubBtn'), box: !!document.getElementById('subBox'),
    modal: !!document.getElementById('subModal'), chunks: document.querySelectorAll('.ch').length,
    firstCh: (document.querySelector('.ch')||{}).textContent
  })`));

  console.log('2) 打开设置:', await click('btnSubCfg'));
  await sleep(300);
  console.log('   弹窗可见:', await ev(`!document.getElementById('subModal').classList.contains('hidden')`));

  console.log('3) 填地址:', await ev(`(()=>{document.getElementById('subBase').value='http://127.0.0.1:8000/v1';
    document.getElementById('subMtBase').value='http://127.0.0.1:11434/v1';
    document.getElementById('subKey').value='';
    document.getElementById('subAsrModel').value='';
    document.getElementById('subMtModel').value='';
    document.getElementById('subTarget').value='zh';
    return 'filled'})()`));

  console.log('4) 检测模型…');
  await click('btnSubDetect');
  for(let i=0;i<30;i++){ await sleep(1000);
    const t = await ev(`document.getElementById('subDetectOut').textContent`);
    if(t && t.indexOf('检测中')<0){ console.log('   结果:', JSON.stringify(t)); break; } }
  console.log('   填入的模型:', await ev(`document.getElementById('subAsrModel').value+' | '+document.getElementById('subMtModel').value`));

  console.log('5) 测试接口…');
  await click('btnSubTest');
  for(let i=0;i<90;i++){ await sleep(1000);
    const t = await ev(`document.getElementById('subTestOut').textContent`);
    if(t && t.indexOf('测试中')<0){ console.log('   结果:', JSON.stringify(t)); break; }
    if(i===89) console.log('   超时未返回'); }

  console.log('6) 保存:', await click('btnSubSave'));
  await sleep(400);
  console.log('   配置:', await ev(`JSON.stringify(TVSubtitle.config())`));

  // 频道列表，找英文台
  console.log('7) 频道样本:', await ev(`(()=>{var a=[].slice.call(document.querySelectorAll('.ch')).slice(0,12).map(function(e){return (e.textContent||'').replace(/\\s+/g,' ').trim().slice(0,40)});return JSON.stringify(a)})()`));

  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});