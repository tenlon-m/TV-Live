// 本轮验证：GPU 识别 + 流水线字幕 + 语言切换 + 局域网预设 + 在线源清单
const http = require('http');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async()=>{
  const list = await getJSON('/json');
  const page = list.find(p=>p.type==='page'&&/tv-live-player/.test(p.url));
  if(!page){console.log('页面未加载');process.exit(1);}
  const ws = await connect(page.webSocketDebuggerUrl);
  let id=0; const waiters={};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return} if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
  const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
  await send('Runtime.enable',{});
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
    if (r.result && r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails).slice(0,300);
    return r.result.result.value;
  };

  const step = process.argv[2] || 'all';

  if (step === 'all' || step === 'static') {
    console.log('--- 静态 ---');
    console.log(await evalJs(`JSON.stringify({
      btn: (document.getElementById('btnSub')||{}).textContent,
      fsBtn: !!document.getElementById('fsSubBtn'),
      modal: !!document.getElementById('subModal'),
      boxBottom: (function(){var b=document.getElementById('subBox');return b?getComputedStyle(b).bottom:null})(),
      registry: TVOnline.registry.length,
      keys: TVOnline.registry.map(x=>x.key),
      targets: Array.from(document.querySelectorAll('#subTarget option')).map(o=>o.value).join(','),
      chunkVal: (document.getElementById('subChunk')||{}).value,
      stateKeyMigrated: (function(){try{return !!localStorage.getItem('tv-live-state-v1')}catch(e){return 'err'}})()
    })`));
  }

  if (step === 'all' || step === 'lan') {
    console.log('--- 局域网预设 ---');
    console.log(await evalJs(`(async function(){
      document.getElementById('btnSubCfg').click();
      var p = document.getElementById('subPreset');
      p.value='lan'; p.dispatchEvent(new Event('change'));
      await new Promise(r=>setTimeout(r,2500));
      return JSON.stringify({base:document.getElementById('subBase').value, mt:document.getElementById('subMtBase').value, warn:document.getElementById('subWarn').textContent});
    })()`));
  }

  if (step === 'all' || step === 'detect') {
    console.log('--- 检测模型 ---');
    console.log(await evalJs(`(async function(){
      var p = document.getElementById('subPreset'); p.value='local'; p.dispatchEvent(new Event('change'));
      await new Promise(r=>setTimeout(r,300));
      document.getElementById('btnSubDetect').click();
      await new Promise(r=>setTimeout(r,9000));
      return JSON.stringify({out:document.getElementById('subDetectOut').textContent, asr:document.getElementById('subAsrModel').value, mt:document.getElementById('subMtModel').value});
    })()`));
  }

  if (step === 'all' || step === 'test') {
    console.log('--- 接口测试（默认中文） ---');
    console.log(await evalJs(`(async function(){
      document.getElementById('btnSubTest').click();
      await new Promise(r=>setTimeout(r,30000));
      return document.getElementById('subTestOut').textContent;
    })()`));
  }

  if (step === 'all' || step === 'lang') {
    console.log('--- 目标语言切换为英语/日语 ---');
    console.log(await evalJs(`(async function(){
      var out=[];
      var sel=document.getElementById('subTarget');
      for (var code of ['en','ja']) {
        sel.value=code; sel.dispatchEvent(new Event('change'));
        document.getElementById('btnSubTest').click();
        await new Promise(r=>setTimeout(r,12000));
        out.push(code+' => '+document.getElementById('subTestOut').textContent.replace(/\\n/g,' | '));
      }
      sel.value='zh'; sel.dispatchEvent(new Event('change'));
      return out.join('\\n');
    })()`));
  }

  if (step === 'sources') {
    console.log('--- 在线源检查 ---');
    console.log(await evalJs(`(async function(){
      var res=[];
      for (var e of TVOnline.registry.slice(0,10)) {
        var urls = TVOnline.urlsFor(e).slice(0,1);
        var r = await TVHealth.checkPlaylistUrl(urls[0].u, 15000);
        res.push(e.key+' -> '+(r.ok?'OK '+(r.count||'')+'条':('FAIL '+String(r.why||'').slice(0,50))));
      }
      return res.join('\\n');
    })()`));
  }

  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});