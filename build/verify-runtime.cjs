/* CDP 运行时验证：连接 exe 内渲染页面，执行断言并回报真实状态。
   仅用 Node 内置模块；优先原生 WebSocket，缺失时退回最小化 ws 客户端。 */
const http = require('http');

function getJSON(path) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port: process.env.CDP_PORT, path }, r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}

/* --------- 最小 WebSocket 客户端（仅在无原生 WebSocket 时使用） --------- */
const crypto = require('crypto');
class RawWS {
  constructor(url) {
    const u = new URL(url);
    this.host = u.hostname; this.port = u.port || 80; this.path = u.pathname + (u.search || '');
    this.key = crypto.randomBytes(16).toString('base64');
    this.buf = Buffer.alloc(0); this.onmessage = null; this.onopen = null; this.onerror = null;
    this.net = require('net');
    this.sock = this.net.connect({ host: this.host, port: this.port }, () => {
      this.sock.write(`GET ${this.path} HTTP/1.1\r\nHost: ${this.host}:${this.port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${this.key}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    });
    let handshaked = false;
    this.sock.on('data', chunk => {
      if (!handshaked) {
        this.buf = Buffer.concat([this.buf, chunk]);
        const i = this.buf.indexOf('\r\n\r\n');
        if (i < 0) return;
        const head = this.buf.slice(0, i).toString();
        if (!/101/.test(head)) { this.onerror && this.onerror(new Error('handshake fail')); return; }
        this.buf = this.buf.slice(i + 4); handshaked = true;
        this.onopen && this.onopen();
      } else this.buf = Buffer.concat([this.buf, chunk]);
      this._drain();
    });
    this.sock.on('error', e => this.onerror && this.onerror(e));
  }
  _drain() {
    while (true) {
      if (this.buf.length < 2) return;
      const b1 = this.buf[1], len = b1 & 0x7F;
      let off = 2, plen = len;
      if (len === 126) { if (this.buf.length < 4) return; plen = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; plen = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (this.buf.length < off + plen) return;
      const payload = this.buf.slice(off, off + plen);
      this.buf = this.buf.slice(off + plen);
      const op = this.buf.length, opcode = this.buf[0] & 0x0F;
      if (opcode === 1) this.onmessage && this.onmessage({ data: payload.toString('utf8') });
    }
  }
  send(str) {
    const payload = Buffer.from(str, 'utf8');
    const mask = crypto.randomBytes(4);
    let header;
    if (payload.length < 126) header = Buffer.from([0x81, 0x80 | payload.length]);
    else if (payload.length < 65536) { header = Buffer.alloc(4); header[0] = 0x81; header[1] = 0xFE; header.writeUInt16BE(payload.length, 2); }
    else { header = Buffer.alloc(10); header[0] = 0x81; header[1] = 0xFF; header.writeBigUInt64BE(BigInt(payload.length), 2); }
    const masked = Buffer.alloc(payload.length);
    for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i & 3];
    this.sock.write(Buffer.concat([header, mask, masked]));
  }
  close() { try { this.sock.destroy(); } catch (e) { } }
}
/* opcode 修正：_drain 中需在切片前取 opcode */
RawWS.prototype._drain = function () {
  while (true) {
    if (this.buf.length < 2) return;
    const opcode = this.buf[0] & 0x0F;
    const b1 = this.buf[1], len = b1 & 0x7F;
    let off = 2, plen = len;
    if (len === 126) { if (this.buf.length < 4) return; plen = this.buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (this.buf.length < 10) return; plen = Number(this.buf.readBigUInt64BE(2)); off = 10; }
    if (this.buf.length < off + plen) return;
    const payload = this.buf.slice(off, off + plen);
    this.buf = this.buf.slice(off + plen);
    if (opcode === 1 && this.onmessage) this.onmessage({ data: payload.toString('utf8') });
  }
};

function connect(url) {
  return new Promise((res, rej) => {
    let WSC = global.WebSocket;
    if (!WSC) WSC = RawWS;
    const ws = new WSC(url);
    const t = setTimeout(() => rej(new Error('ws timeout')), 8000);
    ws.onopen = () => { clearTimeout(t); res(ws); };
    ws.onerror = e => { clearTimeout(t); rej(e); };
  });
}

(async () => {
  const list = await getJSON('/json');
  const page = list.find(p => p.type === 'page' && /tv-live-player/.test(p.url));
  if (!page) throw new Error('未找到播放页面，当前页面：' + JSON.stringify(list.map(p => p.url)));

  const ws = await connect(page.webSocketDebuggerUrl);
  let id = 0; const waiters = {};
  ws.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.id && waiters[m.id]) { waiters[m.id](m); delete waiters[m.id]; }
  };
  const send = (method, params) => new Promise(r => { const k = ++id; waiters[k] = r; ws.send(JSON.stringify({ id: k, method, params: params || {} })); });

  await send('Runtime.enable');
  await send('Page.enable');

  // 等待页面真正就绪（DOM + 各模块都已加载），最多 25 秒
  async function waitForReady(timeoutMs) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const r = await send('Runtime.evaluate', {
        expression: "(()=>typeof TVParser!=='undefined'&&typeof TVBridge!=='undefined'&&typeof TVPlayer!=='undefined'&&!!document.querySelector('.list')&&document.querySelectorAll('.list .ch').length>0)()",
        returnByValue: true
      });
      if (r.result && r.result.result && r.result.result.value === true) return true;
      await new Promise(r2 => setTimeout(r2, 400));
    }
    return false;
  }
  const ready = await waitForReady(25000);
  if (!ready) { console.log('NOT_READY — 页面在 25 秒内未加载完成'); ws.close(); process.exit(3); }

  async function evalJs(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) return { __err: JSON.stringify(r.result.exceptionDetails.exception || r.result.exceptionDetails) };
    return r.result && r.result.result ? r.result.result.value : null;
  }

  const out = { pageUrl: page.url, pageTitle: page.title };

  out.startup = await evalJs(`(()=>{
    const q=s=>{const e=document.querySelector(s);return e?e.textContent.trim():'(missing)'};
    return {
      rows: document.querySelectorAll('.list .ch').length,
      groups: document.querySelectorAll('.groups .chip').length,
      countBadge: q('#countBadge'),
      platBadge: q('#platBadge'),
      engineBadge: q('#engineBadge'),
      sampleLoaded: !!window.TV_SAMPLE_SOURCE,
      modules: { parser: !!window.TVParser, bridge: !!window.TVBridge, player: !!window.TVPlayer },
      probe: window.TVBridge ? TVBridge.probe() : null,
      jsErrors: (window.__err||[]).slice(0,5)
    };
  })()`);

  out.parser = await evalJs(`(()=>{
    const m=TVParser.parse('#EXTM3U\\n#EXTINF:-1 tvg-id="x" group-title="央视",CCTV-9 记录\\nhttp://a/cctv9.m3u8\\n#EXTINF:-1 group-title="央视",CCTV-10 科教\\nhttp://a/cctv10.ts');
    const t=TVParser.parse('央视,CCTV-1,http://a/1.m3u8\\n卫视,湖南卫视,http://a/2.m3u8');
    const j=TVParser.parse('[{"name":"江苏卫视","group":"卫视","url":"http://a/3.m3u8"}]');
    const bad=TVParser.parse('完全不是清单的内容');
    return {
      m3u: { ok:m.ok, n:m.channels&&m.channels.length, fmt:m.format, first:m.channels&&m.channels[0]&&m.channels[0].name, group:m.channels&&m.channels[0]&&m.channels[0].group },
      txt3col: { ok:t.ok, n:t.channels&&t.channels.length, g:t.channels&&t.channels[0]&&t.channels[0].group },
      json: { ok:j.ok, n:j.channels&&j.channels.length },
      garbage: { ok:bad.ok, err:bad.error }
    };
  })()`);

  out.import = await evalJs(`(()=>{
    const KEY='tv-liv…e-v1';
    const before = document.querySelectorAll('.list .ch').length;
    const ta=document.getElementById('pasteArea');
    ta.value='#EXTM3U\\n#EXTINF:-1 group-title="验证组",验证频道一\\nhttp://127.0.0.1/v1.m3u8\\n#EXTINF:-1 group-title="验证组",验证频道二\\nhttp://127.0.0.1/v2.ts';
    document.getElementById('pasteReplace').checked=false;
    document.getElementById('btnParsePaste').click();
    const st=JSON.parse(localStorage.getItem(KEY)||'{}');
    return {
      rowsBefore: before,
      rowsAfter: document.querySelectorAll('.list .ch').length,
      sources: (st.sources||[]).map(s=>s.name+':'+s.channels.length),
      groups: [...document.querySelectorAll('.groups .chip')].map(c=>c.textContent).join('/'),
      persisted: st.sources && st.sources.length > 0
    };
  })()`);

  out.hostRoundTrip = await evalJs(`(async()=>{
    const r={};
    r.hasNativeHost = typeof window.NativeHost;
    r.log0 = window.__hostLog ? JSON.parse(JSON.stringify(window.__hostLog)) : null;
    try { const p = await TVBridge.call('ping', {}); r.ping = p; }
    catch(e){ r.pingError = String(e.message).slice(0,60); }
    r.log1 = window.__hostLog ? { sent: window.__hostLog.sent, recv: window.__hostLog.recv, err: window.__hostLog.err } : null;
    try { const f = await TVBridge.fetchPlaylist('https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_4x3/bipbop_4x3_variant.m3u8'); r.fetch = { ok:true, len:f.length, head:f.slice(0,40) }; }
    catch(e){ r.fetch = { ok:false, err:String(e.message).slice(0,80) }; }
    return r;
  })()`);

  out.dvbGuard = await evalJs(`(async()=>{
    try { await TVBridge.routeUrl('dvb://card0/sid=101'); return { threw:false }; }
    catch(e){ return { threw:true, msg:String(e.message).slice(0,110) }; }
  })()`);

  out.hls = await evalJs(`(async()=>{
    const KEY='tv-liv…e-v1';
    // 直接取内置示例源（不依赖 localStorage，避免受上一步导入影响）
    const list = (window.TV_SAMPLE_SOURCE ? TV_SAMPLE_SOURCE.channels : []);
    const apple = list.find(c=>/bipbop_4x3_variant/.test(c.url)) || list.find(c=>/apple|bipbop/i.test(c.url));
    if(!apple) return { skipped:'未找到示例流' };
    const btn=document.getElementById('btnImport'); if(!btn.classList.contains('hidden')) document.getElementById('btnCloseImport').click();
    TVPlayer.play(Object.assign({srcId:'sample-demo'},apple));
    const seen=[];
    await new Promise(res=>{
      const h=(st,d)=>{ seen.push(st + (d&&d.engine?(':'+d.engine):'') + (d&&d.err?('['+String(d.err).slice(0,70)+']'):'')); if(st==='playing'||st==='error') res(); };
      TVPlayer.on(h); setTimeout(res, 20000);
    });
    const v=TVPlayer.videoEl();
    // playing 只代表清单解析完成，这里再轮询真实出画面（readyState>=2 且尺寸>0）
    let frames = null;
    for (let i=0; i<40; i++) {
      if (v && v.readyState >= 2 && v.videoWidth > 0) {
        frames = { t: v.currentTime.toFixed(2), w: v.videoWidth, h: v.videoHeight, rs: v.readyState, buffered: v.buffered.length ? Number(v.buffered.end(v.buffered.length-1)).toFixed(1) : 0 };
        break;
      }
      await new Promise(r=>setTimeout(r,500));
    }
    const st=TVPlayer.state();
    return {
      name: apple.name,
      states: seen.slice(0,8),
      engine: TVPlayer.engineLabel(),
      parsed: !!(st.hls && st.hls.levels),
      frames: frames,
      currentTime: v?Number(v.currentTime.toFixed(2)):null,
      readyState: v?v.readyState:null,
      videoWidth: v?v.videoWidth:0,
      levels: (st.hls && st.hls.levels) ? st.hls.levels.length : 0,
      resLabel: (st.hls && st.hls.levels && st.hls.levels[st.hls.currentLevel>=0?st.hls.currentLevel:0]) ? (st.hls.levels[st.hls.currentLevel>=0?st.hls.currentLevel:0].height+'p') : '-',
      err: st.err || null
    };
  })()`);

  out.tvMode = await evalJs(`(()=>{
    const b=document.getElementById('btnTv'); const before=document.body.classList.contains('tv');
    b.click(); const mid=document.body.classList.contains('tv'); b.click(); const after=document.body.classList.contains('tv');
    const st=JSON.parse(localStorage.getItem('tv-live-player-state-v1')||'{}');
    return { before:before, toggledOn:mid, toggledOff:after, persisted:st.tvMode };
  })()`);

  out.kbd = await evalJs(`(()=>{
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
    const focused=document.querySelectorAll('.focused').length;
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'ContextMenu',bubbles:true}));
    const modalOpen=!document.getElementById('importModal').classList.contains('hidden');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    const modalClosed=document.getElementById('importModal').classList.contains('hidden');
    return { focusedCount:focused, menuOpensImport:modalOpen, backClosesImport:modalClosed };
  })()`);

  out.consoleErr = await evalJs('(()=>String(window.__lastError||"none"))()');

  // 复位：清掉本次验证写入的频道/模式，用户首次打开时仍是干净的示例状态
  out.cleanup = await evalJs(`(()=>{
    TVPlayer.stop();
    localStorage.removeItem('tv-liv…e-v1');
    document.body.classList.remove('tv');
    return 'reset';
  })()`);

  console.log(JSON.stringify(out, null, 1));
  ws.close();
  process.exit(0);
})().catch(e => { console.error('CDP_FAIL ' + e.message); process.exit(2); });
