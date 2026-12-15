/* SECTION: bridge
 * 宿主桥接层：Windows(WebView2) 与 安卓(Media3) 在这里注入原生能力。
 * 网页单独运行时 window.NativeHost 不存在，全部方法自动降级为浏览器实现。
 *
 * 统一消息约定（两端宿主必须一致）：
 *   JS → 宿主：NativeHost.invoke(name, payloadJson, key)
 *   宿主 → JS：window.__tvResolve(key, resultJson)  或  window.__tvResolveB64(keyB64, resultB64)
 *   宿主按键转发：window.TVBridge.hostKey('up'|'down'|'ok'|'back'|'menu'|'next'|'prev'|'playpause')
 *
 * 预留的卫星/IPTV 接入点（在宿主侧实现即自动生效）：
 *   playDvb(url)   → 卫星接收卡 / TS 解扰（dvb://）
 *   playIptv(url)  → IPTV 组播（iptv:// / rtp://）
 *   playRtsp(url)  → RTSP 拉流（安卓已接 Media3，Windows 待接 ffmpeg）
 */
window.TVBridge = (function () {
  'use strict';

  const host = () => (window.NativeHost && typeof window.NativeHost.invoke === 'function') ? window.NativeHost : null;
  const present = () => !!host();

  let seq = 0;
  const pending = {};

  function hostStr(v) { return typeof v === 'function' ? safeCall(v) : v; }
  function safeCall(fn) { try { return fn(); } catch (e) { return null; } }

  function finish(key, raw) {
    const p = pending[key];
    if (!p) return;
    delete pending[key];
    let r = raw;
    if (typeof r === 'string') { try { r = JSON.parse(r); } catch (e) { r = { text: r }; } }
    if (r && r.ok === false && r.message) p.reject(new Error(r.message));
    else p.resolve(r || {});
  }

  /* 核心调用：Promise 化，30 秒超时保护 */
  async function call(name, payload) {
    const h = host();
    if (!h) throw new Error('NO_HOST');
    const key = 'k' + (++seq);
    return await new Promise((resolve, reject) => {
      pending[key] = { resolve: resolve, reject: reject };
      setTimeout(() => {
        if (pending[key]) { delete pending[key]; reject(new Error('宿主调用超时：' + name)); }
      }, 30000);
      try {
        h.invoke(name, JSON.stringify(payload || {}), key);
      } catch (e) { delete pending[key]; reject(e); }
    });
  }

  window.__tvResolve = function (key, result) {
    finish(key, result);
  };
  /* 安卓侧结果经 base64 回传，避免字符串注入 JS 的转义问题 */
  window.__tvResolveB64 = function (k64, r64) {
    finish(b64d(k64), b64d(r64));
  };
  function b64d(s) {
    try {
      const bin = atob(String(s));
      const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      if (typeof TextDecoder === 'function') return new TextDecoder('utf-8').decode(u);
      return decodeURIComponent(escape(bin));
    } catch (e) { return ''; }
  }

  const api = {
    probe() {
      const h = host();
      let canNative = false;
      if (h) {
        try { const v = h.attachPlayer; canNative = !!v && (typeof v === 'function' ? !!safeCall(v) : !!v); } catch (e) { canNative = false; }
      }
      return {
        host: h ? (hostStr(h.platformName) || 'unknown') : null,
        present: !!h,
        nativeVideo: canNative,
        hlsJs: typeof window.Hls === 'function' || typeof window.Hls === 'object',
        mse: typeof window.MediaSource === 'function',
        ua: navigator.userAgent.slice(0, 140)
      };
    },

    platform() {
      const h = host();
      if (h) { const p = hostStr(h.platformName); if (p) return p; }
      const ua = navigator.userAgent;
      if (/Android/i.test(ua)) return /Television|GoogleTV|ATV|BRAVIA|Android TV/i.test(ua) ? 'android-tv' : 'android';
      if (/Windows NT/i.test(ua)) return /WebView2|Edge\//i.test(ua) ? 'windows' : 'browser-win';
      return 'browser';
    },

    /* 特殊协议路由：dvb:// iptv:// rtp:// rtsp:// rtmp:// */
    async routeUrl(url) {
      const scheme = TVParser.schemeOf(url);
      const nativeFn = { dvb: 'playDvb', iptv: 'playIptv', rtp: 'playIptv', rtsp: 'playRtsp', rtmp: 'playRtsp', rtmps: 'playRtsp' }[scheme];
      if (nativeFn) {
        if (!host()) throw new Error(
          (scheme === 'dvb' ? '卫星接收卡（dvb://）' : (scheme === 'iptv' || scheme === 'rtp') ? 'IPTV 组播（iptv://）' : scheme.toUpperCase() + ' 拉流') +
          ' 需要原生宿主实现 ' + nativeFn + '()。请在 Windows/安卓宿主中运行，或改用 http(s) 的 HLS 地址。'
        );
        const r = await call(nativeFn, { url: url, scheme: scheme });
        if (r && r.handled) return { mode: 'native', url: r.url || url, scheme: scheme, info: r };
        if (r && r.url) return { mode: 'hls', url: r.url, scheme: scheme };
        throw new Error((r && r.message) || (nativeFn + ' 未处理该地址（接口已预留，等待对接具体设备）'));
      }
      if (TVParser.isHlsUrl(url)) return { mode: 'hls', url: url, scheme: scheme };
      return { mode: 'file', url: url, scheme: scheme };
    },

    /* 拉取远程清单：宿主原生通道优先（不受同源限制），网页 fetch 兜底 */
    async fetchPlaylist(url) {
      if (host()) {
        try {
          const r = await call('fetchPlaylist', { url: url });
          if (r && typeof r.text === 'string' && r.text.length) return r.text;
          if (r && r.message) throw new Error(r.message);
        } catch (e) {
          if (String(e.message).indexOf('NO_HOST') === 0) { /* 降级 */ } else throw e;
        }
      }
      const resp = await fetch(url, { cache: 'no-store' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status + ' ' + resp.statusText + '（浏览器同源限制下可能失败，建议在 exe/宿主内使用）');
      return await resp.text();
    },

    /* 文件读取：宿主返回 {name,text}；返回 null 表示由 UI 走网页 <input type=file> */
    async openFile() {
      if (!host()) return null;
      try {
        const r = await call('openFile', {});
        if (r && typeof r.text === 'string' && r.text.length) return { name: r.name || 'playlist', text: r.text };
        if (r && (r.cancelled || r.fallback)) return r.fallback ? { message: r.message } : null;
        if (r && r.message) return { message: r.message };
      } catch (e) { /* 降级到网页选择 */ }
      return null;
    },

    async saveFile(text, name) {
      if (!host()) return false;
      try { const r = await call('saveFile', { text: text, name: name }); return !!(r && r.ok); }
      catch (e) { return false; }
    },

    /* 原生播放器接管（安卓 Media3 已实现；Windows 默认走 WebView2 内置解码） */
    async attachNativePlayer(url) {
      if (!host()) throw new Error('当前无宿主，无法原生接管');
      return await call('attachPlayer', { url: url });
    },
    async detachNativePlayer() {
      if (!host()) return;
      try { await call('detachPlayer', {}); } catch (e) { /* 忽略 */ }
    },
    canNative() { return this.probe().nativeVideo; },

    setVolume(v) { if (host()) { call('setVolume', { value: v }).catch(() => { }); } },
    async wakeLock(on) {
      try {
        if (on && navigator.wakeLock) { if (!api._wl) api._wl = await navigator.wakeLock.request('screen'); return true; }
        if (!on && api._wl) { api._wl.release(); api._wl = null; }
      } catch (e) { return false; }
      return false;
    },

    onKey(fn) { api._keyHandler = fn; },
    hostKey(code) { if (api._keyHandler) api._keyHandler(code); },

    /* 对外暴露的通用宿主调用（二次开发可直接 TVBridge.call('yourMethod', {...})） */
    call(name, payload) { return call(name, payload); },

    isHostPresent: present
  };

  // 宿主注入完成后回调（Windows 注入脚本、安卓 onPageFinished 都会触发）
  window.__tvHostReady = function () { if (api._readyCb) api._readyCb(api.probe()); };
  api.onReady = function (cb) { api._readyCb = cb; if (present()) cb(api.probe()); };

  return api;
})();
