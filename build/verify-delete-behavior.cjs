/* 验证「删除/清空测试频道」的真实行为：
   1. 首次启动 → 应有示例频道
   2. 模拟真实点击：打开导入面板 → 切到「已导入源」→ 删除示例源 → 检查列表为空
   3. 重启进程 → 检查示例频道是否被自动回填（修复前会回填，属缺陷）
   4. 再测「清空全部」的二次确认与真正清空
   5. 测导入真实源时「替换现有频道」勾选（replace=true 会顶掉示例源）
   最后复位，不污染用户首次体验。 */
const http = require('http');
const { execSync, spawn } = require('child_process');

const EXE = process.argv[2];
const PF = process.env.PF;

function getJSON(path, port) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port, path }, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function attach(port) {
  for (let i = 0; i < 90; i++) {
    try {
      const list = await getJSON('/json', port);
      const pages = list.filter(p => p.type === 'page' && /tv-live-player/.test(p.url));
      const page = pages[pages.length - 1]; // reload 后取最新 target，避免连到已卸载的旧页面
      if (page) {
        const { connect } = require('./ws-lib.cjs');
        const ws = await connect(page.webSocketDebuggerUrl);
        let id = 0; const waiters = {};
        ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id && waiters[m.id]) { waiters[m.id](m); delete waiters[m.id]; } };
        const send = (method, params) => new Promise(r => { const k = ++id; waiters[k] = r; ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
        await send('Runtime.enable');
        async function ev(expr) {
          const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
          if (r.result && r.result.exceptionDetails) return { __err: String(r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || r.result.exceptionDetails.text).slice(0, 160) };
          return r.result && r.result.result ? r.result.result.value : null;
        }
        return { ws, ev };
      }
    } catch (e) { }
    await sleep(500);
  }
  throw new Error('attach timeout');
}

async function waitReady(c) {
  for (let i = 0; i < 60; i++) {
    const ok = await ev(c, "(()=>typeof TVPlayer!=='undefined'&&document.querySelectorAll('.list .ch').length>=0&&!!document.getElementById('btnClearAll'))()");
    if (ok === true) return true;
    await sleep(400);
  }
  return false;
}
function ev(c, e) { return c.ev(e); }

function readPort() {
  try { return require('fs').readFileSync(PF, 'utf8').trim().split(/\r?\n/)[0].trim(); } catch (e) { return null; }
}

const results = {};
let child = null;

async function launch() {
  try { execSync('taskkill /F /IM 电视直播播放器.exe /T', { stdio: 'ignore' }); } catch (e) { }
  await sleep(1500);
  try { require('fs').unlinkSync(PF); } catch (e) { }
  child = spawn(EXE, { detached: true, stdio: 'ignore' });
  child.unref();
  for (let i = 0; i < 90; i++) { const p = readPort(); if (p) return p; await sleep(500); }
  throw new Error('no port');
}

(async () => {
  // ---------- 阶段 0：干净首次运行 ----------
  // 先清掉旧的 localStorage，模拟"全新安装"
  let port = await launch();
  let c = await attach(port);
  await ev(c, "localStorage.removeItem('tv-liv…e-v1'); 'ok'");
  await ev(c, "location.reload(); 'reloading'");
  c.ws.close();
  await sleep(2500);
  port = readPort();
  c = await attach(port);
  await waitReady(c);
  results.step0_firstRun = await ev(c, "({rows: document.querySelectorAll('.list .ch').length, badge: document.getElementById('countBadge').textContent})");

  // ---------- 阶段 1：走真实 UI 删除示例源 ----------
  results.step1_deleteViaUI = await ev(c, `(()=>{
    document.getElementById('btnImport').click();
    document.querySelector('[data-tab="src"]').click();
    const rows=[...document.querySelectorAll('#srcList .srcrow')];
    const target = rows.find(r => /示例测试流/.test(r.textContent));
    if (!target) return { error:'未找到示例源行', srcRows: rows.length };
    const btns = [...target.querySelectorAll('button')];
    const del = btns.find(b => b.textContent.trim() === '删除');
    del.click();
    return {
      srcRowsAfterDelete: document.querySelectorAll('#srcList .srcrow').length,
      listRows: document.querySelectorAll('.list .ch').length,
      badge: document.getElementById('countBadge').textContent,
      emptyText: (document.querySelector('.list .empty h4')||{}).textContent || null,
      hasReloadBtn: !!([...document.querySelectorAll('.list button')].find(b=>/重新载入示例/.test(b.textContent))),
      toast: (document.querySelector('.toast')||{}).textContent
    };
  })()`);
  c.ws.close();

  // ---------- 阶段 2：重启进程，看示例是否被回填（核心断言） ----------
  port = await launch();
  c = await attach(port);
  await waitReady(c);
  results.step2_afterRestart = await ev(c, `(()=>({
    rows: document.querySelectorAll('.list .ch').length,
    badge: document.getElementById('countBadge').textContent,
    emptyHeading: (document.querySelector('.list .empty h4')||{}).textContent || null,
    storedSources: (JSON.parse(localStorage.getItem('tv-liv…e-v1')||'{}').sources||[]).map(s=>s.name+':'+s.channels.length),
    sampleModuleStillLoaded: !!window.TV_SAMPLE_SOURCE
  }))()`);

  // ---------- 阶段 3：清空全部的二次确认 ----------
  await ev(c, "document.getElementById('btnImport').click(); document.querySelector('[data-tab=\"src\"]').click(); 'opened'");
  results.step3_clearNeedsConfirm = await ev(c, `(()=>{
    // 先塞回两条示例，才能测清空
    document.getElementById('btnResetDemo').click();
    document.querySelector('[data-tab="src"]').click();
    const before = document.querySelectorAll('.list .ch').length;
    const b=document.getElementById('btnClearAll');
    b.click();
    const firstText=b.textContent, afterFirst=document.querySelectorAll('.list .ch').length;
    b.click();
    const afterSecond=document.querySelectorAll('.list .ch').length;
    return { before, firstClickLabel:firstText, afterFirstClick:afterFirst, afterSecondClick:afterSecond, stored:(JSON.parse(localStorage.getItem('tv-liv…e-v1')||'{}').sources||[]).length, toast:(document.querySelector('.toast')||{}).textContent };
  })()`);

  // ---------- 阶段 4：清空后重启，仍应保持为空 ----------
  c.ws.close();
  port = await launch();
  c = await attach(port);
  await waitReady(c);
  results.step4_clearStaysCleared = await ev(c, `(()=>({
    rows: document.querySelectorAll('.list .ch').length,
    badge: document.getElementById('countBadge').textContent,
    emptyHeading: (document.querySelector('.list .empty h4')||{}).textContent || null
  }))()`);

  // ---------- 阶段 5：导入真实源（替换勾选）应顶掉示例 ----------
  results.step5_realImportReplaces = await ev(c, `(()=>{
    // 先恢复示例，模拟"有示例 + 导入真实源"的场景
    const list=document.querySelector('.list button'); if(list) list.click();
    const withSample = document.querySelectorAll('.list .ch').length;
    document.getElementById('btnImport').click();
    document.querySelector('[data-tab="paste"]').click();
    document.getElementById('pasteReplace').checked = true;   // 勾选替换
    document.getElementById('pasteArea').value='#EXTM3U\\n#EXTINF:-1 group-title="央视",我的 CCTV-1\\nhttp://192.168.1.50:8040/rtp/1.m3u8\\n#EXTINF:-1 group-title="卫视",我的湖南卫视\\nhttp://192.168.1.50:8040/rtp/2.m3u8';
    document.getElementById('btnParsePaste').click();
    const st=JSON.parse(localStorage.getItem('tv-liv…e-v1')||'{}');
    return {
      withSampleBefore: withSample,
      rowsAfter: document.querySelectorAll('.list .ch').length,
      badge: document.getElementById('countBadge').textContent,
      sources: (st.sources||[]).map(s=>s.name+':'+s.channels.length),
      sampleGone: !(st.sources||[]).some(s=>s.id==='sample-demo')
    };
  })()`);

  // ---------- 复位，避免污染用户首次体验 ----------
  await ev(c, "TVPlayer.stop(); localStorage.removeItem('tv-liv…e-v1'); document.body.classList.remove('tv'); 'reset'");
  c.ws.close();
  try { execSync('taskkill /F /IM 电视直播播放器.exe /T', { stdio: 'ignore' }); } catch (e) { }

  console.log(JSON.stringify(results, null, 1));
})().catch(e => { console.error('FAIL ' + e.message); try { execSync('taskkill /F /IM 电视直播播放器.exe /T', { stdio: 'ignore' }); } catch (_) { } process.exit(2); });
