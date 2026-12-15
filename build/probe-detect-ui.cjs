// 验证：单源检测进度条、按钮禁用、清理按钮（ghost+primary）文字对比度
const http = require('http'), fs = require('fs');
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
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) return 'EXC ' + JSON.stringify(r.result.exceptionDetails.exception).slice(0, 170); return r.result.result.value; };
  const shoot = async n => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync('C:/Users/Administrator/tvdiag/' + n, Buffer.from(s.result.data, 'base64')); };

  if (process.env.RELOAD === '1') { await send('Page.reload', { ignoreCache: true }); await sleep(3500); }
  for (let i = 0; i < 25; i++) {
    const ok = await ev(`document.readyState==='complete' && !!document.getElementById('btnImport') && !!document.getElementById('srcProg')`);
    if (ok === true) break;
    await sleep(1000);
  }

  // 打开弹窗 + 切到「已导入源」
  console.log(await ev(`(function(){
    document.getElementById('btnImport').click();
    var tab=[].slice.call(document.querySelectorAll('[data-pane],[data-tab]'));
    var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return x.textContent.trim()==='已导入源'})[0];
    if(b) b.click();
    return '弹窗已开，已导入源页签: '+(!!b);
  })()`));

  // 清理按钮（ghost+primary）文字与底色
  console.log(await ev(`(function(){
    var b=document.getElementById('btnCleanFail');
    var cs=getComputedStyle(b);
    return ['清理异常按钮: color='+cs.color+' bg='+cs.backgroundImage.slice(0,42)+' font='+cs.fontWeight,
      '文案: '+b.textContent].join('\\n');
  })()`));

  // 点一次让它进 primary 态，再看颜色
  console.log(await ev(`(function(){
    document.getElementById('btnCleanFail').click();
    var b=document.getElementById('btnCleanFail'), cs=getComputedStyle(b);
    return 'primary 态: color='+cs.color+' bg='+(cs.backgroundImage||cs.backgroundColor).slice(0,60)+' font='+cs.fontWeight+' 文案='+b.textContent;
  })()`));
  await shoot('clean-btn-primary.png');

  // 等确认态超时恢复
  await sleep(7000);

  // 单源检测：点「检测本源」
  console.log(await ev(`(function(){
    var b=[].slice.call(document.querySelectorAll('[data-detbtn]'))[0];
    if(!b) return '未找到检测本源按钮';
    b.click();
    return '已点击检测本源';
  })()`));
  await sleep(900);
  console.log(await ev(`(function(){
    var p=document.getElementById('srcProg'), t=document.getElementById('srcProgTxt'), f=document.getElementById('srcFill');
    var b=document.getElementById('btnCheckAllSrc');
    var ok=document.querySelector('[data-detbtn]');
    return ['进度条可见: '+(!p.classList.contains('hidden')),
      '文字: '+t.textContent,
      '宽度: '+f.style.width,
      '全部源按钮: disabled='+b.disabled+' 文案='+b.textContent,
      '检测本源按钮: disabled='+(ok?ok.disabled:'n/a')+' 文案='+(ok?ok.textContent:'n/a')].join('\\n');
  })()`));
  await shoot('detect-progress.png');
  await sleep(2500);
  console.log(await ev(`document.getElementById('srcProgTxt').textContent`));
  await sleep(4000);
  console.log(await ev(`(function(){
    var t=document.getElementById('srcProgTxt');
    var b=document.getElementById('btnCheckAllSrc');
    return '结束态文字: '+t.textContent+' | 全部源按钮 disabled='+b.disabled+' 文案='+b.textContent;
  })()`));
  process.exit(0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });