/* 精确验证「删除/清空测试频道」能否持久化：
   在同一次进程内用 location.reload() 重跑启动逻辑（等价于用户重启程序看到的效果），
   避免 WebView2 共用浏览器进程导致读到旧页面状态。全程只通过界面按钮操作，不删任何目录。 */
const http = require('http');
const { spawn, execFileSync } = require('child_process');
const { connect } = require('./ws-lib.cjs');

const EXE = process.argv[2];
const PF = process.env.PF;
const KEY = 'tv-liv…e-v1';

// 按 PID 精确管理自己启动的实例：taskkill 传中文进程名在部分代码页下会静默失败，
// 残留旧实例会导致读到旧页面状态，得出错误结论。
let myPid = null;
function killMine() {
  if (!myPid) return;
  try { execFileSync('taskkill', ['/F', '/T', '/PID', String(myPid)], { stdio: 'ignore' }); } catch (e) { }
  myPid = null;
}

function getJSON(path, port) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port, path }, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function readPort() { try { return require('fs').readFileSync(PF, 'utf8').trim().split(/\r?\n/)[0].trim(); } catch (e) { return null; } }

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
    const ok = await c.ev("(()=>!!document.getElementById('btnClearAll') && typeof TVPlayer!=='undefined' && !!window.TVParser)()");
    if (ok === true) return true;
    await sleep(400);
  }
  return false;
}

const snap = `(()=>({
  rows: document.querySelectorAll('.list .ch').length,
  badge: document.getElementById('countBadge').textContent,
  emptyHeading: (document.querySelector('.list .empty h4')||{}).textContent || null,
  hasReloadBtn: !!([...document.querySelectorAll('.list button')].find(b=>/重新载入示例/.test(b.textContent))),
  stored: (JSON.parse(localStorage.getItem('${KEY}')||'{}').sources||[]).map(s=>s.name+':'+s.channels.length)
}))()`;

(async () => {
  const out = {};
  killMine();
  await sleep(1000);
  try { require('fs').unlinkSync(PF); } catch (e) { }
  const child = spawn(EXE, { detached: true, stdio: 'ignore' });
  myPid = child.pid;
  child.unref();
  let port = null;
  for (let i = 0; i < 90; i++) { port = readPort(); if (port) break; await sleep(500); }
  if (!port) { killMine(); throw new Error('no debug port'); }

  let c = await attach(port);
  await waitReady(c);

  // A0. 确定性起点：清掉本机记录并原地重载，模拟「全新安装首次打开」
  await c.ev(`localStorage.removeItem('${KEY}'); location.reload(); 'go'`);
  c.ws.close();
  await sleep(3000);
  c = await attach(readPort());
  await waitReady(c);

  // A. 起点状态（应为内置示例 11 条）
  out.A_start = await c.ev(snap);

  // B. 走界面删除示例源（点「已导入源」里的删除）
  out.B_deleteSampleViaUI = await c.ev(`(()=>{
    document.getElementById('btnImport').click();
    document.querySelector('[data-tab="src"]').click();
    const rows=[...document.querySelectorAll('#srcList .srcrow')];
    const target=rows.find(r=>/示例测试流/.test(r.textContent));
    if(!target) return {error:'未找到示例源', n:rows.length, names:rows.map(r=>r.querySelector('.nm').textContent)};
    [...target.querySelectorAll('button')].find(b=>b.textContent.trim()==='删除').click();
    return { srcRowsLeft: document.querySelectorAll('#srcList .srcrow').length };
  })()`);

  // C. 关键断言：页面重新加载（等价重启）后，示例是否回来
  await c.ev("location.reload(); 'go'");
  c.ws.close();
  await sleep(3000);
  c = await attach(readPort());
  await waitReady(c);
  out.C_afterReload_deleted = await c.ev(snap);

  // D. 测「清空全部」二次确认 + 重新载入示例按钮可用
  await c.ev("document.getElementById('btnImport').click(); document.querySelector('[data-tab=\"src\"]').click(); 'x'");
  out.D_clearTwice = await c.ev(`(()=>{
    const b=document.getElementById('btnClearAll');
    b.textContent='清空全部频道';
    // 先恢复示例，凑出可清空状态
    document.getElementById('btnResetDemo').click();
    const before=document.querySelectorAll('.list .ch').length;
    document.querySelector('[data-tab="src"]').click();
    b.click();
    const label1=b.textContent, after1=document.querySelectorAll('.list .ch').length;
    b.click();
    return { before, firstLabel:label1, afterFirstClick:after1, afterSecondClick:document.querySelectorAll('.list .ch').length,
             stored:(JSON.parse(localStorage.getItem('${KEY}')||'{}').sources||[]).length };
  })()`);

  // E. 清空后重新加载，应仍为空（修复核心）
  await c.ev("location.reload(); 'go'");
  c.ws.close();
  await sleep(3000);
  c = await attach(readPort());
  await waitReady(c);
  out.E_afterReload_cleared = await c.ev(snap);

  // F. 空库状态下点「重新载入示例测试流」按钮应能恢复
  out.F_restoreButton = await c.ev(`(()=>{
    const b=[...document.querySelectorAll('.list button')].find(x=>/重新载入示例/.test(x.textContent));
    if(!b) return { found:false };
    b.click();
    return { found:true, rowsAfterRestore: document.querySelectorAll('.list .ch').length };
  })()`);

  // 复位：留一份干净首次体验给用户（清掉本机记录）
  await c.ev(`TVPlayer.stop(); localStorage.removeItem('${KEY}'); 'reset'`);
  out.Z_reset = 'localStorage cleared';
  c.ws.close();
  killMine();
  console.log(JSON.stringify(out, null, 1));
})().catch(e => {
  console.error('FAIL ' + e.message);
  killMine();
  process.exit(2);
});
