function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var e, t, r = "function" == typeof Symbol ? Symbol : {}, n = r.iterator || "@@iterator", o = r.toStringTag || "@@toStringTag"; function i(r, n, o, i) { var c = n && n.prototype instanceof Generator ? n : Generator, u = Object.create(c.prototype); return _regeneratorDefine2(u, "_invoke", function (r, n, o) { var i, c, u, f = 0, p = o || [], y = !1, G = { p: 0, n: 0, v: e, a: d, f: d.bind(e, 4), d: function d(t, r) { return i = t, c = 0, u = e, G.n = r, a; } }; function d(r, n) { for (c = r, u = n, t = 0; !y && f && !o && t < p.length; t++) { var o, i = p[t], d = G.p, l = i[2]; r > 3 ? (o = l === n) && (u = i[(c = i[4]) ? 5 : (c = 3, 3)], i[4] = i[5] = e) : i[0] <= d && ((o = r < 2 && d < i[1]) ? (c = 0, G.v = n, G.n = i[1]) : d < l && (o = r < 3 || i[0] > n || n > l) && (i[4] = r, i[5] = n, G.n = l, c = 0)); } if (o || r > 1) return a; throw y = !0, n; } return function (o, p, l) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && d(p, l), c = p, u = l; (t = c < 2 ? e : u) || !y;) { i || (c ? (c > 1 && (G.n = c < 3 ? -1 : u), d(c, u)) : G.v = u); try { if (f = 2, i) { if (c || (o = "next"), t = i[o]) { if (!(t = t.call(i, u))) throw TypeError("iterator result is not an object"); if (!t.done) return t; u = t.value, c < 2 && (c = 0); } else 1 === c && (t = i.return) && t.call(i), c < 2 && (u = TypeError("The iterator does not provide a '" + o + "' method"), c = 1); i = e; } else if ((t = (y = G.n < 0) ? u : r.call(n, G)) !== a) break; } catch (t) { i = e, c = 1, u = t; } finally { f = 1; } } return { value: t, done: y }; }; }(r, o, i), !0), u; } var a = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} t = Object.getPrototypeOf; var c = [][n] ? t(t([][n]())) : (_regeneratorDefine2(t = {}, n, function () { return this; }), t), u = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(c); function f(e) { return Object.setPrototypeOf ? Object.setPrototypeOf(e, GeneratorFunctionPrototype) : (e.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(e, o, "GeneratorFunction")), e.prototype = Object.create(u), e; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(u, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, o, "GeneratorFunction"), _regeneratorDefine2(u), _regeneratorDefine2(u, o, "Generator"), _regeneratorDefine2(u, n, function () { return this; }), _regeneratorDefine2(u, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: f }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
/* SECTION: health
 * 源健康检测：给「标记失效 / 手动重拉 / 清理失效」提供判定依据。
 *
 * 判定分三层，成本由低到高：
 *   L1 probeUrl   —— 只做可达性探测（宿主原生 HEAD / 流式首块），不下载整份清单。
 *                    逐条检测几千频道只能用这层，否则带宽和时间都撑不住。
 *   L2 fetch      —— 拉整份清单文本，校验是不是有效播放列表（用于「在线源」清单级检测）。
 *   L3 播放实证   —— 真正播过才知道分片能否取到，故 TVPlayer 的失败结果也回写成失效证据。
 *
 * 重要限制：纯浏览器模式下跨域会大面积失败，此时的「不可达」不等于「地址已失效」，
 * 因此跨域类错误一律归为 unknown，不参与「清理失效」，避免误删好源。
 */
window.TVHealth = function () {
  'use strict';

  var STATUS = {
    UNKNOWN: 'unknown',
    OK: 'ok',
    FAIL: 'fail',
    DEAD: 'dead'
  };
  var CORS_RE = /Failed to fetch|NetworkError|CORS|同源|origin|Access-Control/i;
  var TIMEOUT_RE = /超时|timeout|abort/i;
  /* 安卓(Java)、Windows(.NET)、浏览器三种栈的文案都要覆盖，否则同一类错误在其中一端
     会被当成“源异常”，用户看到一片红。Java 侧是 CertPathValidator/Trust anchor 这种写法。 */
  var DNS_RE = /域名|getaddrinfo|ENOTFOUND|名称解析|no such host|unable to resolve|resolve host|unknownhost|no address associated|nodename nor servname|name or service not known|不知道这样的主机|未知的主机|host not found|名称或服务未知/i;
  var CERT_RE = /证书|certificate|certpath|certpathvalidator|trust anchor|SSL|TLS|leaf signature|self.signed|selfsigned|hostname.*not match|peer not authenticated/i;

  /* 判定清单/正文是否像有效播放列表 */
  function looksLikePlaylist(text) {
    var t = String(text || '').trim();
    if (!t) return false;
    if (/^#EXTM3U/i.test(t)) return true;
    if (/^\s*(<\?xml|<(html|!doctype))/i.test(t)) return false; // 错误页 / 目录页
    if (/#EXT(X-STREAM-INF|-INF)/i.test(t)) return true;
    var first = t.split(/\r?\n/).find(function (l) {
      return l.trim() && l.trim()[0] !== '#';
    });
    return /\.(m3u8|ts|mp4|flv|mkv|mpd|mpegts)(\?|#|$)/i.test(first || '');
  }

  /* 把各种错误归一化成状态与原因。
   * 入参可能是 Error、也可能是一段 {ok,status,note} 结果对象：
   * 早期只读 .message，导致 {note:'…'} 落到 String(obj) 变成 "[object Object]"，
   * 用户看到的异常原因全是一句话看不懂的占位符，这里一并兼容 note。 */
  function classify(errLike) {
    var carrier = errLike && (errLike.message || errLike.note);
    var raw = carrier ? carrier : errLike;
    var m = String(raw || '').toLowerCase();
    if (errLike && typeof errLike.status === 'number' && errLike.status) {
      var s = errLike.status;
      if (s >= 200 && s < 300) return {
        status: STATUS.OK,
        why: ''
      };
      if (s === 404 || s === 410) return {
        status: STATUS.DEAD,
        why: 'HTTP ' + s + ' 地址已失效'
      };
      if (s === 403) return {
        status: STATUS.FAIL,
        why: 'HTTP 403 拒绝访问（多为地区限制或需 Referer）'
      };
      if (s === 401) return {
        status: STATUS.FAIL,
        why: 'HTTP 401 需要登录/令牌'
      };
      if (s >= 500) return {
        status: STATUS.FAIL,
        why: 'HTTP ' + s + ' 服务端故障（可能临时）'
      };
      return {
        status: STATUS.FAIL,
        why: 'HTTP ' + s
      };
    }
    if (CORS_RE.test(m)) return {
      status: STATUS.UNKNOWN,
      why: '跨域受限无法判定，建议在 exe 内检测'
    };
    /* 宿主没实现探测通道（例如某端漏了 probePlaylist 分支）：这是软件问题，不是源失效，
       一律记 unknown，既不显示为异常，也绝不被「清理失效」删掉。 */
    if (/未知宿主调用|未实现|not implemented|unknown host call/i.test(String(raw || ''))) {
      return {
        status: STATUS.UNKNOWN,
        why: '本平台未接通探测通道，已跳过（不参与清理）'
      };
    }
    if (/不是有效播放列表|非播放列表/.test(String(raw || ''))) return {
      status: STATUS.DEAD,
      why: '返回内容不是播放列表'
    };
    if (DNS_RE.test(m)) return {
      status: STATUS.DEAD,
      why: '域名解析失败，源已下线'
    };
    if (CERT_RE.test(m)) return {
      status: STATUS.UNKNOWN,
      why: 'HTTPS 证书握手失败（本机网络策略，未必是源失效）'
    };
    if (TIMEOUT_RE.test(m)) return {
      status: STATUS.FAIL,
      why: '请求超时（网络或源响应慢）'
    };
    if (!m) return {
      status: STATUS.UNKNOWN,
      why: '无结果'
    };
    return {
      status: STATUS.FAIL,
      why: String(raw || '未知错误').slice(0, 60)
    };
  }

  /* L1：单条频道可达性探测（不取正文） */
  function probeChannel(_x, _x2) {
    return _probeChannel.apply(this, arguments);
  }
  function _probeChannel() {
    _probeChannel = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee(ch, timeoutSec) {
      var url, scheme, r, _t;
      return _regenerator().w(function (_context) {
        while (1) switch (_context.p = _context.n) {
          case 0:
            url = ch && ch.url;
            if (url) {
              _context.n = 1;
              break;
            }
            return _context.a(2, {
              status: STATUS.UNKNOWN,
              why: '地址为空'
            });
          case 1:
            scheme = TVParser.schemeOf(url);
            if (!['dvb', 'iptv', 'rtp', 'rtsp', 'rtmp', 'rtmps'].includes(scheme)) {
              _context.n = 2;
              break;
            }
            return _context.a(2, {
              status: STATUS.UNKNOWN,
              why: scheme.toUpperCase() + ' 需原生通道，无法在此检测'
            });
          case 2:
            if (/^https?:\/\//i.test(url)) {
              _context.n = 3;
              break;
            }
            return _context.a(2, {
              status: STATUS.UNKNOWN,
              why: '非 http(s) 地址，跳过'
            });
          case 3:
            _context.p = 3;
            _context.n = 4;
            return TVBridge.probeUrl(url, timeoutSec || 8);
          case 4:
            r = _context.v;
            if (!(r && r.ok)) {
              _context.n = 5;
              break;
            }
            return _context.a(2, {
              status: STATUS.OK,
              why: '',
              httpStatus: r.status
            });
          case 5:
            return _context.a(2, classify(r || {}));
          case 6:
            _context.p = 6;
            _t = _context.v;
            return _context.a(2, classify(_t));
        }
      }, _callee, null, [[3, 6]]);
    }));
    return _probeChannel.apply(this, arguments);
  }
  /* L2：清单级检测——真的拉一次，验证是有效播放列表并统计条数 */
  function checkPlaylistUrl(_x3, _x4) {
    return _checkPlaylistUrl.apply(this, arguments);
  }
  function _checkPlaylistUrl() {
    _checkPlaylistUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2(url, timeoutMs) {
      var text, r, c, _t2;
      return _regenerator().w(function (_context2) {
        while (1) switch (_context2.p = _context2.n) {
          case 0:
            _context2.p = 0;
            _context2.n = 1;
            return TVBridge.fetchPlaylist(url, {
              timeoutMs: timeoutMs || 15000
            });
          case 1:
            text = _context2.v;
            if (looksLikePlaylist(text)) {
              _context2.n = 2;
              break;
            }
            return _context2.a(2, {
              status: STATUS.DEAD,
              why: '内容不是有效播放列表',
              count: 0
            });
          case 2:
            r = TVParser.parse(text);
            if (r.ok) {
              _context2.n = 3;
              break;
            }
            return _context2.a(2, {
              status: STATUS.DEAD,
              why: r.error || '解析失败',
              count: 0
            });
          case 3:
            return _context2.a(2, {
              status: STATUS.OK,
              why: '',
              count: r.channels.length,
              groups: Object.keys(r.stats.groups).length
            });
          case 4:
            _context2.p = 4;
            _t2 = _context2.v;
            c = classify(_t2);
            c.count = 0;
            return _context2.a(2, c);
        }
      }, _callee2, null, [[0, 4]]);
    }));
    return _checkPlaylistUrl.apply(this, arguments);
  }
  /* 受控并发池：limit 路 worker 共享队列 */
  function run(_x5, _x6, _x7, _x8) {
    return _run.apply(this, arguments);
  }
  function _run() {
    _run = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee4(items, worker, limit, onEach) {
      var pool, cursor, results, lane, _lane, lanes, k;
      return _regenerator().w(function (_context4) {
        while (1) switch (_context4.n) {
          case 0:
            _lane = function _lane3() {
              _lane = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3() {
                var idx, res, _t3;
                return _regenerator().w(function (_context3) {
                  while (1) switch (_context3.p = _context3.n) {
                    case 0:
                      if (!(cursor < items.length)) {
                        _context3.n = 5;
                        break;
                      }
                      idx = cursor++;
                      res = void 0;
                      _context3.p = 1;
                      _context3.n = 2;
                      return worker(items[idx], idx);
                    case 2:
                      res = _context3.v;
                      _context3.n = 4;
                      break;
                    case 3:
                      _context3.p = 3;
                      _t3 = _context3.v;
                      res = {
                        status: STATUS.UNKNOWN,
                        why: String(_t3 && _t3.message || _t3).slice(0, 50)
                      };
                    case 4:
                      results[idx] = res;
                      if (onEach) {
                        try {
                          onEach(idx, res, cursor, items.length);
                        } catch (e) {}
                      }
                      _context3.n = 0;
                      break;
                    case 5:
                      return _context3.a(2);
                  }
                }, _callee3, null, [[1, 3]]);
              }));
              return _lane.apply(this, arguments);
            };
            lane = function _lane2() {
              return _lane.apply(this, arguments);
            };
            pool = Math.max(1, Math.min(limit || 4, 8));
            cursor = 0;
            results = new Array(items.length);
            lanes = [];
            for (k = 0; k < pool; k++) lanes.push(lane());
            _context4.n = 1;
            return Promise.all(lanes);
          case 1:
            return _context4.a(2, results);
        }
      }, _callee4);
    }));
    return _run.apply(this, arguments);
  }
  function summarize(results) {
    var s = {
      total: results.length,
      ok: 0,
      fail: 0,
      dead: 0,
      unknown: 0
    };
    (results || []).forEach(function (r) {
      if (!r) {
        s.unknown++;
        return;
      }
      if (r.status === STATUS.OK) s.ok++;else if (r.status === STATUS.DEAD) {
        s.dead++;
      } else if (r.status === STATUS.FAIL) s.fail++;else s.unknown++;
    });
    // 明确失效与疑似失效分开，清理只用 dead
    s.unreachable = s.dead;
    return s;
  }

  /* 播放器状态 → 失效证据映射（播放失败不必然等于源失效，故只标 fail 不标 dead） */
  function fromPlayError(errMsg) {
    var c = classify({
      message: errMsg
    });
    if (c.status === STATUS.UNKNOWN) return c;
    return {
      status: STATUS.FAIL,
      why: '播放失败：' + (c.why || String(errMsg || '').slice(0, 40))
    };
  }
  return {
    STATUS: STATUS,
    looksLikePlaylist: looksLikePlaylist,
    classify: classify,
    probeChannel: probeChannel,
    checkPlaylistUrl: checkPlaylistUrl,
    run: run,
    summarize: summarize,
    fromPlayError: fromPlayError
  };
}();