// 验证「隐藏异常」筛选与「清理异常频道」按钮（只点第一次确认，绝不真删）
const http = require('http');
const { connect } = require('./ws-lib.cjs');
const get = p => new Promise((res, rej) => http.get({ host: '127.0.0.1', port: process.env.CDP_PORT, path: p }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d))) }).on('error', rej));
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let page = null;
  for (let i = 0; i < 30; i++) {
    const l = await get('/json');
    page = l.find(p => p.type === 'page' && String(p.url).includes('tvplayer'));
    if (page) break;
    await sleep(1000);
  }
  const ws = await connect(page.webSocketDebuggerUrl);
  let id = 0; const w = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && w[m.id]) { w[m.id](m); delete w[m.id]; } };
  const send = (m, p) => new Promise(r => { const k = ++id; w[k] = r; ws.send(JSON.stringify({ id: k, method: m, params: p || {} })); });
  await send('Runtime.enable', {}); await send('Page.enable', {});
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0, 160); return r.result.result.value; };

  if (process.env.RELOAD === '1') { await send('Page.reload', { ignoreCache: true }); await sleep(3500); }
  for (let i = 0; i < 25; i++) {
    const ok = await ev(`document.readyState==='complete' && !!document.getElementById('btnSub') && !!document.getElementById('hideFail')`);
    if (ok === true) break;
    await sleep(1000);
  }

  console.log(await ev(`(function(){
    var rows=document.querySelectorAll('.list .ch').length;
    var sum=document.getElementById('healthSum').textContent;
    return ['DOM 就绪', '摘要: '+sum, '当前列表条数: '+rows,
      'hideFail 存在: '+!!document.getElementById('hideFail'),
      'btnCleanFail 存在: '+!!document.getElementById('btnCleanFail'),
      'btnCleanFail 文案: '+document.getElementById('btnCleanFail').textContent].join('\\n');
  })()`));

  // 勾「隐藏失效」：dead=0，条数应不变
  console.log(await ev(`(function(){
    var base=document.querySelectorAll('.list .ch').length;
    var hd=document.getElementById('hideDead'); hd.checked=true; hd.dispatchEvent(new Event('change'));
    var after=document.querySelectorAll('.list .ch').length;
    return '隐藏失效: '+base+' -> '+after;
  })()`));

  // 再勾「隐藏异常」：应减掉 fail 的数量
  console.log(await ev(`(function(){
    var before=document.querySelectorAll('.list .ch').length;
    var hf=document.getElementById('hideFail'); hf.checked=true; hf.dispatchEvent(new Event('change'));
    var after=document.querySelectorAll('.list .ch').length;
    return '隐藏异常: '+before+' -> '+after+'（减少 '+(before-after)+'）';
  })()`));

  // 两个都取消，恢复原样
  console.log(await ev(`(function(){
    var hd=document.getElementById('hideDead'); hd.checked=false; hd.dispatchEvent(new Event('change'));
    var hf=document.getElementById('hideFail'); hf.checked=false; hf.dispatchEvent(new Event('change'));
    return '取消勾选后条数: '+document.querySelectorAll('.list .ch').length;
  })()`));

  // 点一次「清理异常」：只应进入确认态，不删数据
  console.log(await ev(`(function(){
    var before=document.querySelectorAll('.list .ch').length;
    document.getElementById('btnCleanFail').click();
    return '一次点击后按钮文案: '+document.getElementById('btnCleanFail').textContent+' | 列表仍为 '+document.querySelectorAll('.list .ch').length+' 条';
  })()`));
  await sleep(300);

  console.log(await ev(`(function(){
    var t=[].slice.call(document.querySelectorAll('#toast .toast')).map(function(e){return e.textContent});
    return '提示条: '+(t.join(' / ')||'无');
  })()`));
  process.exit(0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });