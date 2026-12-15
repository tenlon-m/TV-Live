/* 输入方式验证：键盘导航是否真能在频道列表内逐行推进、鼠标点击是否生效、
   画面区点击是否可切换播放。仅测可用真实断言的项，不假装验证浏览器默认行为。 */
const http = require('http');
const { spawn, execFileSync } = require('child_process');
const { connect } = require('./ws-lib.cjs');

const EXE = process.argv[2];
const PF = process.env.PF;
const KEY = 'tv-liv…e-v1';

function getJSON(path, port) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port, path }, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function readPort() { try { return require('fs').readFileSync(PF, 'utf8').trim().split(/\r?\n/)[0].trim(); } catch (e) { return null; } }

let myPid = null;
function killMine() { if (!myPid) return; try { execFileSync('taskkill', ['/F', '/T', '/PID', String(myPid)], { stdio: 'ignore' }); } catch (e) { } myPid = null; }

async function attach(port) {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await getJSON('/json', port);
      const pages = list.filter(p => p.type === 'page' && /tv-live-player/.test(p.url));
      const page = pages[pages.length - 1];
      if (page) {
        const ws = await connect(page.webSocketDebuggerUrl);
        let id = 0; const waiters = {};
        ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id && waiters[m.id]) { waiters[m.id](m); delete waiters[m.id]; } };
        const send = (method, params) => new Promise(r => { const k = ++id; waiters[k] = r; ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
        await send('Runtime.enable');
        const ev = async expr => {
          const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
          if (r.result && r.result.exceptionDetails) return { __err: String((r.result.exceptionDetails.exception || {}).description || r.result.exceptionDetails.text).slice(0, 150) };
          return r.result && r.result.result ? r.result.result.value : null;
        };
        return { ws, ev };
      }
    } catch (e) { }
    await sleep(500);
  }
  throw new Error('attach timeout');
}
async function waitReady(c) {
  for (let i = 0; i < 50; i++) {
    const ok = await c.ev("(()=>!!document.getElementById('btnClearAll') && typeof TVPlayer!=='undefined')()");
    if (ok === true) return true;
    await sleep(400);
  }
  return false;
}
const key = (k) => `document.dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',code:'${k}',bubbles:true})); 'k'`;

(async () => {
  const out = {};
  killMine(); await sleep(1000);
  try { require('fs').unlinkSync(PF); } catch (e) { }
  const child = spawn(EXE, { detached: true, stdio: 'ignore' }); myPid = child.pid; child.unref();
  let port = null;
  for (let i = 0; i < 90; i++) { port = readPort(); if (port) break; await sleep(500); }
  if (!port) { killMine(); throw new Error('no port'); }

  let c = await attach(port);
  await waitReady(c);

  // 起点保障：若本机频道记录为空（上一轮测试清空的），走界面按钮恢复示例
  out.needRestore = await c.ev(`(()=>{
    const n = document.querySelectorAll('.list .ch').length;
    if (n > 0) return { had: n, restored: false };
    const b = [...document.querySelectorAll('.list button')].find(x => /重新载入示例/.test(x.textContent));
    if (!b) return { had: 0, restored: false, error: '空库且无恢复按钮' };
    b.click();
    return { had: 0, restored: true, rowsAfterRestore: document.querySelectorAll('.list .ch').length };
  })()`);
  await sleep(600);
  out.ready = await c.ev(`({rows: document.querySelectorAll('.list .ch').length, badge: document.getElementById('countBadge').textContent})`);

  out.tabindex = await c.ev(`(()=>{
    const rows=[...document.querySelectorAll('.list .ch')];
    return {
      rowCount: rows.length,
      firstRowTabIndex: rows[0] ? String(rows[0].tabIndex) : 'no-row',
      firstRowTag: rows[0] ? rows[0].tagName : 'no-row',
      focusableAttr: rows[0] ? (rows[0].getAttribute('tabindex')||'none') : 'no-row'
    };
  })()`);

  // 连续四次 ArrowDown，看焦点是否逐行推进（遥控器在列表内换行的关键）
  out.arrowSequence = await c.ev(`(async()=>{
    const seq=[];
    for (let i=0;i<5;i++){
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',code:'ArrowDown',bubbles:true}));
      await new Promise(r=>setTimeout(r,120));
      const a=document.activeElement;
      seq.push({ tag:a?a.tagName:'null', cls:a?(a.className||''):'' , text:a?(a.textContent||'').trim().slice(0,18):'' , idx: a&&a.dataset?Number(a.dataset.idx||-1):-1 });
    }
    const advanced = new Set(seq.map(s=>s.text)).size;
    return { seq, distinctFocusTargets: advanced };
  })()`);

  // 焦点能否落到频道行（程序化 focus）
  out.canFocusRow = await c.ev(`(()=>{
    const r=document.querySelector('.list .ch');
    if(!r) return { error:'无频道行' };
    r.focus();
    return { activeIsRow: document.activeElement === r, activeTag: document.activeElement.tagName };
  })()`);

  // 鼠标/触摸点击频道行 → 是否真的开始播放
  out.mouseClickRow = await c.ev(`(async()=>{
    const rows=[...document.querySelectorAll('.list .ch')];
    const target = rows.find(r=>/bipbop_4x3_variant/.test(r.textContent)) || rows[0];
    target.click();
    await new Promise(r=>setTimeout(r,600));
    return {
      clicked: (target.querySelector('.name')||{}).textContent,
      playerState: TVPlayer.state().state,
      hasOnClass: !!document.querySelector('.ch.on'),
      osdShown: !document.getElementById('osd').classList.contains('hidden')
    };
  })()`);

  // 画面区单击：需等过 330ms 延时才生效；先确保已真正播放中
  out.screenClick = await c.ev(`(async()=>{
    const v=TVPlayer.videoEl();
    // 等到播放中（paused=false）再测，避免把「开始播放」误判成「点击切换」
    for (let i=0;i<30 && (v.paused || v.readyState<2); i++) await new Promise(r=>setTimeout(r,400));
    const before=v.paused;
    document.getElementById('screen').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    await new Promise(r=>setTimeout(r,700));
    const afterSingle=v.paused;
    document.getElementById('screen').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    await new Promise(r=>setTimeout(r,120));
    document.getElementById('screen').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    await new Promise(r=>setTimeout(r,700));
    const afterDouble=TVPlayer.videoEl().paused;
    return { beforePlaying: before, pausedAfterSingleClick: afterSingle,
             toggledBySingle: before!==afterSingle, pausedAfterDoubleClick: afterDouble,
             fullscreenSupported: typeof document.documentElement.requestFullscreen === 'function' };
  })()`);

  // 悬停样式（鼠标定位反馈）
  out.hoverStyle = await c.ev(`(()=>{
    const ss=[...document.styleSheets];
    let found=null;
    for(const s of ss){ try{ for(const r of s.cssRules){ if(r.selectorText && r.selectorText.includes('.ch:hover')) found=r.cssText; } }catch(e){} }
    return { chHoverRule: found };
  })()`);

  // 列表是否可滚动（鼠标滚轮的前提条件，代码层面判定）
  out.listScrollable = await c.ev(`(()=>{
    const l=document.getElementById('list');
    const cs=getComputedStyle(l);
    return { overflowY: cs.overflowY, scrollHeight: l.scrollHeight, clientHeight: l.clientHeight, canScroll: l.scrollHeight > l.clientHeight };
  })()`);

  // 搜索框键盘输入：事件须从输入框本身派发（真实打字时 target 是 input）
  out.searchTyping = await c.ev(`(()=>{
    const s=document.getElementById('searchBox');
    s.focus();
    s.value='湖南'; s.dispatchEvent(new Event('input',{bubbles:true}));
    const filtered=document.querySelectorAll('.list .ch').length;
    s.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',code:'ArrowDown',bubbles:true}));
    const stillInInput = document.activeElement === s;
    // 方向键在输入框内应不被拦截：检查没有触发换台
    const playingNow = (document.getElementById('osdName')||{}).textContent;
    s.value=''; s.dispatchEvent(new Event('input',{bubbles:true}));
    return { filteredRows: filtered, focusStaysInInput: stillInInput, osdName: playingNow };
  })()`);

  // 键盘回车选中当前焦点行（遥控器 OK 键等价路径）
  out.enterPlaysFocusedRow = await c.ev(`(async()=>{
    const rows=[...document.querySelectorAll('.list .ch')];
    const target = rows.find(r=>/bipbop_16x9/.test(r.textContent)) || rows[1] || rows[0];
    target.focus();
    const focusedIsRow = document.activeElement === target;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true}));
    await new Promise(r=>setTimeout(r,600));
    return { focusedIsRow, clickedName: (target.querySelector('.name')||{}).textContent,
             playerState: TVPlayer.state().state, osdName: (document.getElementById('osdName')||{}).textContent };
  })()`);

  // 数字选台（键盘数字键，需在非输入状态）
  out.digitChannel = await c.ev(`(async()=>{
    document.getElementById('searchBox').blur();
    document.body.focus();
    ['2','1'].forEach(d=>document.dispatchEvent(new KeyboardEvent('keydown',{key:d,code:'Digit'+d,bubbles:true})));
    await new Promise(r=>setTimeout(r,1400));
    return { expectedNum: 21, nowPlaying: (document.getElementById('osdName')||{}).textContent };
  })()`);

  await c.ev(`TVPlayer.stop(); localStorage.removeItem('${KEY}'); 'reset'`);
  c.ws.close(); killMine();
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error('FAIL ' + e.message); killMine(); process.exit(2); });
