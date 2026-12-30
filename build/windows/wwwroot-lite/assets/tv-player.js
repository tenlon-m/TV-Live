function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var e, t, r = "function" == typeof Symbol ? Symbol : {}, n = r.iterator || "@@iterator", o = r.toStringTag || "@@toStringTag"; function i(r, n, o, i) { var c = n && n.prototype instanceof Generator ? n : Generator, u = Object.create(c.prototype); return _regeneratorDefine2(u, "_invoke", function (r, n, o) { var i, c, u, f = 0, p = o || [], y = !1, G = { p: 0, n: 0, v: e, a: d, f: d.bind(e, 4), d: function d(t, r) { return i = t, c = 0, u = e, G.n = r, a; } }; function d(r, n) { for (c = r, u = n, t = 0; !y && f && !o && t < p.length; t++) { var o, i = p[t], d = G.p, l = i[2]; r > 3 ? (o = l === n) && (u = i[(c = i[4]) ? 5 : (c = 3, 3)], i[4] = i[5] = e) : i[0] <= d && ((o = r < 2 && d < i[1]) ? (c = 0, G.v = n, G.n = i[1]) : d < l && (o = r < 3 || i[0] > n || n > l) && (i[4] = r, i[5] = n, G.n = l, c = 0)); } if (o || r > 1) return a; throw y = !0, n; } return function (o, p, l) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && d(p, l), c = p, u = l; (t = c < 2 ? e : u) || !y;) { i || (c ? (c > 1 && (G.n = c < 3 ? -1 : u), d(c, u)) : G.v = u); try { if (f = 2, i) { if (c || (o = "next"), t = i[o]) { if (!(t = t.call(i, u))) throw TypeError("iterator result is not an object"); if (!t.done) return t; u = t.value, c < 2 && (c = 0); } else 1 === c && (t = i.return) && t.call(i), c < 2 && (u = TypeError("The iterator does not provide a '" + o + "' method"), c = 1); i = e; } else if ((t = (y = G.n < 0) ? u : r.call(n, G)) !== a) break; } catch (t) { i = e, c = 1, u = t; } finally { f = 1; } } return { value: t, done: y }; }; }(r, o, i), !0), u; } var a = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} t = Object.getPrototypeOf; var c = [][n] ? t(t([][n]())) : (_regeneratorDefine2(t = {}, n, function () { return this; }), t), u = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(c); function f(e) { return Object.setPrototypeOf ? Object.setPrototypeOf(e, GeneratorFunctionPrototype) : (e.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(e, o, "GeneratorFunction")), e.prototype = Object.create(u), e; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(u, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, o, "GeneratorFunction"), _regeneratorDefine2(u), _regeneratorDefine2(u, o, "Generator"), _regeneratorDefine2(u, n, function () { return this; }), _regeneratorDefine2(u, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: f }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
/* SECTION: player
 * 播放控制层：把频道地址交给合适的引擎。
 *   引擎1 hls.js（MSE，网页与 Windows 通用，支持自适应码率）
 *   引擎2 原生 HLS（浏览器/系统直接播 .m3u8）
 *   引擎3 宿主原生播放器（安卓 Media3 / Windows 硬件解码，由 TVBridge 接管）
 * 对外只暴露 TVPlayer.play(channel) / stop() / 状态回调。
 */
window.TVPlayer = function () {
  'use strict';

  var S = {
    engine: 'auto',
    hls: null,
    current: null,
    state: 'idle',
    err: '',
    retry: 0,
    triedProxy: false
  };
  var video = null;
  var listeners = [];

  /* 页面跑在 https://tvplayer.local 上，明文 http 源会被浏览器当「混合内容」拦掉（列表能 ✓ 但一播就断）。
     Windows 宿主为此在本机起了取流代理（http://127.0.0.1:端口/__proxy?u=<真实地址>，浏览器把 127.0.0.1
     视为可信本地源），宿主代取，并把它返回的 m3u8 里每个地址也换成代理地址。 */
  function proxyBase() {
    try {
      return window.TVBridge && TVBridge.proxyBase ? String(TVBridge.proxyBase() || '') : '';
    } catch (e) {
      return '';
    }
  }
  function isProxied(u) {
    var base = proxyBase();
    return !!base && String(u || '').indexOf(base) === 0;
  }

  /** 把明文 http 地址换成宿主代理地址；不支持代理的环境（纯浏览器、安卓）原样返回 */
  function playableUrl(url, force) {
    var u = String(url || '');
    var base = proxyBase();
    if (!base || isProxied(u)) return u;
    if (force || /^http:\/\//i.test(u)) return base + encodeURIComponent(u);
    return u;
  }
  function emit(state, detail) {
    S.state = state;
    if (detail && detail.err !== undefined) S.err = detail.err;
    listeners.forEach(function (fn) {
      try {
        fn(state, detail || {}, S);
      } catch (e) {
        console.warn(e);
      }
    });
  }
  function on(fn) {
    listeners.push(fn);
  }
  function supportedHls() {
    return typeof window.Hls === 'function' && window.Hls.isSupported();
  }

  /* “有声音没画面”检测：H.265/AVS3/MPEG-2 这类编码，Chromium 内核（网页与 Windows exe）解不了，
     TS 里的音频照样能播，画面就是黑的，而且不报错。起播 4.5 秒后看 videoWidth 就能判断。 */
  var picTimer = null,
    picWarned = false;
  function watchPicture() {
    picWarned = false;
    if (picTimer) clearTimeout(picTimer);
    picTimer = setTimeout(function () {
      var v = video;
      if (!v || !S.current || v.paused || picWarned) return;
      if ((v.currentTime || 0) < 1.2) return;
      if (v.videoWidth > 0) return;
      picWarned = true;
      var msg = '有声音没画面：这个源可能用 H.265/AVS3 编码，浏览器解不了。点「切换引擎」或换源试试';
      if (window.TVToast) window.TVToast(msg, 'err');
    }, 4500);
  }
  function stopWatch() {
    if (picTimer) {
      clearTimeout(picTimer);
      picTimer = null;
    }
    stopBlank();
  }

  /* “空画面”检测：不少地方台/转播源上游信号断了，推流端仍在推一张黑底 “NO SIGNAL” 占位图，
     音频掉到 -90dB 的静音。这种流 videoWidth、readyState、缓冲全都正常，列表还打着 ✓，
     界面上却是一块黑屏——只看属性判不出来，得把画面画进 canvas 算平均亮度。 */
  var blankTimer = null,
    blankHit = 0,
    blankWarned = false;
  function frameLuma(v) {
    try {
      if (!v || !v.videoWidth) return -1;
      var c = frameLuma.canvas || (frameLuma.canvas = document.createElement('canvas'));
      c.width = 8;
      c.height = 8;
      var cx = c.getContext('2d', {
        willReadFrequently: true
      });
      cx.drawImage(v, 0, 0, 8, 8);
      var d = cx.getImageData(0, 0, 8, 8).data;
      var sum = 0;
      for (var i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      return sum / (d.length / 4);
    } catch (e) {
      return -1;
    } /* canvas 被跨域画面污染时判不了，直接放行 */
  }
  function watchBlank() {
    blankHit = 0;
    blankWarned = false;
    if (blankTimer) clearInterval(blankTimer);
    var lastT = -1;
    blankTimer = setInterval(function () {
      var v = video;
      if (!v || !S.current || blankWarned || v.paused || v.ended) return;
      var t = v.currentTime || 0;
      if (t - lastT < 0.4) return; // 时间没推进说明卡住，交给重连逻辑
      lastT = t;
      var luma = frameLuma(v);
      if (luma < 0) return;
      if (luma < 12) blankHit++;else blankHit = 0;
      if (blankHit >= 4) {
        // 连续 4 次 × 2.5 秒 ≈ 10 秒全黑才判
        blankWarned = true;
        emit('blank', {
          why: '空画面：上游没信号（整屏黑，声音也基本是静音）'
        });
      }
    }, 2500);
  }
  function stopBlank() {
    if (blankTimer) {
      clearInterval(blankTimer);
      blankTimer = null;
    }
    blankHit = 0;
  }

  /* 换台后把字幕的音频采集重新挂到当前 video 上（字幕模块自己也有 2 秒兜底，这里主动叫一次更跟手） */
  function rehookSubtitle() {
    try {
      if (window.TVSubtitle && window.TVSubtitle.rebind) window.TVSubtitle.rebind();
    } catch (e) {}
  }
  function destroyHls() {
    if (S.hls) {
      try {
        S.hls.destroy();
      } catch (e) {}
      S.hls = null;
    }
    if (video) {
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch (e) {}
    }
  }
  function pickEngine(channel, route) {
    // 宿主已接管 → 原生
    if (route.mode === 'native') return 'native';
    // 用户显式要求原生（安卓盒子硬件解码更稳）
    if (S.engine === 'native') return TVBridge.canNative() ? 'native' : supportedHls() ? 'hlsjs' : 'video';
    if (S.engine === 'hlsjs') return supportedHls() ? 'hlsjs' : 'video';
    if (S.engine === 'video') return 'video';
    // auto：优先 hls.js（能给出准确的失败原因），系统能直接播 HLS 时也可
    if (route.mode === 'hls' && supportedHls()) return 'hlsjs';
    return 'video';
  }

  /* 自动起播：自动播放策略拦截（NotAllowedError）时降级为静音起播、成功后立即恢复声音；
   * 偶发的中断（AbortError 等）延迟重试一次；仍失败则回调/进入已暂停态，等用户按键续播 */
  function autostart(onFail, onOk) {
    var _tryOnce = function tryOnce(left) {
      return video.play().then(function () {
        if (onOk) onOk();
      }).catch(function (err) {
        var name = err && err.name ? String(err.name) : '';
        if (name === 'NotAllowedError') {
          video.muted = true;
          video.play().then(function () {
            video.muted = false;
            if (onOk) onOk();
          }).catch(function () {
            return emit('paused', {});
          });
        } else if (left > 0) {
          setTimeout(function () {
            if (S.current) _tryOnce(left - 1);
          }, 450);
        } else if (onFail) {
          onFail(err);
        } else {
          emit('paused', {});
        }
      });
    };
    _tryOnce(1);
  }

  /* 走 hls.js */
  function playWithHlsJs(url) {
    destroyHls();
    S.hls = new window.Hls({
      lowLatencyMode: true,
      enableWorker: true,
      backBufferLength: 90,
      /* 允许时移回退最多约 90 秒 */
      manifestLoadingTimeOut: 12000,
      manifestLoadingMaxRetry: 2,
      fragLoadingMaxRetry: 4,
      // 卫星/IPTV 转出的 TS 流常见音视频不同步，放宽缓冲
      maxBufferHole: 0.6,
      liveSyncDurationCount: 3
    });
    S.hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
      emit('playing', {
        levels: S.hls.levels.length,
        engine: 'hls.js'
      });
      autostart();
      watchPicture();
      watchBlank();
      rehookSubtitle();
    });
    S.hls.on(window.Hls.Events.ERROR, function (ev, data) {
      if (!data.fatal) return;
      if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) {
        // 直连失败（跨域被拒 / 混合内容 / 防盗链）时，换成宿主代理再试一次
        if (!S.triedProxy && window.TVBridge && TVBridge.canProxy && TVBridge.canProxy() && !isProxied(url)) {
          S.triedProxy = true;
          emit('retrying', {
            err: '直连失败，改用宿主代理重试'
          });
          setTimeout(function () {
            try {
              playWithHlsJs(playableUrl(url, true));
            } catch (e) {}
          }, 400);
          return;
        }
        if (S.retry < 2) {
          S.retry++;
          emit('retrying', {
            err: '网络中断，第 ' + S.retry + ' 次重连'
          });
          setTimeout(function () {
            try {
              S.hls.startLoad();
            } catch (e) {}
          }, 1200);
          return;
        }
      }
      if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && S.retry < 2) {
        S.retry++;
        emit('retrying', {
          err: '解码异常，尝试恢复'
        });
        try {
          S.hls.recoverMediaError();
        } catch (e) {}
        return;
      }
      S.retry = 0;
      emit('error', {
        err: describeHlsError(data)
      });
    });
    S.hls.loadSource(url);
    S.hls.attachMedia(video);
    return 'hls.js';
  }
  function describeHlsError(data) {
    var map = {
      network: '清单或分片请求失败（地址不可达 / 跨域被拒 / 需要登录）',
      media: '解码失败（该流的封装或编码不受支持）',
      other: '播放器内部错误'
    };
    var t = data && data.type ? String(data.type).toLowerCase().split('_')[0] : 'other';
    return (map[t] || map.other) + '｜' + (data && data.details ? data.details : '未知细节');
  }

  /* 走 video 元素原生 HLS/直连 */
  function playWithVideoEl(url, retryNoCors) {
    destroyHls();
    // 声明 crossOrigin 后元素就不算“被跨域污染”，AI 字幕才能用 captureStream 旁路取一份音频；
    // 这条路只读取，不接管输出，绝不会把声音掐掉。
    // 服务器没给 Access-Control-Allow-Origin 时会加载失败，onerror 里自动去掉该属性重来一次，
    // 结果是：有 CORS 头的源 字幕+声音 都有；没有的源 声音正常、只是没字幕。
    var wantCors = isProxied(url) || /^https:/i.test(url);
    try {
      if (wantCors && retryNoCors !== false) video.crossOrigin = 'anonymous';else video.removeAttribute('crossorigin');
    } catch (e) {}
    video.src = url;
    autostart(function (err) {
      // 常见：自动播放策略拦截，或有 mixed content
      var loc = String(location.href);
      if (loc.startsWith('https') && /^http:\/\//i.test(url)) {
        emit('error', {
          err: '页面为 https 而频道地址是 http（混合内容被拦截）。请在 Windows exe 或安卓宿主内播放，或改用 https 源。'
        });
      } else {
        emit('error', {
          err: '原生播放失败：' + (err && err.message || err || '未知原因')
        });
      }
    }, function () {
      emit('playing', {
        engine: '原生 HLS/直连'
      });
      watchPicture();
      watchBlank();
      rehookSubtitle();
    });
    video.onerror = function () {
      var me = video.error;
      // 4 = 源不支持/被拒：多半是 CORS 头缺失，退回不带 crossOrigin 再播一次，先保证能看
      if (wantCors && retryNoCors !== false && me && me.code === 4) {
        playWithVideoEl(url, false);
        return;
      }
      emit('error', {
        err: '该地址无法由系统播放器解码（多为 .ts/.flv/.mkv 等内置播放器不支持的格式）。安卓端可用原生 Media3 播放，Windows 端请在「设置」里配置外部播放器（VLC/MPV/PotPlayer）。'
      });
    };
    return 'video';
  }

  /* 走宿主原生播放器 */
  function playWithNative(_x, _x2) {
    return _playWithNative.apply(this, arguments);
  }
  function _playWithNative() {
    _playWithNative = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee(url, route) {
      var r, _t;
      return _regenerator().w(function (_context) {
        while (1) switch (_context.n) {
          case 0:
            destroyHls();
            _t = route.info;
            if (_t) {
              _context.n = 2;
              break;
            }
            _context.n = 1;
            return TVBridge.attachNativePlayer(url);
          case 1:
            _t = _context.v;
          case 2:
            r = _t;
            document.body.classList.add('native-video');
            emit('playing', {
              engine: '原生播放器',
              native: r
            });
            return _context.a(2, 'native');
        }
      }, _callee);
    }));
    return _playWithNative.apply(this, arguments);
  }
  /* 走外部播放器（Windows 无原生接管时的兜底）：VLC / MPV / PotPlayer */
  function playWithExternal(_x3) {
    return _playWithExternal.apply(this, arguments);
  }
  function _playWithExternal() {
    _playWithExternal = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2(url) {
      var customPath, r, _t2;
      return _regenerator().w(function (_context2) {
        while (1) switch (_context2.p = _context2.n) {
          case 0:
            destroyHls();
            customPath = TVBridge.getExternalPlayer && TVBridge.getExternalPlayer() ? TVBridge.getExternalPlayer() : '';
            _context2.p = 1;
            _context2.n = 2;
            return TVBridge.call('openExternalPlayer', {
              url: url,
              playerPath: customPath
            });
          case 2:
            r = _context2.v;
            _context2.n = 4;
            break;
          case 3:
            _context2.p = 3;
            _t2 = _context2.v;
            r = {
              ok: false,
              message: String(_t2 && _t2.message || _t2)
            };
          case 4:
            if (!(r && r.ok)) {
              _context2.n = 5;
              break;
            }
            document.body.classList.add('native-video');
            emit('playing', {
              engine: '外部播放器'
            });
            return _context2.a(2, 'external');
          case 5:
            throw new Error(r && r.message || '未找到可用的外部播放器（VLC / MPV / PotPlayer）。请在「设置」里指定，或改用安卓端原生播放器。');
          case 6:
            return _context2.a(2);
        }
      }, _callee2, null, [[1, 3]]);
    }));
    return _playWithExternal.apply(this, arguments);
  }
  function play(_x4) {
    return _play.apply(this, arguments);
  }
  function _play() {
    _play = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3(channel) {
      var route, engine, r, _t3, _t4;
      return _regenerator().w(function (_context3) {
        while (1) switch (_context3.p = _context3.n) {
          case 0:
            if (!video) video = document.getElementById('video');
            if (channel) {
              _context3.n = 1;
              break;
            }
            emit('idle', {});
            return _context3.a(2);
          case 1:
            S.current = channel;
            S.retry = 0;
            S.triedProxy = false;
            document.body.classList.remove('native-video');
            emit('loading', {
              channel: channel,
              err: ''
            });
            _context3.p = 2;
            _context3.n = 3;
            return TVBridge.routeUrl(channel.url);
          case 3:
            route = _context3.v;
            _context3.n = 5;
            break;
          case 4:
            _context3.p = 4;
            _t3 = _context3.v;
            emit('error', {
              err: _t3.message,
              channel: channel
            });
            return _context3.a(2);
          case 5:
            _context3.p = 5;
            if (!(route.mode === 'native')) {
              _context3.n = 7;
              break;
            }
            _context3.n = 6;
            return playWithNative(route.url, route);
          case 6:
            return _context3.a(2);
          case 7:
            if (!(route.mode === 'external')) {
              _context3.n = 9;
              break;
            }
            _context3.n = 8;
            return playWithExternal(route.url);
          case 8:
            return _context3.a(2);
          case 9:
            engine = pickEngine(channel, route);
            if (!(engine === 'native')) {
              _context3.n = 11;
              break;
            }
            _context3.n = 10;
            return TVBridge.attachNativePlayer(route.url);
          case 10:
            r = _context3.v;
            document.body.classList.add('native-video');
            emit('playing', {
              engine: '原生 Media3',
              native: r
            });
            return _context3.a(2);
          case 11:
            if (engine === 'hlsjs') playWithHlsJs(playableUrl(route.url));else playWithVideoEl(playableUrl(route.url));
            S.usedEngine = engine;
            _context3.n = 13;
            break;
          case 12:
            _context3.p = 12;
            _t4 = _context3.v;
            emit('error', {
              err: '启动播放失败：' + _t4.message
            });
          case 13:
            return _context3.a(2);
        }
      }, _callee3, null, [[5, 12], [2, 4]]);
    }));
    return _play.apply(this, arguments);
  }
  function stop() {
    destroyHls();
    stopWatch();
    document.body.classList.remove('native-video');
    TVBridge.detachNativePlayer();
    S.current = null;
    emit('idle', {});
  }
  function toggle() {
    if (!video) return;
    if (video.paused) {
      video.play().then(function () {
        return emit('playing', {});
      }).catch(function () {
        return emit('paused', {});
      });
    } else {
      video.pause();
      emit('paused', {});
    }
  }

  /* ---------- 快进快退 / 时移 ----------
   * seekInfo(): 返回当前可 seek 窗口。
   *   mode 'vod'  = 点播（mp4 等，duration 固定且等于 seekable 末尾）→ 可任意快进快退
   *   mode 'live' = 直播（HLS 滑动窗口）→ 只能回退到源提供的时移窗口内；"快进"即跳回直播边缘
   * 原生/外部播放器接管时返回 null（进度由其自身控制条负责）。
   */
  function seekInfo() {
    if (!video) return null;
    if (document.body.classList.contains('native-video')) return null;
    var start = 0,
      end = 0;
    var sk = video.seekable;
    if (sk && sk.length) {
      try {
        start = sk.start(0);
        end = sk.end(sk.length - 1);
      } catch (e) {}
    }
    var pos = video.currentTime || 0;
    var dur = isFinite(video.duration) ? video.duration : 0;
    var vod = dur > 0 && Math.abs(end - dur) < 2 && end - start > 5;
    return {
      mode: vod ? 'vod' : 'live',
      start: start,
      end: end,
      pos: pos,
      duration: dur,
      behind: Math.max(0, end - pos),
      canRewind: end - start > 5 && pos - start > 3,
      canForward: end - pos > 3
    };
  }
  function seekBy(sec) {
    if (!video) return null;
    var i = seekInfo();
    if (!i || !i.end) return null;
    if (sec < 0 && !i.canRewind) return null;
    if (sec > 0 && !i.canForward) return null;
    var t = Math.max(i.start, Math.min(i.end, video.currentTime + sec));
    try {
      video.currentTime = t;
      return t;
    } catch (e) {
      return null;
    }
  }
  function seekTo(t) {
    if (!video) return null;
    var i = seekInfo();
    if (!i || !i.end) return null;
    t = Math.max(i.start, Math.min(i.end, t));
    try {
      video.currentTime = t;
      return t;
    } catch (e) {
      return null;
    }
  }
  function toLive() {
    if (!video) return null;
    var i = seekInfo();
    if (!i || i.mode !== 'live' || !i.end) return null;
    try {
      video.currentTime = i.end;
      video.play().catch(function () {});
      return i.end;
    } catch (e) {
      return null;
    }
  }
  function setVolume(v) {
    if (!video) return;
    video.volume = Math.max(0, Math.min(1, v));
    video.muted = v === 0;
    TVBridge.setVolume(v);
  }
  function engineLabel() {
    if (document.body.classList.contains('native-video')) return '原生播放器';
    if (S.hls) return 'hls.js';
    return '系统播放器';
  }
  function selfTest() {
    var p = TVBridge.probe();
    var rows = [['宿主环境', p.host || '无（浏览器直开）', p.present ? 'ok' : 'stub'], ['播放平台', TVBridge.platform(), 'info'], ['MSE（hls.js 依赖）', p.mse ? '可用' : '不可用', p.mse ? 'ok' : 'err'], ['hls.js 已加载', p.hlsJs ? '是' : '否', p.hlsJs ? 'ok' : 'err'], ['原生播放器接管', p.nativeVideo ? '宿主已实现' : '未实现（降级 hls.js）', p.nativeVideo ? 'ok' : 'stub'], ['Wake Lock', 'wakeLock' in navigator ? '支持' : '不支持', 'info']];
    return rows;
  }
  return {
    play: play,
    stop: stop,
    toggle: toggle,
    setVolume: setVolume,
    on: on,
    state: function state() {
      return S;
    },
    engineLabel: engineLabel,
    seekInfo: seekInfo,
    seekBy: seekBy,
    seekTo: seekTo,
    toLive: toLive,
    setEngine: function setEngine(e) {
      S.engine = e;
    },
    getEngine: function getEngine() {
      return S.engine;
    },
    videoEl: function videoEl() {
      return video;
    },
    selfTest: selfTest
  };
}();