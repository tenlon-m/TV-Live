/* 定向验证：连续按方向键能否从分组区进入频道行，以及电视模式下焦点行是否自动换台。 */
const http = require('http');
const { spawn, execFileSync } = require('child_process');
const { connect } = require('./ws-lib.cjs');
const EXE = process.argv[2], PF = process.env.PF, KEY = 'tv-liv…e-v1';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(p, port) { return new Promise((res, rej) => { http.get({ host: '127.0.0.1', port, path: p }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } }); }).on('error', rej); }); }
function readPort() { try { return require('fs').readFileSync(PF, 'utf8').trim().split(/\r?\n/)[0].trim(); } catch (e) { return null; } }
let myPid = null;
function killMine() { if (!myPid) return; try { execFileSync('taskkill', ['/F', '/T', '/PID', String(myPid)], { stdio: 'ignore' }); } catch (e) { } myPid = null; }
async function attach(port) {
  for (let i = 0; i < 60; i++) {
    try {
      const l = await getJSON('/json', port);
      const ps = l.filter(p => p.type === 'page' && /tv-live-player/.test(p.url));
      const page = ps[ps.length - 1];
      if (page) {
        const ws = await connect(page.webSocketDebuggerUrl);
        let id = 0; const w = {};
        ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id && w[m.id]) { w[m.id](m); delete w[m.id]; } };
        const send = (method, params) => new Promise(r => { const k = ++id; w[k] = r; ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
        await send('Runtime.enable');
        const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) return { __err: String((r.result.exceptionDetails.exception || {}).description || '').slice(0, 140) }; return r.result && r.result.result ? r.result.result.value : null; };
        return { ws, ev };
      }
    } catch (e) { }
    await sleep(500);
  }
  throw new Error('attach timeout');
}
(async () => {
  const out = {};
  try { execFileSync('taskkill', ['/F', '/IM', '电视直播播放器.exe', '/T'], { stdio: 'ignore' }); } catch (e) { }
  await sleep(1200);
  try { require('fs').unlinkSync(PF); } catch (e) { }
  const child = spawn(EXE, { detached: true, stdio: 'ignore' }); myPid = child.pid; child.unref();
  let port = null; for (let i = 0; i < 90; i++) { port = readPort(); if (port) break; await sleep(500); }
  if (!port) { killMine(); throw new Error('no port'); }
  const c = await attach(port);
  // 必须等页面就绪，否则会连到尚未加载完的 target，取不到任何元素
  for (let i = 0; i < 50; i++) {
    const ok = await c.ev("(()=>!!document.getElementById('btnTv') && !!document.querySelector('.groups .chip') && typeof TVPlayer!=='undefined')()");
    if (ok === true) break;
    await sleep(400);
  }

  // 起点：确保有频道
  await c.ev(`(()=>{ if (document.querySelectorAll('.list .ch').length) return 'ok';
    const b=[...document.querySelectorAll('.list button')].find(x=>/重新载入示例/.test(x.textContent)); if(b) b.click(); return 'restored'; })()`);
  await sleep(700);

  // 焦点交给第一个分组，然后连按 12 次下键，看能否走进频道行
  out.arrowTraversal = await c.ev(`(async()=>{
    const g=document.querySelector('.groups .chip'); g.focus();
    const path=[];
    for(let i=0;i<12;i++){
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',code:'ArrowDown',bubbles:true}));
      await new Promise(r=>setTimeout(r,130));
      const a=document.activeElement;
      path.push((a.classList && a.classList.contains('ch')) ? ('ROW:'+(a.querySelector('.name')||{}).textContent.slice(0,16)) : ('CHIP:'+a.textContent.slice(0,10)));
    }
    return { path, reachedRow: path.some(p=>p.startsWith('ROW:')) };
  })()`);

  // 走进频道行后再按方向键：应逐行移动且滚动跟随
  out.rowStepping = await c.ev(`(async()=>{
    const before=(document.activeElement.querySelector('.name')||{}).textContent;
    for(let i=0;i<3;i++){ document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',code:'ArrowDown',bubbles:true})); await new Promise(r=>setTimeout(r,140)); }
    const after=(document.activeElement.querySelector('.name')||{}).textContent;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',code:'ArrowUp',bubbles:true}));
    await new Promise(r=>setTimeout(r,140));
    const backUp=(document.activeElement.querySelector('.name')||{}).textContent;
    return { before, afterThreeDown: after, afterOneUp: backUp, isRow: document.activeElement.classList.contains('ch') };
  })()`);

  // 电视模式：焦点落在频道行是否自动换台
  out.tvModeAutoPlay = await c.ev(`(async()=>{
    document.getElementById('btnTv').click();     // 开电视模式
    const row = [...document.querySelectorAll('.list .ch')].find(r=>/bipbop_16x9/.test(r.textContent)) || document.querySelectorAll('.list .ch')[1];
    row.focus();
    await new Promise(r=>setTimeout(r,900));
    return { mode: 'tv-on', osdName: (document.getElementById('osdName')||{}).textContent,
             playerState: TVPlayer.state().state, tvClass: document.body.classList.contains('tv') };
  })()`);

  // 鼠标滚轮/拖动滚动能力（代码层判定 + 手动滚动验证）
  out.mouseScroll = await c.ev(`(()=>{
    const l=document.getElementById('list'); const cs=getComputedStyle(l);
    l.scrollTop = 200; const moved = l.scrollTop;
    const list2=[...document.querySelectorAll('.list .ch')];
    return { overflowY: cs.overflowY, rows: list2.length, listHeight: l.clientHeight, neededHeight: l.scrollHeight,
             programmaticScrollWorks: moved > 0, willScrollWhenManyChannels: l.scrollHeight > l.clientHeight };
  })()`);

  await c.ev(`TVPlayer.stop(); localStorage.removeItem('${KEY}'); document.getElementById('btnTv') && document.body.classList.contains('tv') && document.getElementById('btnTv').click(); 'reset'`);
  c.ws.close(); killMine();
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error('FAIL ' + e.message); killMine(); process.exit(2); });
