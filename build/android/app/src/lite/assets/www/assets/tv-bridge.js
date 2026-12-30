function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var e, t, r = "function" == typeof Symbol ? Symbol : {}, n = r.iterator || "@@iterator", o = r.toStringTag || "@@toStringTag"; function i(r, n, o, i) { var c = n && n.prototype instanceof Generator ? n : Generator, u = Object.create(c.prototype); return _regeneratorDefine2(u, "_invoke", function (r, n, o) { var i, c, u, f = 0, p = o || [], y = !1, G = { p: 0, n: 0, v: e, a: d, f: d.bind(e, 4), d: function d(t, r) { return i = t, c = 0, u = e, G.n = r, a; } }; function d(r, n) { for (c = r, u = n, t = 0; !y && f && !o && t < p.length; t++) { var o, i = p[t], d = G.p, l = i[2]; r > 3 ? (o = l === n) && (u = i[(c = i[4]) ? 5 : (c = 3, 3)], i[4] = i[5] = e) : i[0] <= d && ((o = r < 2 && d < i[1]) ? (c = 0, G.v = n, G.n = i[1]) : d < l && (o = r < 3 || i[0] > n || n > l) && (i[4] = r, i[5] = n, G.n = l, c = 0)); } if (o || r > 1) return a; throw y = !0, n; } return function (o, p, l) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && d(p, l), c = p, u = l; (t = c < 2 ? e : u) || !y;) { i || (c ? (c > 1 && (G.n = c < 3 ? -1 : u), d(c, u)) : G.v = u); try { if (f = 2, i) { if (c || (o = "next"), t = i[o]) { if (!(t = t.call(i, u))) throw TypeError("iterator result is not an object"); if (!t.done) return t; u = t.value, c < 2 && (c = 0); } else 1 === c && (t = i.return) && t.call(i), c < 2 && (u = TypeError("The iterator does not provide a '" + o + "' method"), c = 1); i = e; } else if ((t = (y = G.n < 0) ? u : r.call(n, G)) !== a) break; } catch (t) { i = e, c = 1, u = t; } finally { f = 1; } } return { value: t, done: y }; }; }(r, o, i), !0), u; } var a = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} t = Object.getPrototypeOf; var c = [][n] ? t(t([][n]())) : (_regeneratorDefine2(t = {}, n, function () { return this; }), t), u = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(c); function f(e) { return Object.setPrototypeOf ? Object.setPrototypeOf(e, GeneratorFunctionPrototype) : (e.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(e, o, "GeneratorFunction")), e.prototype = Object.create(u), e; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(u, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, o, "GeneratorFunction"), _regeneratorDefine2(u), _regeneratorDefine2(u, o, "Generator"), _regeneratorDefine2(u, n, function () { return this; }), _regeneratorDefine2(u, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: f }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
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
window.TVBridge = function () {
  'use strict';

  var host = function host() {
    return window.NativeHost && typeof window.NativeHost.invoke === 'function' ? window.NativeHost : null;
  };
  var present = function present() {
    return !!host();
  };
  var seq = 0;
  var pending = {};
  function hostStr(v) {
    return typeof v === 'function' ? safeCall(v) : v;
  }
  function safeCall(fn) {
    try {
      return fn();
    } catch (e) {
      return null;
    }
  }
  function finish(key, raw) {
    var p = pending[key];
    if (!p) return;
    delete pending[key];
    var r = raw;
    if (typeof r === 'string') {
      try {
        r = JSON.parse(r);
      } catch (e) {
        r = {
          text: r
        };
      }
    }
    /* 带 probe:true 的是「探测结论」而不是「调用失败」：ok:false 表示这条源不可达，
       里面的 status 必须原样交给 TVHealth.classify 判定（404→失效、403→异常、证书→无法判定）。
       早期一律 reject，导致状态码在桥里被丢掉，所有源都变成同一句“异常”。 */
    if (r && r.ok === false && r.message && !r.probe) p.reject(new Error(r.message));else p.resolve(r || {});
  }

  /* 核心调用：Promise 化。默认 30 秒超时，可按调用传 timeoutMs（识别/翻译等本地大模型要上百秒） */
  function _call2(_x, _x2, _x3) {
    return _call.apply(this, arguments);
  }
  function _call() {
    _call = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee9(name, payload, timeoutMs) {
      var h, key, ms;
      return _regenerator().w(function (_context9) {
        while (1) switch (_context9.n) {
          case 0:
            h = host();
            if (h) {
              _context9.n = 1;
              break;
            }
            throw new Error('NO_HOST');
          case 1:
            key = 'k' + ++seq;
            ms = Math.max(1000, Number(timeoutMs) || 30000);
            _context9.n = 2;
            return new Promise(function (resolve, reject) {
              pending[key] = {
                resolve: resolve,
                reject: reject
              };
              setTimeout(function () {
                if (pending[key]) {
                  delete pending[key];
                  reject(new Error('宿主调用超时：' + name + '（' + Math.round(ms / 1000) + ' 秒）'));
                }
              }, ms);
              try {
                h.invoke(name, JSON.stringify(payload || {}), key);
              } catch (e) {
                delete pending[key];
                reject(e);
              }
            });
          case 2:
            return _context9.a(2, _context9.v);
        }
      }, _callee9);
    }));
    return _call.apply(this, arguments);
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
      var bin = atob(String(s));
      var u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      if (typeof TextDecoder === 'function') return new TextDecoder('utf-8').decode(u);
      return decodeURIComponent(escape(bin));
    } catch (e) {
      return '';
    }
  }

  /* 平台判定与解码能力边界（模块作用域，供 routeUrl 内部调用）：
   * hls.js 只认 .m3u8；HTML5 video 仅 mp4/webm/ogg 等少数封装。
   * IPTV 聚合源(如 Guovin/iptv-api)绝大多数是 .ts/.flv/.mkv/.mpd 直链或 rtsp/udp 组播，
   * 内置引擎无能为力，故安卓交 Media3 原生接管、Windows 交外部播放器。 */
  function isAndroidHost() {
    var h = host();
    return !!h && h.platformName && h.platformName() === 'android-tv';
  }
  function isWindowsHost() {
    var h = host();
    return !!h && h.platformName && h.platformName() === 'windows-webview2';
  }
  /* Windows 宿主在本机起了取流代理 http://127.0.0.1:端口/__proxy?u=…
     （页面是 https，明文 http 源会被当混合内容拦死，只能由宿主代取）。
     纯浏览器打开、以及安卓宿主都没有这个通道，返回空串。 */
  function proxyBaseUrl() {
    try {
      var h = host();
      if (!h || !h.proxyPort) return '';
      var p = Number(hostStr(h.proxyPort));
      if (!p || p < 1) return '';
      return 'http://127.0.0.1:' + p + '/__proxy?u=';
    } catch (e) {
      return '';
    }
  }
  function _canProxy() {
    return !!proxyBaseUrl();
  }
  function needsNativePlayer(url) {
    var u = String(url || '').split('?')[0].split('#')[0].toLowerCase();
    return /\.(ts|m2ts|mpegts|flv|mkv|mpd|m4v|mov|avi|wmv|3gp)(\?|#|$)/i.test(u);
  }
  var api = {
    probe: function probe() {
      var h = host();
      var canNative = false;
      if (h) {
        try {
          var v = h.attachPlayer;
          canNative = !!v && (typeof v === 'function' ? !!safeCall(v) : !!v);
        } catch (e) {
          canNative = false;
        }
      }
      return {
        host: h ? hostStr(h.platformName) || 'unknown' : null,
        present: !!h,
        nativeVideo: canNative,
        hlsJs: typeof window.Hls === 'function' || _typeof(window.Hls) === 'object',
        mse: typeof window.MediaSource === 'function',
        ua: navigator.userAgent.slice(0, 140)
      };
    },
    platform: function platform() {
      var h = host();
      if (h) {
        var p = hostStr(h.platformName);
        if (p) return p;
      }
      var ua = navigator.userAgent;
      if (/Android/i.test(ua)) return /Television|GoogleTV|ATV|BRAVIA|Android TV/i.test(ua) ? 'android-tv' : 'android';
      if (/Windows NT/i.test(ua)) return /WebView2|Edge\//i.test(ua) ? 'windows' : 'browser-win';
      return 'browser';
    },
    /* 是否具备「宿主取流代理」通道（Windows 专有，见 proxyBaseUrl 注释） */canProxy: function canProxy() {
      return _canProxy();
    },
    proxyBase: function proxyBase() {
      return proxyBaseUrl();
    },
    /* 当前内置播放器(hls.js + HTML5 video)能力边界：
     * hls.js 只认 .m3u8；HTML5 video 只认 mp4/webm/ogg 等少数封装。
     * IPTV 聚合源(如 Guovin/iptv-api)里绝大多数是 .ts/.flv/.mkv/.mpd 直链或 rtsp/udp 组播，
     * 这些内置引擎都无能为力。故按平台分流：安卓交给 Media3 原生接管，Windows 交给外部播放器。 */
    /* 特殊协议路由：dvb:// iptv:// rtp:// rtsp:// rtmp:// */
    routeUrl: function routeUrl(url) {
      return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee() {
        var scheme, nativeFn, r;
        return _regenerator().w(function (_context) {
          while (1) switch (_context.n) {
            case 0:
              scheme = TVParser.schemeOf(url);
              nativeFn = {
                dvb: 'playDvb',
                iptv: 'playIptv',
                rtp: 'playIptv',
                rtsp: 'playRtsp',
                rtmp: 'playRtsp',
                rtmps: 'playRtsp'
              }[scheme];
              if (!nativeFn) {
                _context.n = 5;
                break;
              }
              if (host()) {
                _context.n = 1;
                break;
              }
              throw new Error((scheme === 'dvb' ? '卫星接收卡（dvb://）' : scheme === 'iptv' || scheme === 'rtp' ? 'IPTV 组播（iptv://）' : scheme.toUpperCase() + ' 拉流') + ' 需要原生宿主实现 ' + nativeFn + '()。请在 Windows/安卓宿主中运行，或改用 http(s) 的 HLS 地址。');
            case 1:
              _context.n = 2;
              return _call2(nativeFn, {
                url: url,
                scheme: scheme
              });
            case 2:
              r = _context.v;
              if (!(r && r.handled)) {
                _context.n = 3;
                break;
              }
              return _context.a(2, {
                mode: 'native',
                url: r.url || url,
                scheme: scheme,
                info: r
              });
            case 3:
              if (!(r && r.url)) {
                _context.n = 4;
                break;
              }
              return _context.a(2, {
                mode: 'hls',
                url: r.url,
                scheme: scheme
              });
            case 4:
              throw new Error(r && r.message || nativeFn + ' 未处理该地址（接口已预留，等待对接具体设备）');
            case 5:
              if (!TVParser.isHlsUrl(url)) {
                _context.n = 6;
                break;
              }
              return _context.a(2, {
                mode: 'hls',
                url: url,
                scheme: scheme
              });
            case 6:
              if (!needsNativePlayer(url)) {
                _context.n = 8;
                break;
              }
              if (!isAndroidHost()) {
                _context.n = 7;
                break;
              }
              return _context.a(2, {
                mode: 'native',
                url: url,
                scheme: scheme,
                reason: 'Media3'
              });
            case 7:
              if (!isWindowsHost()) {
                _context.n = 8;
                break;
              }
              return _context.a(2, {
                mode: 'external',
                url: url,
                scheme: scheme,
                reason: 'external'
              });
            case 8:
              return _context.a(2, {
                mode: 'file',
                url: url,
                scheme: scheme
              });
          }
        }, _callee);
      }))();
    },
    /* 拉取远程清单：宿主原生通道优先（不受同源限制），网页 fetch 兜底。
     * 返回值始终是清单正文文本（与旧调用方兼容）。
     * opts.timeoutMs 统一按毫秒传入，内部换算成秒交给宿主（payload.timeoutSec）
     */
    fetchPlaylist: function fetchPlaylist(url, opts) {
      return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2() {
        var o, ms, r, ac, timer, resp, msg, _t, _t2;
        return _regenerator().w(function (_context2) {
          while (1) switch (_context2.p = _context2.n) {
            case 0:
              o = opts || {};
              ms = Math.max(3000, o.timeoutMs || 20000);
              if (!host()) {
                _context2.n = 7;
                break;
              }
              _context2.p = 1;
              _context2.n = 2;
              return _call2('fetchPlaylist', {
                url: url,
                timeoutSec: Math.max(3, Math.round(ms / 1000))
              });
            case 2:
              r = _context2.v;
              if (!(r && typeof r.text === 'string' && r.text.length)) {
                _context2.n = 3;
                break;
              }
              return _context2.a(2, r.text);
            case 3:
              if (!(r && r.message)) {
                _context2.n = 4;
                break;
              }
              throw new Error(r.message);
            case 4:
              _context2.n = 7;
              break;
            case 5:
              _context2.p = 5;
              _t = _context2.v;
              if (!(String(_t.message).indexOf('NO_HOST') === 0)) {
                _context2.n = 6;
                break;
              }
              _context2.n = 7;
              break;
            case 6:
              throw _t;
            case 7:
              ac = typeof AbortController === 'function' ? new AbortController() : null;
              timer = ac ? setTimeout(function () {
                try {
                  ac.abort();
                } catch (e) {}
              }, Math.max(1500, o.timeoutMs || 15000)) : null;
              _context2.p = 8;
              _context2.n = 9;
              return fetch(url, {
                cache: 'no-store',
                signal: ac ? ac.signal : undefined
              });
            case 9:
              resp = _context2.v;
              _context2.n = 11;
              break;
            case 10:
              _context2.p = 10;
              _t2 = _context2.v;
              msg = String(_t2 && _t2.message || _t2);
              throw new Error(/abort/i.test(msg) ? '请求超时' : _t2 && _t2.message || '请求失败');
            case 11:
              _context2.p = 11;
              if (timer) clearTimeout(timer);
              return _context2.f(11);
            case 12:
              if (resp.ok) {
                _context2.n = 13;
                break;
              }
              throw new Error('HTTP ' + resp.status + ' ' + resp.statusText + '（浏览器同源限制下可能失败，建议在 exe/宿主内使用）');
            case 13:
              _context2.n = 14;
              return resp.text();
            case 14:
              return _context2.a(2, _context2.v);
          }
        }, _callee2, null, [[8, 10, 11, 12], [1, 5]]);
      }))();
    },
    /* 可达性探测：只确认地址是否活着，不下载整个清单正文。
     * 宿主通道走原生 HEAD / 流式首块；无宿主时用网页 HEAD（被禁则回退 GET，不解析正文）。
     * 统一返回 {ok, status, bytes, note}
     */
    probeUrl: function probeUrl(url, timeoutSec) {
      return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3() {
        var r, m, sec, ac, timer, resp, msg, _t3, _t4, _t5;
        return _regenerator().w(function (_context3) {
          while (1) switch (_context3.p = _context3.n) {
            case 0:
              if (!host()) {
                _context3.n = 6;
                break;
              }
              _context3.p = 1;
              _context3.n = 2;
              return _call2('probePlaylist', {
                url: url,
                timeoutSec: timeoutSec || 8
              });
            case 2:
              r = _context3.v;
              if (!(r && r.probe)) {
                _context3.n = 3;
                break;
              }
              return _context3.a(2, {
                ok: !!r.ok,
                status: r.status || 0,
                bytes: r.bytes || 0,
                note: r.message || '',
                message: r.message || ''
              });
            case 3:
              if (!(r && r.message)) {
                _context3.n = 4;
                break;
              }
              return _context3.a(2, {
                ok: false,
                status: 0,
                bytes: 0,
                note: r.message,
                message: r.message
              });
            case 4:
              _context3.n = 6;
              break;
            case 5:
              _context3.p = 5;
              _t3 = _context3.v;
              if (!(String(_t3.message).indexOf('NO_HOST') !== 0)) {
                _context3.n = 6;
                break;
              }
              m = String(_t3 && _t3.message || _t3);
              return _context3.a(2, {
                ok: false,
                status: 0,
                bytes: 0,
                note: m,
                message: m
              });
            case 6:
              sec = Math.max(2, timeoutSec || 8);
              ac = typeof AbortController === 'function' ? new AbortController() : null;
              timer = ac ? setTimeout(function () {
                try {
                  ac.abort();
                } catch (e) {}
              }, sec * 1000) : null;
              _context3.p = 7;
              _context3.p = 8;
              _context3.n = 9;
              return fetch(url, {
                cache: 'no-store',
                method: 'HEAD',
                signal: ac ? ac.signal : undefined
              });
            case 9:
              resp = _context3.v;
              _context3.n = 12;
              break;
            case 10:
              _context3.p = 10;
              _t4 = _context3.v;
              _context3.n = 11;
              return fetch(url, {
                cache: 'no-store',
                signal: ac ? ac.signal : undefined
              });
            case 11:
              resp = _context3.v;
            case 12:
              return _context3.a(2, {
                ok: resp.ok,
                status: resp.status,
                bytes: 0,
                note: resp.ok ? '' : 'HTTP ' + resp.status
              });
            case 13:
              _context3.p = 13;
              _t5 = _context3.v;
              msg = String(_t5 && _t5.message || _t5);
              return _context3.a(2, {
                ok: false,
                status: 0,
                bytes: 0,
                note: /abort/i.test(msg) ? '请求超时' : msg
              });
            case 14:
              _context3.p = 14;
              if (timer) clearTimeout(timer);
              return _context3.f(14);
            case 15:
              return _context3.a(2);
          }
        }, _callee3, null, [[8, 10], [7, 13, 14, 15], [1, 5]]);
      }))();
    },
    /* 文件读取：宿主返回 {name,text}；返回 null 表示由 UI 走网页 <input type=file> */openFile: function openFile() {
      return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee4() {
        var r, _t6;
        return _regenerator().w(function (_context4) {
          while (1) switch (_context4.p = _context4.n) {
            case 0:
              if (host()) {
                _context4.n = 1;
                break;
              }
              return _context4.a(2, null);
            case 1:
              _context4.p = 1;
              _context4.n = 2;
              return _call2('openFile', {});
            case 2:
              r = _context4.v;
              if (!(r && typeof r.text === 'string' && r.text.length)) {
                _context4.n = 3;
                break;
              }
              return _context4.a(2, {
                name: r.name || 'playlist',
                text: r.text
              });
            case 3:
              if (!(r && (r.cancelled || r.fallback))) {
                _context4.n = 4;
                break;
              }
              return _context4.a(2, r.fallback ? {
                message: r.message
              } : null);
            case 4:
              if (!(r && r.message)) {
                _context4.n = 5;
                break;
              }
              return _context4.a(2, {
                message: r.message
              });
            case 5:
              _context4.n = 7;
              break;
            case 6:
              _context4.p = 6;
              _t6 = _context4.v;
            case 7:
              return _context4.a(2, null);
          }
        }, _callee4, null, [[1, 6]]);
      }))();
    },
    saveFile: function saveFile(text, name) {
      return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee5() {
        var r, _t7;
        return _regenerator().w(function (_context5) {
          while (1) switch (_context5.p = _context5.n) {
            case 0:
              if (host()) {
                _context5.n = 1;
                break;
              }
              return _context5.a(2, false);
            case 1:
              _context5.p = 1;
              _context5.n = 2;
              return _call2('saveFile', {
                text: text,
                name: name
              });
            case 2:
              r = _context5.v;
              return _context5.a(2, !!(r && r.ok));
            case 3:
              _context5.p = 3;
              _t7 = _context5.v;
              return _context5.a(2, false);
          }
        }, _callee5, null, [[1, 3]]);
      }))();
    },
    /* 原生播放器接管（安卓 Media3 已实现；Windows 默认走 WebView2 内置解码） */attachNativePlayer: function attachNativePlayer(url) {
      return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee6() {
        return _regenerator().w(function (_context6) {
          while (1) switch (_context6.n) {
            case 0:
              if (host()) {
                _context6.n = 1;
                break;
              }
              throw new Error('当前无宿主，无法原生接管');
            case 1:
              _context6.n = 2;
              return _call2('attachPlayer', {
                url: url
              });
            case 2:
              return _context6.a(2, _context6.v);
          }
        }, _callee6);
      }))();
    },
    detachNativePlayer: function detachNativePlayer() {
      return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee7() {
        var _t8;
        return _regenerator().w(function (_context7) {
          while (1) switch (_context7.p = _context7.n) {
            case 0:
              if (host()) {
                _context7.n = 1;
                break;
              }
              return _context7.a(2);
            case 1:
              _context7.p = 1;
              _context7.n = 2;
              return _call2('detachPlayer', {});
            case 2:
              _context7.n = 4;
              break;
            case 3:
              _context7.p = 3;
              _t8 = _context7.v;
            case 4:
              return _context7.a(2);
          }
        }, _callee7, null, [[1, 3]]);
      }))();
    },
    canNative: function canNative() {
      return this.probe().nativeVideo;
    },
    setVolume: function setVolume(v) {
      if (host()) {
        _call2('setVolume', {
          value: v
        }).catch(function () {});
      }
    },
    wakeLock: function wakeLock(on) {
      return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee8() {
        var _t9, _t0;
        return _regenerator().w(function (_context8) {
          while (1) switch (_context8.p = _context8.n) {
            case 0:
              _context8.p = 0;
              if (!(on && navigator.wakeLock)) {
                _context8.n = 3;
                break;
              }
              if (api._wl) {
                _context8.n = 2;
                break;
              }
              _t9 = api;
              _context8.n = 1;
              return navigator.wakeLock.request('screen');
            case 1:
              _t9._wl = _context8.v;
            case 2:
              return _context8.a(2, true);
            case 3:
              if (!on && api._wl) {
                api._wl.release();
                api._wl = null;
              }
              _context8.n = 5;
              break;
            case 4:
              _context8.p = 4;
              _t0 = _context8.v;
              return _context8.a(2, false);
            case 5:
              return _context8.a(2, false);
          }
        }, _callee8, null, [[0, 4]]);
      }))();
    },
    onKey: function onKey(fn) {
      api._keyHandler = fn;
    },
    hostKey: function hostKey(code) {
      if (api._keyHandler) api._keyHandler(code);
    },
    /* 对外暴露的通用宿主调用（二次开发可直接 TVBridge.call('yourMethod', {...}, 超时毫秒)） */call: function call(name, payload, timeoutMs) {
      return _call2(name, payload, timeoutMs);
    },
    /* Windows 端外部播放器(VLC/MPV/PotPlayer)路径：留空则宿主自动探测 */getExternalPlayer: function getExternalPlayer() {
      try {
        return localStorage.getItem('tv_ext_player') || '';
      } catch (e) {
        return '';
      }
    },
    setExternalPlayer: function setExternalPlayer(p) {
      try {
        if (p) localStorage.setItem('tv_ext_player', p);else localStorage.removeItem('tv_ext_player');
      } catch (e) {}
    },
    isHostPresent: present
  };

  // 宿主注入完成后回调（Windows 注入脚本、安卓 onPageFinished 都会触发）
  window.__tvHostReady = function () {
    if (api._readyCb) api._readyCb(api.probe());
  };
  api.onReady = function (cb) {
    api._readyCb = cb;
    if (present()) cb(api.probe());
  };
  return api;
}();