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
    /* 带 probe:true 的是「探测结论」而不是「调用失败」：ok:false 表示这条源不可达，
       里面的 status 必须原样交给 TVHealth.classify 判定（404→失效、403→异常、证书→无法判定）。
       早期一律 reject，导致状态码在桥里被丢掉，所有源都变成同一句“异常”。 */
    if (r && r.ok === false && r.message && !r.probe) p.reject(new Error(r.message));
    else p.resolve(r || {});
  }

  /* 核心调用：Promise 化。默认 30 秒超时，可按调用传 timeoutMs（识别/翻译等本地大模型要上百秒） */
  async function call(name, payload, timeoutMs) {
    const h = host();
    if (!h) throw new Error('NO_HOST');
    const key = 'k' + (++seq);
    const ms = Math.max(1000, Number(timeoutMs) || 30000);
    return await new Promise((resolve, reject) => {
      pending[key] = { resolve: resolve, reject: reject };
      setTimeout(() => {
        if (pending[key]) {
          delete pending[key];
          reject(new Error('宿主调用超时：' + name + '（' + Math.round(ms / 1000) + ' 秒）'));
        }
      }, ms);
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

  /* 平台判定与解码能力边界（模块作用域，供 routeUrl 内部调用）：
   * hls.js 只认 .m3u8；HTML5 video 仅 mp4/webm/ogg 等少数封装。
   * IPTV 聚合源(如 Guovin/iptv-api)绝大多数是 .ts/.flv/.mkv/.mpd 直链或 rtsp/udp 组播，
   * 内置引擎无能为力，故安卓交 Media3 原生接管、Windows 交外部播放器。 */
  function isAndroidHost() { const h = host(); return !!h && h.platformName && h.platformName() === 'android-tv'; }
  function isWindowsHost() { const h = host(); return !!h && h.platformName && h.platformName() === 'windows-webview2'; }
  /* Windows 宿主在本机起了取流代理 http://127.0.0.1:端口/__proxy?u=…
     （页面是 https，明文 http 源会被当混合内容拦死，只能由宿主代取）。
     纯浏览器打开、以及安卓宿主都没有这个通道，返回空串。 */
  function proxyBaseUrl() {
    try {
      const h = host();
      if (!h || !h.proxyPort) return '';
      const p = Number(hostStr(h.proxyPort));
      if (!p || p < 1) return '';
      return 'http://127.0.0.1:' + p + '/__proxy?u=';
    } catch (e) { return ''; }
  }
  function canProxy() { return !!proxyBaseUrl(); }
  function needsNativePlayer(url) {
    const u = String(url || '').split('?')[0].split('#')[0].toLowerCase();
    return /\.(ts|m2ts|mpegts|flv|mkv|mpd|m4v|mov|avi|wmv|3gp)(\?|#|$)/i.test(u);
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

    /* 是否具备「宿主取流代理」通道（Windows 专有，见 proxyBaseUrl 注释） */
    canProxy() { return canProxy(); },
    proxyBase() { return proxyBaseUrl(); },

    /* 当前内置播放器(hls.js + HTML5 video)能力边界：
     * hls.js 只认 .m3u8；HTML5 video 只认 mp4/webm/ogg 等少数封装。
     * IPTV 聚合源(如 Guovin/iptv-api)里绝大多数是 .ts/.flv/.mkv/.mpd 直链或 rtsp/udp 组播，
     * 这些内置引擎都无能为力。故按平台分流：安卓交给 Media3 原生接管，Windows 交给外部播放器。 */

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
      // 非 HLS 媒体：HTML5 video 仅能播 mp4/webm/ogg；IPTV 常见的 .ts/.flv/.mkv/.mpd 直链
      // 需原生(Media3)或外部播放器(VLC/MPV/PotPlayer)才能解码。
      if (needsNativePlayer(url)) {
        if (isAndroidHost()) return { mode: 'native', url: url, scheme: scheme, reason: 'Media3' };
        if (isWindowsHost()) return { mode: 'external', url: url, scheme: scheme, reason: 'external' };
      }
      return { mode: 'file', url: url, scheme: scheme };
    },

    /* 拉取远程清单：宿主原生通道优先（不受同源限制），网页 fetch 兜底。
     * 返回值始终是清单正文文本（与旧调用方兼容）。
     * opts.timeoutMs 统一按毫秒传入，内部换算成秒交给宿主（payload.timeoutSec）
     */
    async fetchPlaylist(url, opts) {
      const o = opts || {};
      const ms = Math.max(3000, o.timeoutMs || 20000);
      if (host()) {
        try {
          const r = await call('fetchPlaylist', { url: url, timeoutSec: Math.max(3, Math.round(ms / 1000)) });
          if (r && typeof r.text === 'string' && r.text.length) return r.text;
          if (r && r.message) throw new Error(r.message);
        } catch (e) {
          if (String(e.message).indexOf('NO_HOST') === 0) { /* 降级到网页 fetch */ } else throw e;
        }
      }
      const ac = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ac ? setTimeout(() => { try { ac.abort(); } catch (e) { } }, Math.max(1500, o.timeoutMs || 15000)) : null;
      let resp;
      try {
        resp = await fetch(url, { cache: 'no-store', signal: ac ? ac.signal : undefined });
      } catch (e) {
        const msg = String(e && e.message || e);
        throw new Error(/abort/i.test(msg) ? '请求超时' : (e && e.message || '请求失败'));
      } finally { if (timer) clearTimeout(timer); }
      if (!resp.ok) throw new Error('HTTP ' + resp.status + ' ' + resp.statusText + '（浏览器同源限制下可能失败，建议在 exe/宿主内使用）');
      return await resp.text();
    },

    /* 可达性探测：只确认地址是否活着，不下载整个清单正文。
     * 宿主通道走原生 HEAD / 流式首块；无宿主时用网页 HEAD（被禁则回退 GET，不解析正文）。
     * 统一返回 {ok, status, bytes, note}
     */
    async probeUrl(url, timeoutSec) {
      if (host()) {
        try {
          const r = await call('probePlaylist', { url: url, timeoutSec: timeoutSec || 8 });
          /* message 与 note 同时给出：TVHealth.classify 按 message 分类，老调用方读 note */
          if (r && r.probe) return { ok: !!r.ok, status: r.status || 0, bytes: r.bytes || 0, note: r.message || '', message: r.message || '' };
          if (r && r.message) return { ok: false, status: 0, bytes: 0, note: r.message, message: r.message };
        } catch (e) {
          if (String(e.message).indexOf('NO_HOST') !== 0) {
            const m = String(e && e.message || e);
            return { ok: false, status: 0, bytes: 0, note: m, message: m };
          }
        }
      }
      const sec = Math.max(2, timeoutSec || 8);
      const ac = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ac ? setTimeout(() => { try { ac.abort(); } catch (e) { } }, sec * 1000) : null;
      try {
        let resp;
        try {
          resp = await fetch(url, { cache: 'no-store', method: 'HEAD', signal: ac ? ac.signal : undefined });
        } catch (e) {
          // 部分服务器禁 HEAD：回退 GET，仅确认可达，不读取正文
          resp = await fetch(url, { cache: 'no-store', signal: ac ? ac.signal : undefined });
        }
        return { ok: resp.ok, status: resp.status, bytes: 0, note: resp.ok ? '' : ('HTTP ' + resp.status) };
      } catch (e) {
        const msg = String(e && e.message || e);
        return { ok: false, status: 0, bytes: 0, note: /abort/i.test(msg) ? '请求超时' : msg };
      } finally { if (timer) clearTimeout(timer); }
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

    /* 对外暴露的通用宿主调用（二次开发可直接 TVBridge.call('yourMethod', {...}, 超时毫秒)） */
    call(name, payload, timeoutMs) { return call(name, payload, timeoutMs); },

    /* Windows 端外部播放器(VLC/MPV/PotPlayer)路径：留空则宿主自动探测 */
    getExternalPlayer() { try { return localStorage.getItem('tv_ext_player') || ''; } catch (e) { return ''; } },
    setExternalPlayer(p) { try { if (p) localStorage.setItem('tv_ext_player', p); else localStorage.removeItem('tv_ext_player'); } catch (e) { } },

    isHostPresent: present
  };

  // 宿主注入完成后回调（Windows 注入脚本、安卓 onPageFinished 都会触发）
  window.__tvHostReady = function () { if (api._readyCb) api._readyCb(api.probe()); };
  api.onReady = function (cb) { api._readyCb = cb; if (present()) cb(api.probe()); };

  return api;
})();
