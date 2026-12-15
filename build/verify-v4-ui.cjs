// v4 UI 静态核验：按钮、字幕容器位置、字号、资源版本
const http = require('http');
const { connect } = require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}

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

  console.log(await ev(`(async function(){
    var out = [];
    var b = document.getElementById('btnSub');
    out.push('按钮#btnSub: ' + (b ? '存在 文本=' + b.textContent.trim() + ' 可见=' + (b.offsetParent!==null) : '缺失'));
    var f = document.getElementById('fsSubBtn');
    out.push('全屏浮标#fsSubBtn: ' + (f ? '存在 文本=' + f.textContent.trim() : '缺失'));
    var fast = document.getElementById('btnSubFast');
    out.push('挑最快模型按钮: ' + (fast ? '存在' : '缺失'));
    var tag = document.getElementById('subTarget');
    out.push('语言下拉: ' + (tag ? tag.options.length + ' 项, 当前=' + tag.value : '缺失'));
    var box = document.getElementById('subBox');
    if (box) {
      var r = box.getBoundingClientRect();
      var sc = document.getElementById('screen').getBoundingClientRect();
      out.push('字幕容器: left=' + Math.round(r.left) + ' 宽=' + Math.round(r.width) + ' 底距=' + Math.round(sc.bottom - r.bottom) + 'px 水平居中偏差=' + Math.round(Math.abs((r.left + r.width/2) - (sc.left + sc.width/2))) + 'px');
      var cs = getComputedStyle(box);
      out.push('容器样式: text-align=' + cs.textAlign + ' bottom=' + cs.bottom + ' left=' + cs.left + ' transform=' + cs.transform + ' display=' + cs.display);
    } else out.push('字幕容器#subBox 缺失');
    var m = document.getElementById('subLineMain');
    if (m) out.push('主字幕字号: ' + getComputedStyle(m).fontSize + ' 文本=' + JSON.stringify(m.textContent.slice(0,20)));
    var orig = document.getElementById('subLineOrig');
    if (orig) out.push('原文字号: ' + getComputedStyle(orig).fontSize);
    var t = await (await fetch('assets/tv-subtitle.js')).text();
    out.push('加载的脚本: ' + t.length + ' 字符, warmupMt=' + (t.indexOf('warmupMt')>=0) + ' pickFastestMt=' + (t.indexOf('pickFastestMt')>=0) + ' 24语言=' + (t.indexOf("'he'")>=0 && t.indexOf("'el'")>=0));
    var cfg = JSON.parse(localStorage.getItem('tv_sub_cfg_v1')||'{}');
    out.push('当前配置: baseUrl=' + cfg.baseUrl + ' mtBase=' + cfg.mtBase + ' asr=' + cfg.asrModel + ' mt=' + cfg.mtModel + ' target=' + cfg.target);
    return out.join('\\n');
  })()`));
  process.exit(0);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});