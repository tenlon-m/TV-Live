function _createForOfIteratorHelper(r, t) { var e = "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (!e) { if (Array.isArray(r) || (e = _unsupportedIterableToArray(r)) || t && r && "number" == typeof r.length) { e && (r = e); var _n = 0, F = function F() {}; return { s: F, n: function n() { return _n >= r.length ? { done: !0 } : { done: !1, value: r[_n++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var o, a = !0, i = !1; return { s: function s() { e = e.call(r); }, n: function n() { var r = e.next(); return a = r.done, r; }, e: function e(r) { i = !0, o = r; }, f: function f() { try { if (!a) { var r = e.return; if (null != r && (r = r.call(e), Object(r) !== r)) throw TypeError("iterator result is not an object"); } } finally { if (i) throw o; } } }; }
function _unsupportedIterableToArray(r, a) { if (r) { if ("string" == typeof r) return _arrayLikeToArray(r, a); var t = {}.toString.call(r).slice(8, -1); return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var e, t, r = "function" == typeof Symbol ? Symbol : {}, n = r.iterator || "@@iterator", o = r.toStringTag || "@@toStringTag"; function i(r, n, o, i) { var c = n && n.prototype instanceof Generator ? n : Generator, u = Object.create(c.prototype); return _regeneratorDefine2(u, "_invoke", function (r, n, o) { var i, c, u, f = 0, p = o || [], y = !1, G = { p: 0, n: 0, v: e, a: d, f: d.bind(e, 4), d: function d(t, r) { return i = t, c = 0, u = e, G.n = r, a; } }; function d(r, n) { for (c = r, u = n, t = 0; !y && f && !o && t < p.length; t++) { var o, i = p[t], d = G.p, l = i[2]; r > 3 ? (o = l === n) && (u = i[(c = i[4]) ? 5 : (c = 3, 3)], i[4] = i[5] = e) : i[0] <= d && ((o = r < 2 && d < i[1]) ? (c = 0, G.v = n, G.n = i[1]) : d < l && (o = r < 3 || i[0] > n || n > l) && (i[4] = r, i[5] = n, G.n = l, c = 0)); } if (o || r > 1) return a; throw y = !0, n; } return function (o, p, l) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && d(p, l), c = p, u = l; (t = c < 2 ? e : u) || !y;) { i || (c ? (c > 1 && (G.n = c < 3 ? -1 : u), d(c, u)) : G.v = u); try { if (f = 2, i) { if (c || (o = "next"), t = i[o]) { if (!(t = t.call(i, u))) throw TypeError("iterator result is not an object"); if (!t.done) return t; u = t.value, c < 2 && (c = 0); } else 1 === c && (t = i.return) && t.call(i), c < 2 && (u = TypeError("The iterator does not provide a '" + o + "' method"), c = 1); i = e; } else if ((t = (y = G.n < 0) ? u : r.call(n, G)) !== a) break; } catch (t) { i = e, c = 1, u = t; } finally { f = 1; } } return { value: t, done: y }; }; }(r, o, i), !0), u; } var a = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} t = Object.getPrototypeOf; var c = [][n] ? t(t([][n]())) : (_regeneratorDefine2(t = {}, n, function () { return this; }), t), u = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(c); function f(e) { return Object.setPrototypeOf ? Object.setPrototypeOf(e, GeneratorFunctionPrototype) : (e.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(e, o, "GeneratorFunction")), e.prototype = Object.create(u), e; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(u, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, o, "GeneratorFunction"), _regeneratorDefine2(u), _regeneratorDefine2(u, o, "Generator"), _regeneratorDefine2(u, n, function () { return this; }), _regeneratorDefine2(u, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: f }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
/* SECTION: ui
 * 界面层：频道库管理、导入流程、遥控器焦点导航、数字选台、状态提示。
 * 数据落 localStorage（宿主可用 TVStore 覆盖为原生存储）。
 */
(function () {
  'use strict';

  var KEY = 'tv-live-state-v1';

  /* 早先有一版把存储键写成了带省略号的残串（'tv-liv…e-v1'），用户的频道库其实存在那儿。
     换回正常键名后必须搬一次，否则打开就是“频道列表空了”。顺带把同一模式的其它残键也捞出来。 */
  (function migrateStorage() {
    try {
      if (localStorage.getItem(KEY)) return;
      var found = null;
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k === KEY) continue;
        if (k.indexOf('tv-liv') === 0 && k.indexOf("\u2026") >= 0) {
          found = k;
          break;
        }
      }
      if (found) localStorage.setItem(KEY, localStorage.getItem(found));
    } catch (e) {}
  })();
  var $ = function $(id) {
    return document.getElementById(id);
  };

  /* 当前程序版本：三端（网页 / Windows exe / 安卓 APK）统一用这一个号，
     安卓 versionName、Release tag 都跟它对齐，检测更新只比这个字符串。 */
  var APP_VERSION = '5.15';
  var REPO = 'tenlon-m/TV-Live';
  var REL_API = 'https://api.github.com/repos/' + REPO + '/releases/latest';
  var REL_PAGE = 'https://github.com/' + REPO + '/releases/latest';
  /* 安装包变体：std = 标准版（现代 WebView，ES2017 语法，体积小）；
     lite = 兼容版（转译成 ES5 + core-js，老车机 / 老盒子 Chrome 40+ 也能跑）。
     变体由 HTML 的 <meta name="tv-variant"> 声明，兼容版 HTML 由构建脚本改成 lite。
     ★ 两个版本各自只认自己变体的 Release 附件，绝不互相串装。 */
  var APP_VARIANT = function () {
    try {
      var m = document.querySelector('meta[name="tv-variant"]');
      return (m && m.getAttribute('content')) === 'lite' ? 'lite' : 'std';
    } catch (e) {
      return 'std';
    }
  }();
  var IS_LITE = APP_VARIANT === 'lite';
  var VARIANT_LABEL = IS_LITE ? '兼容版' : '标准版';

  /* ---------- 状态 ---------- */
  var state = {
    sources: [],
    // [{id,name,addedAt,enabled,origin:{key,url,refetchedAt},channels:[{…,health}]}]
    activeGroup: '全部',
    query: '',
    currentId: null,
    tvMode: true,
    ratio: 'contain',
    digitBuffer: '',
    digitTimer: null,
    healthFilter: 'all',
    // all | ok | fail | dead | unknown
    hideDead: false,
    hideFail: false
  };
  function allChannels() {
    var out = [];
    state.sources.forEach(function (s) {
      if (s.enabled !== false) s.channels.forEach(function (c) {
        return out.push(Object.assign({
          srcId: s.id,
          srcName: s.name
        }, c));
      });
    });
    return out;
  }

  /* 频道健康状态归一：未检测一律算 unknown，不参与「清理失效」 */
  function healthKeyOf(c) {
    var h = c && c.health;
    if (!h || !h.status) return 'unknown';
    if (h.status === 'ok') return 'ok';
    if (h.status === 'dead') return 'dead';
    if (h.status === 'fail') return 'fail';
    return 'unknown';
  }
  function setChannelHealth(srcId, url, name, res) {
    var s = state.sources.find(function (x) {
      return x.id === srcId;
    });
    if (!s) return;
    var c = s.channels.find(function (x) {
      return x.url === url && x.name === name;
    });
    if (!c) return;
    c.health = {
      status: res.status || 'unknown',
      why: res.why || '',
      at: new Date().toISOString().slice(0, 16).replace('T', ' ')
    };
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        sources: state.sources,
        tvMode: state.tvMode,
        currentId: state.currentId
      }));
    } catch (e) {
      toast('本地存储写入失败（空间不足或被禁用）', 'err');
    }
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return false;
      var d = JSON.parse(raw);
      // 只要本机有过频道记录就完全尊重，空数组=用户主动清空，不再塞示例流回去
      if (d && Array.isArray(d.sources)) {
        state.sources = d.sources;
        state.tvMode = !!d.tvMode;
        state.currentId = d.currentId || null;
        return true;
      }
    } catch (e) {}
    return false;
  }
  function seedSample() {
    var s = window.TV_SAMPLE_SOURCE;
    state.sources = [{
      id: s.id,
      name: s.name,
      addedAt: s.addedAt,
      enabled: true,
      channels: s.channels.map(function (c, i) {
        return Object.assign({
          tvgId: '',
          num: c.num || i + 1
        }, c);
      })
    }];
    save();
  }

  /* ---------- 提示条 ---------- */
  function toast(msg, kind) {
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    $('toast').appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = '.4s';
      setTimeout(function () {
        return el.remove();
      }, 400);
    }, 2600);
  }
  window.TVToast = toast; // 播放层要报“有声音没画面”这类软提示

  /* ---------- 分组与列表 ---------- */
  function groupList() {
    var gs = ['全部'];
    var seen = {};
    allChannels().forEach(function (c) {
      if (c.group && !seen[c.group]) {
        seen[c.group] = 1;
        gs.push(c.group);
      }
    });
    return gs;
  }
  function visibleChannels() {
    var list = allChannels();
    if (state.activeGroup !== '全部') list = list.filter(function (c) {
      return c.group === state.activeGroup;
    });
    var q = state.query.trim().toLowerCase();
    if (q) list = list.filter(function (c) {
      return (c.name + ' ' + c.num + ' ' + c.group).toLowerCase().includes(q);
    });
    if (state.healthFilter !== 'all') list = list.filter(function (c) {
      return healthKeyOf(c) === state.healthFilter;
    });else {
      if (state.hideDead) list = list.filter(function (c) {
        return healthKeyOf(c) !== 'dead';
      });
      if (state.hideFail) list = list.filter(function (c) {
        return healthKeyOf(c) !== 'fail';
      });
    }
    return list;
  }
  function healthSummary() {
    var all = allChannels();
    var s = {
      ok: 0,
      fail: 0,
      dead: 0,
      unknown: 0
    };
    all.forEach(function (c) {
      s[healthKeyOf(c)]++;
    });
    return s;
  }
  function renderHealthSum() {
    var el = $('healthSum');
    if (!el) return;
    var s = healthSummary();
    var total = s.ok + s.fail + s.dead + s.unknown;
    if (total) el.textContent = '通过 ' + s.ok + ' · 异常 ' + s.fail + ' · 失效 ' + s.dead + ' · 未检测 ' + s.unknown;else el.textContent = '';
    // 清理按钮上的数字要跟着最新的检测结果走（弹窗没打开时也要正确）
    updateSrcToolbar();
  }

  /* 类别：侧栏只留一个「全部类别 ▾」按钮，完整类别清单在弹窗里选。
     renderGroups 这个名字沿用（几十处调用点），实际做的是刷新按钮文字、汇总行和弹窗内容。 */
  function renderGroups() {
    var all = allChannels();
    var shown = visibleChannels().length;
    if ($('catLabel')) $('catLabel').textContent = state.activeGroup === '全部' ? '全部类别' : state.activeGroup;
    if ($('catCount')) $('catCount').textContent = shown;
    if ($('catMeta')) {
      var s = healthSummary();
      var bits = [all.length + ' 个频道'];
      if (state.activeGroup !== '全部') {
        bits.push('本类 ' + all.filter(function (c) {
          return c.group === state.activeGroup;
        }).length);
      }
      if (state.query && state.query.trim()) bits.push('搜索「' + state.query.trim() + '」');
      bits.push('通过 ' + s.ok + ' · 异常 ' + s.fail + ' · 失效 ' + s.dead);
      $('catMeta').textContent = bits.join(' · ');
    }
    if ($('catModal') && !$('catModal').classList.contains('hidden')) renderCatList();
  }
  function renderCatList() {
    var box = $('catList');
    if (!box) return;
    box.innerHTML = '';
    var all = allChannels();
    var counts = {};
    all.forEach(function (c) {
      var g = c.group || '未分组';
      counts[g] = (counts[g] || 0) + 1;
    });
    var rows = [{
      name: '全部',
      n: all.length
    }].concat(Object.keys(counts).map(function (k) {
      return {
        name: k,
        n: counts[k]
      };
    }));
    rows.forEach(function (r) {
      var b = document.createElement('button');
      b.className = 'catrow focusable' + (r.name === state.activeGroup ? ' on' : '');
      b.tabIndex = 0;
      b.setAttribute('role', 'button');
      var tick = document.createElement('span');
      tick.className = 'tick';
      tick.textContent = r.name === state.activeGroup ? '✓' : '';
      var nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = r.name;
      var ct = document.createElement('span');
      ct.className = 'ct';
      ct.textContent = r.n + ' 个';
      b.appendChild(tick);
      b.appendChild(nm);
      b.appendChild(ct);
      b.onclick = function () {
        return pickCat(r.name);
      };
      box.appendChild(b);
    });
    var st = $('catStatus');
    if (st) {
      Array.prototype.forEach.call(st.querySelectorAll('[data-hf]'), function (x) {
        x.classList.toggle('on', x.dataset.hf === state.healthFilter);
      });
      Array.prototype.forEach.call(st.querySelectorAll('[data-tog]'), function (x) {
        x.classList.toggle('on', x.dataset.tog === 'dead' ? state.hideDead : state.hideFail);
      });
    }
    if ($('healthSum')) {
      var s = healthSummary();
      $('healthSum').textContent = '通过 ' + s.ok + ' · 异常 ' + s.fail + ' · 失效 ' + s.dead + ' · 未检测 ' + s.unknown;
    }
  }
  function openCats() {
    renderCatList();
    $('catModal').classList.remove('hidden');
    var cur = $('catList') ? $('catList').querySelector('.catrow.on') || $('catList').querySelector('.catrow') : null;
    _mark(cur || $('btnCatClose'));
  }
  function closeCats(back) {
    $('catModal').classList.add('hidden');
    if (back !== false) _mark($('btnCats'));
  }
  function pickCat(name) {
    state.activeGroup = name;
    renderGroups();
    renderList();
    closeCats(false);
    var rows = document.querySelectorAll('.list .ch');
    _mark(rows.length ? rows[0] : $('btnCats'));
    toast(name === '全部' ? '已显示全部类别' : '已切换到「' + name + '」', 'ok');
  }
  function renderList() {
    var list = visibleChannels();
    var box = $('list');
    box.innerHTML = '';
    $('countBadge').textContent = allChannels().length + ' 个频道';
    renderHealthSum();
    if (!list.length) {
      var box2 = document.createElement('div');
      box2.className = 'empty';
      var h = document.createElement('h4');
      h.textContent = allChannels().length ? '没有匹配的频道' : '频道库是空的';
      var p = document.createElement('p');
      p.textContent = allChannels().length ? '当前筛选条件下没有频道，试试切换分组、放宽健康筛选或清空搜索框。' : '点右上角「导入频道源」：可在「在线源（开源）」勾选社区清单一键拉取，或粘贴/选择你自己的 M3U / TXT / JSON 清单。';
      box2.appendChild(h);
      box2.appendChild(p);
      if (!allChannels().length) {
        var b = document.createElement('button');
        b.className = 'btn sm focusable';
        b.style.marginTop = '12px';
        b.textContent = '重新载入自检测试流';
        b.onclick = function () {
          seedSample();
          renderGroups();
          renderList();
          toast('已重新载入自检测试流（非真实电视台）', 'ok');
        };
        box2.appendChild(b);
      }
      box.appendChild(box2);
      return;
    }
    list.forEach(function (c, idx) {
      var row = document.createElement('div');
      row.className = 'ch focusable' + (c.id && c.id === state.currentId ? ' on' : '');
      if (healthKeyOf(c) === 'dead') {
        row.classList.add('isdead');
        if (c.health && c.health.why) row.title = c.health.why;
      }
      // 必须 tabindex=0，否则浏览器不允许 DIV 获得焦点，遥控器/方向键就无法进入频道列表
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      row.setAttribute('aria-label', '播放频道 ' + (c.num || idx + 1) + ' ' + c.name);
      row.dataset.idx = idx;
      var isCur = state.currentId && c.srcId + '|' + c.url + '|' + c.name === state.currentId;
      if (isCur) row.classList.add('on');
      var no = document.createElement('div');
      no.className = 'no';
      no.textContent = c.num || idx + 1;
      var logo = document.createElement('div');
      logo.className = 'logo';
      if (c.logo) {
        var im = document.createElement('img');
        im.alt = '';
        im.src = c.logo;
        im.onerror = function () {
          im.remove();
          logo.textContent = (c.name || '').slice(0, 2);
        };
        logo.appendChild(im);
      } else logo.textContent = (c.name || '').slice(0, 2);
      var meta = document.createElement('div');
      meta.className = 'meta';
      var nm = document.createElement('div');
      nm.className = 'name';
      nm.textContent = c.name || '未命名';
      var sub = document.createElement('div');
      sub.className = 'sub';
      sub.textContent = c.group + ' · ' + TVParser.schemeOf(c.url).toUpperCase() + (c.srcName ? ' · ' + c.srcName : '');
      meta.appendChild(nm);
      meta.appendChild(sub);
      var hd = document.createElement('span');
      hd.className = 'hd';
      var hk = healthKeyOf(c);
      hd.textContent = TVParser.isHlsUrl(c.url) ? 'HLS' : '直连';
      if (hk !== 'unknown') {
        var chip = document.createElement('span');
        chip.className = 'hchip ' + hk;
        chip.textContent = hk === 'ok' ? '✓' : hk === 'dead' ? '失效' : hk === 'fail' ? '异常' : '未判定';
        if (c.health && c.health.why) chip.title = c.health.why + '（' + c.health.at + '）';
        hd.appendChild(document.createElement('br'));
        hd.appendChild(chip);
      }
      row.appendChild(no);
      row.appendChild(logo);
      row.appendChild(meta);
      row.appendChild(hd);
      row.onclick = function () {
        return playAt(list, c);
      };
      box.appendChild(row);
    });
  }
  function playAt(list, c) {
    state.currentId = c.srcId + '|' + c.url + '|' + c.name;
    $('ovIdle').classList.add('hidden');
    TVPlayer.play(c);
    renderList();
    save();
  }

  /* ---------- 覆盖层与状态 ---------- */
  function showOverlay(id) {
    ['ovIdle', 'ovLoading', 'ovError'].forEach(function (o) {
      return $(o).classList.toggle('hidden', o !== id);
    });
    $('osd').classList.toggle('hidden', id === 'ovIdle');
  }

  /* 欢迎页（#ovIdle）只在“一条频道都没有”时自动露头，并且用户关过一次就不再自动弹。
     安卓上最常见的抱怨就是：早就导入过频道源，一启动还是被这块欢迎卡挡着，还没有关闭按钮。 */
  var IDLE_SEEN_KEY = 'tv_idle_seen_v1';
  function idleSeen() {
    try {
      return localStorage.getItem(IDLE_SEEN_KEY) === '1';
    } catch (e) {
      return false;
    }
  }
  function dismissIdle() {
    try {
      localStorage.setItem(IDLE_SEEN_KEY, '1');
    } catch (e) {}
    $('ovIdle').classList.add('hidden');
    $('osd').classList.remove('hidden');
  }
  function maybeIdleOverlay() {
    if (allChannels().length || idleSeen()) {
      $('ovIdle').classList.add('hidden');
      return;
    }
    showOverlay('ovIdle');
  }
  function currentChannel() {
    if (!state.currentId) return null;
    return allChannels().find(function (x) {
      return x.srcId + '|' + x.url + '|' + x.name === state.currentId;
    }) || null;
  }
  /* 播放结果是最真实的健康证据：成功标 ok，失败标 fail（不标 dead，避免误删） */
  function markFromPlayback(status, why) {
    var cur = currentChannel();
    if (!cur || !cur.srcId) return;
    var prev = cur.health && cur.health.status;
    // 已经由逐条检测判定为明确失效的，不被播放结果覆盖成 ok 之外的状态
    setChannelHealth(cur.srcId, cur.url, cur.name, {
      status: status,
      why: why || ''
    });
    if (prev !== status) {
      save();
      renderList();
    }
  }
  TVPlayer.on(function (st, d, s) {
    var cur = s.current;
    $('osdName').textContent = cur ? cur.name : '—';
    $('osdGroup').textContent = cur ? cur.group : '—';
    var stEl = $('osdState');
    if (st === 'loading') {
      showOverlay('ovLoading');
      $('loadName').textContent = cur ? cur.name : '加载中';
      $('loadStep').textContent = '解析播放列表 · 引擎 ' + (TVBridge.isHostPresent() ? '宿主优先' : 'hls.js/系统');
      stEl.textContent = '接入中…';
      stEl.className = 'st';
    } else if (st === 'playing') {
      markFromPlayback('ok', '播放成功确认');
      showOverlay('');
      $('osd').classList.remove('hidden');
      $('btnPlay').textContent = '⏸';
      stEl.textContent = '播放中 · ' + (d.engine || TVPlayer.engineLabel()) + (d.levels ? ' · ' + d.levels + ' 档码率' : '');
      stEl.className = 'st';
      $('engineBadge').textContent = '播放引擎 ' + (d.engine || TVPlayer.engineLabel());
    } else if (st === 'blank') {
      /* 探测到整屏黑场：这类源上游没信号，推流端只剩一张 NO SIGNAL 占位图，声音也是静音。
         它的 HTTP 探活是通的，所以不能只靠检测按钮，得用播放结果把它标成异常。 */
      markFromPlayback('fail', d.why || '空画面：上游没信号');
      stEl.textContent = '空画面（上游无信号）';
      stEl.className = 'st err';
      toast('这条源上游没信号：画面全黑、没有声音。已标记为异常，可在左侧勾「隐藏异常」或点「清理异常频道」删掉', 'err');
    } else if (st === 'retrying') {
      $('loadStep').textContent = d.err;
      showOverlay('ovLoading');
      stEl.textContent = d.err;
      stEl.className = 'st';
    } else if (st === 'paused') {
      $('btnPlay').textContent = '▶';
      stEl.textContent = '已暂停';
      stEl.className = 'st';
    } else if (st === 'error') {
      markFromPlayback('fail', '播放失败：' + String(d.err || '未知错误').slice(0, 50));
      showOverlay('ovError');
      $('errDetail').textContent = d.err || '未知错误';
      $('btnPlay').textContent = '▶';
      stEl.textContent = '失败';
      stEl.className = 'st err';
      toast(d.err ? d.err.slice(0, 60) : '播放失败', 'err');
    } else if (st === 'idle') {
      maybeIdleOverlay();
    }
  });

  /* ---------- 导入面板 ---------- */
  function openImport(tab) {
    $('importModal').classList.remove('hidden');
    if (tab) switchTab(tab);else switchTab($('importModal').querySelector('.tab.on').dataset.tab);
    enterModal($('importModal'), $('importModal').querySelector('.tab.on'));
  }
  function closeImport() {
    $('importModal').classList.add('hidden');
    Focus.refocus();
  }
  function switchTab(name) {
    $('importModal').querySelectorAll('.tab').forEach(function (t) {
      return t.classList.toggle('on', t.dataset.tab === name);
    });
    $('importModal').querySelectorAll('[data-pane]').forEach(function (p) {
      return p.classList.toggle('hidden', p.dataset.pane !== name);
    });
    if (name === 'src') renderSources();
    if (name === 'online') renderOnline();
    if (name === 'api') $('apiDoc').textContent = (window.TV_BRIDGE_DOC || '') + '\n\n能力探测：\n' + TVPlayer.selfTest().map(function (r) {
      return '· ' + r[0] + '：' + r[1];
    }).join('\n');
  }

  /* ---------- 已导入源：列表 + 手动重拉 + 检测 ---------- */
  function srcHealthStats(s) {
    var st = {
      ok: 0,
      fail: 0,
      dead: 0,
      unknown: 0
    };
    s.channels.forEach(function (c) {
      st[healthKeyOf(c)]++;
    });
    return st;
  }
  function originUrlText(s) {
    var o = s.origin;
    if (!o) return '';
    if (o.kind === 'online') return (o.urls || []).map(function (u) {
      return u.url;
    }).join(' | ');
    if (o.kind === 'url') return o.url || '';
    if (o.kind === 'file') return '本地文件 ' + (o.name || '');
    return '';
  }
  function renderSources() {
    var box = $('srcList');
    if (!box) return;
    box.innerHTML = '';
    var hint = $('srcCorsHint');
    if (hint) hint.classList.toggle('hidden', TVBridge.isHostPresent());
    if (!state.sources.length) {
      box.innerHTML = '<p class="hint">还没有导入任何频道源。</p>';
      updateSrcToolbar();
      return;
    }
    state.sources.forEach(function (s) {
      var row = document.createElement('div');
      row.className = 'srcrow';
      var st = srcHealthStats(s);
      var nm = document.createElement('div');
      nm.className = 'nm';
      nm.textContent = s.name;
      if (s.enabled === false) nm.style.opacity = '.45';
      var tags = document.createElement('div');
      tags.className = 'tags';
      if (s.origin && s.origin.kind === 'online') {
        var t = document.createElement('span');
        t.className = 'tag t-verified';
        t.textContent = '在线源';
        tags.appendChild(t);
      }
      if (st.dead > 0) {
        var _t = document.createElement('span');
        _t.className = 'hchip dead';
        _t.textContent = '失效 ' + st.dead;
        tags.appendChild(_t);
      } else if (st.ok > 0) {
        var _t2 = document.createElement('span');
        _t2.className = 'hchip ok';
        _t2.textContent = '通过 ' + st.ok;
        tags.appendChild(_t2);
      } else {
        var _t3 = document.createElement('span');
        _t3.className = 'hchip unknown';
        _t3.textContent = '未检测';
        tags.appendChild(_t3);
      }
      var ct = document.createElement('div');
      ct.className = 'ct';
      ct.textContent = s.channels.length + ' 频道 · ' + (s.addedAt || '') + (s.origin && s.origin.refetchedAt ? ' · 重拉 ' + s.origin.refetchedAt : '');
      ct.title = originUrlText(s);
      var btns = document.createElement('div');
      btns.className = 'rowline';
      btns.style.margin = '0';
      var mkBtn = function mkBtn(txt, fn, kind) {
        var b = document.createElement('button');
        b.className = 'btn sm ' + (kind || 'focusable');
        b.classList.add('focusable');
        b.textContent = txt;
        b.onclick = fn;
        btns.appendChild(b);
        return b;
      };
      mkBtn(s.enabled === false ? '启用' : '停用', function () {
        s.enabled = s.enabled === false;
        save();
        renderSources();
        renderGroups();
        renderList();
      });
      var hasOnline = !!(s.origin && s.origin.urls && s.origin.urls.length);
      mkBtn('手动重拉', function () {
        return refetchSource(s.id);
      }, hasOnline ? '' : 'ghost');
      var bDet = mkBtn('检测本源', function () {
        return detectSource(s.id);
      });
      bDet.dataset.detbtn = '1'; // 检测期间统一切成"检测中…"并禁用，防止重复点
      mkBtn('删除', function () {
        state.sources = state.sources.filter(function (x) {
          return x.id !== s.id;
        });
        save();
        renderSources();
        renderGroups();
        renderList();
        toast('已删除「' + s.name + '」', 'ok');
      }, 'ghost');
      row.appendChild(nm);
      row.appendChild(tags);
      row.appendChild(ct);
      row.appendChild(btns);
      box.appendChild(row);
    });
    updateSrcToolbar();
  }

  // 有失效/异常项时把对应的「清理」按钮点亮，提示可执行
  function updateSrcToolbar() {
    var btn = $('btnCleanDead');
    if (btn) {
      var n = allChannels().filter(function (c) {
        return healthKeyOf(c) === 'dead';
      }).length;
      btn.textContent = n ? '清理 ' + n + ' 个失效频道' : '清理标记为失效的频道';
      btn.classList.toggle('primary', n > 0);
    }
    var bf = $('btnCleanFail');
    if (bf) {
      var m = allChannels().filter(function (c) {
        return healthKeyOf(c) === 'fail';
      }).length;
      bf.textContent = m ? '清理 ' + m + ' 个异常频道' : '清理标记为异常的频道';
      bf.classList.toggle('primary', m > 0);
    }
  }

  /* 拉取：按候选顺序试，第一个成功即返回 */
  function fetchPreferred(_x, _x2) {
    return _fetchPreferred.apply(this, arguments);
  }
  function _fetchPreferred() {
    _fetchPreferred = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee5(urlList, timeoutMs) {
      var errs, i, it, u, text, _t8;
      return _regenerator().w(function (_context5) {
        while (1) switch (_context5.p = _context5.n) {
          case 0:
            errs = [];
            i = 0;
          case 1:
            if (!(i < urlList.length)) {
              _context5.n = 7;
              break;
            }
            it = urlList[i];
            u = typeof it === 'string' ? it : it.u || it.url;
            if (u) {
              _context5.n = 2;
              break;
            }
            return _context5.a(3, 6);
          case 2:
            _context5.p = 2;
            _context5.n = 3;
            return TVBridge.fetchPlaylist(u, {
              timeoutMs: timeoutMs || 20000
            });
          case 3:
            text = _context5.v;
            if (!(text && String(text).trim())) {
              _context5.n = 4;
              break;
            }
            return _context5.a(2, {
              text: String(text),
              url: u,
              tag: it && it.tag || '',
              tried: errs.length + 1,
              errors: errs
            });
          case 4:
            errs.push(hostOf(u) + '：返回空内容');
            _context5.n = 6;
            break;
          case 5:
            _context5.p = 5;
            _t8 = _context5.v;
            errs.push(hostOf(u) + '：' + String(_t8 && _t8.message || _t8).slice(0, 50));
          case 6:
            i++;
            _context5.n = 1;
            break;
          case 7:
            return _context5.a(2, {
              text: '',
              errors: errs
            });
        }
      }, _callee5, null, [[2, 5]]);
    }));
    return _fetchPreferred.apply(this, arguments);
  }
  function hostOf(u) {
    try {
      return new URL(u).host;
    } catch (e) {
      return String(u).slice(0, 24);
    }
  }

  /* 手动重拉：只覆盖该源自己的频道，继承同名同地址的既有健康标注 */
  function refetchSource(_x3) {
    return _refetchSource.apply(this, arguments);
  }
  function _refetchSource() {
    _refetchSource = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee6(srcId) {
      var s, urls, r, parsed, oldMap, dd;
      return _regenerator().w(function (_context6) {
        while (1) switch (_context6.n) {
          case 0:
            s = state.sources.find(function (x) {
              return x.id === srcId;
            });
            if (s) {
              _context6.n = 1;
              break;
            }
            return _context6.a(2);
          case 1:
            urls = (s.origin && s.origin.urls ? s.origin.urls : []).filter(function (u) {
              return u && u.url;
            });
            if (urls.length) {
              _context6.n = 2;
              break;
            }
            toast('「' + s.name + '」不是在线清单导入的（粘贴/本地文件），没有可重拉地址', 'err');
            return _context6.a(2);
          case 2:
            toast('正在重拉「' + s.name + '」…');
            _context6.n = 3;
            return fetchPreferred(urls, 25000);
          case 3:
            r = _context6.v;
            if (r.text) {
              _context6.n = 4;
              break;
            }
            toast('重拉失败：' + (r.errors.join('；') || '所有候选地址都不可用').slice(0, 90), 'err');
            return _context6.a(2);
          case 4:
            parsed = TVParser.parse(r.text);
            if (parsed.ok) {
              _context6.n = 5;
              break;
            }
            toast('重拉内容解析失败：' + parsed.error, 'err');
            return _context6.a(2);
          case 5:
            oldMap = {};
            s.channels.forEach(function (c) {
              oldMap[chanKey(c)] = c.health || null;
            });
            parsed.channels.forEach(function (c) {
              var h = oldMap[chanKey(c)];
              if (h) c.health = h;
            });
            dd = dedupeChannels(parsed.channels);
            s.channels = dd.list;
            s.origin.refetchedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
            s.origin.usedUrl = r.url;
            if (!s.origin.names) s.origin.names = [];
            save();
            renderSources();
            renderGroups();
            renderList();
            toast('已重拉「' + s.name + '」：' + dd.list.length + ' 个频道，丢弃重复 ' + dd.dup + ' 条', 'ok');
          case 6:
            return _context6.a(2);
        }
      }, _callee6);
    }));
    return _refetchSource.apply(this, arguments);
  }
  /* 逐条可达性检测：受控并发，结果只写状态；跨域/超时归为 unknown/fail，不计入清理 */
  function detectChannels(_x4, _x5, _x6) {
    return _detectChannels.apply(this, arguments);
  }
  function _detectChannels() {
    _detectChannels = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee8(list, conc, onProgress) {
      var limit, changed;
      return _regenerator().w(function (_context8) {
        while (1) switch (_context8.n) {
          case 0:
            limit = Math.max(1, Math.min(conc || 4, 8));
            changed = 0;
            _context8.n = 1;
            return TVHealth.run(list, /*#__PURE__*/function () {
              var _ref5 = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee7(c) {
                var res;
                return _regenerator().w(function (_context7) {
                  while (1) switch (_context7.n) {
                    case 0:
                      _context7.n = 1;
                      return TVHealth.probeChannel(c, 8);
                    case 1:
                      res = _context7.v;
                      if (c.srcId && c.name !== undefined) {
                        setChannelHealth(c.srcId, c.url, c.name, res);
                        changed++;
                      }
                      return _context7.a(2, res);
                  }
                }, _callee7);
              }));
              return function (_x9) {
                return _ref5.apply(this, arguments);
              };
            }(), limit, onProgress);
          case 1:
            return _context8.a(2, changed);
        }
      }, _callee8);
    }));
    return _detectChannels.apply(this, arguments);
  }
  var DETECT_CAP = 800;
  function detectSource(_x7) {
    return _detectSource.apply(this, arguments);
  }
  function _detectSource() {
    _detectSource = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee9(srcId) {
      var s, targets, capped, done, st;
      return _regenerator().w(function (_context9) {
        while (1) switch (_context9.n) {
          case 0:
            s = state.sources.find(function (x) {
              return x.id === srcId;
            });
            if (!(!s || !s.channels.length)) {
              _context9.n = 1;
              break;
            }
            toast('该源没有频道可检测', 'err');
            return _context9.a(2);
          case 1:
            targets = s.channels.map(function (c) {
              return Object.assign({
                srcId: s.id
              }, c);
            });
            capped = false;
            if (targets.length > DETECT_CAP) {
              targets = targets.slice(0, DETECT_CAP);
              capped = true;
            }
            if (!TVBridge.isHostPresent()) {
              toast('当前为网页模式，跨域会让结果多为「无法判定」，建议在 exe 内检测', 'err');
            }
            startDetectUI(targets.length, capped ? '（超出上限，仅检测前 ' + DETECT_CAP + ' 条）' : '');
            done = 0;
            _context9.n = 2;
            return detectChannels(targets, Number(($('onConc') || {
              value: 4
            }).value) || 4, function () {
              done++;
              updateDetectUI(done, targets.length);
            });
          case 2:
            st = srcHealthStats(s);
            save();
            renderSources();
            renderList();
            endDetectUI('「' + s.name + '」检查完 ' + targets.length + ' 条：通过 ' + st.ok + '，异常 ' + st.fail + '，失效 ' + st.dead + '，未判定 ' + st.unknown);
            toast('「' + s.name + '」检测完成：通过 ' + st.ok + '，异常 ' + st.fail + '，明确失效 ' + st.dead + '，无法判定 ' + st.unknown, 'ok');
          case 3:
            return _context9.a(2);
        }
      }, _callee9);
    }));
    return _detectSource.apply(this, arguments);
  }
  function detectAllSources() {
    return _detectAllSources.apply(this, arguments);
  }
  function _detectAllSources() {
    _detectAllSources = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee0() {
      var targets, list, capped, done, s;
      return _regenerator().w(function (_context0) {
        while (1) switch (_context0.n) {
          case 0:
            targets = allChannels();
            if (targets.length) {
              _context0.n = 1;
              break;
            }
            toast('频道库是空的', 'err');
            return _context0.a(2);
          case 1:
            list = targets, capped = false;
            if (list.length > DETECT_CAP) {
              list = list.slice(0, DETECT_CAP);
              capped = true;
            }
            if (!TVBridge.isHostPresent()) toast('网页模式跨域严重，多数结果会是无法判定；建议用 exe 检测', 'err');
            startDetectUI(list.length, capped ? '（频道较多，仅检测前 ' + DETECT_CAP + ' 条）' : '');
            done = 0;
            _context0.n = 2;
            return detectChannels(list, Number(($('onConc') || {
              value: 4
            }).value) || 4, function () {
              done++;
              updateDetectUI(done, list.length);
            });
          case 2:
            save();
            renderSources();
            renderList();
            updateSrcToolbar();
            s = healthSummary();
            endDetectUI('检查完 ' + list.length + ' 条：通过 ' + s.ok + '，异常 ' + s.fail + '，失效 ' + s.dead + '，未判定 ' + s.unknown);
            toast('全部检测完成：通过 ' + s.ok + '，异常 ' + s.fail + '，明确失效 ' + s.dead + '，未判定 ' + s.unknown, 'ok');
          case 3:
            return _context0.a(2);
        }
      }, _callee0);
    }));
    return _detectAllSources.apply(this, arguments);
  }
  /* 清理：只删「明确失效」的频道（404 / 域名解析失败 / 非播放列表） */
  var cleanArmed = false,
    cleanTimer = null;

  /* 真正执行删除：kind = 'dead' | 'fail' */
  function dropByHealth(kind) {
    var removed = 0;
    state.sources.forEach(function (s) {
      var before = s.channels.length;
      s.channels = s.channels.filter(function (c) {
        return healthKeyOf(c) !== kind;
      });
      var gone = before - s.channels.length;
      if (gone > 0) {
        removed += gone;
        s.origin && (s.origin.cleanedAt = new Date().toISOString().slice(0, 16).replace('T', ' '));
      }
    });
    var keep = state.sources.filter(function (s) {
      return s.channels.length;
    });
    var emptied = state.sources.length - keep.length;
    state.sources = keep;
    save();
    renderSources();
    renderGroups();
    renderList();
    return {
      removed: removed,
      emptied: emptied
    };
  }
  function cleanDead() {
    var btn = $('btnCleanDead');
    var deads = allChannels().filter(function (c) {
      return healthKeyOf(c) === 'dead';
    });
    if (!deads.length) {
      var fails = allChannels().filter(function (c) {
        return healthKeyOf(c) === 'fail';
      }).length;
      toast('没有被标记为「明确失效」的频道' + (fails ? '；另有 ' + fails + ' 个异常频道，可用旁边的「清理异常频道」' : ''), 'err');
      return;
    }
    if (!cleanArmed) {
      cleanArmed = true;
      if (btn) {
        btn.textContent = '确认清理 ' + deads.length + ' 个？';
        btn.classList.add('primary');
      }
      clearTimeout(cleanTimer);
      cleanTimer = setTimeout(function () {
        cleanArmed = false;
        if (btn) {
          btn.textContent = '清理 ' + deads.length + ' 个失效频道';
          btn.classList.remove('primary');
        }
      }, 5000);
      return;
    }
    clearTimeout(cleanTimer);
    cleanArmed = false;
    var r = dropByHealth('dead');
    updateSrcToolbar();
    toast('已清理 ' + r.removed + ' 个失效频道' + (r.emptied ? '，' + r.emptied + ' 个源变空并移除' : ''), 'ok');
  }

  /* 清理「直连异常」：播放失败 / 超时 / 连不上。风险高于失效清理，所以文案里写明并要二次确认 */
  var failArmed = false,
    failTimer = null;
  function cleanFail() {
    var btn = $('btnCleanFail');
    var bads = allChannels().filter(function (c) {
      return healthKeyOf(c) === 'fail';
    });
    if (!bads.length) {
      toast('没有被标记为「直连异常」的频道，无需清理', 'err');
      return;
    }
    if (!failArmed) {
      failArmed = true;
      if (btn) {
        btn.textContent = '确认删除 ' + bads.length + ' 个异常频道？（含临时超时的）';
        btn.classList.add('primary');
      }
      toast('这些是播放失败或连不上的频道，可能只是当时网络抖动，删除后需重新导入源才能找回', 'err');
      clearTimeout(failTimer);
      failTimer = setTimeout(function () {
        failArmed = false;
        if (btn) {
          updateSrcToolbar();
        }
      }, 6000);
      return;
    }
    clearTimeout(failTimer);
    failArmed = false;
    var r = dropByHealth('fail');
    updateSrcToolbar();
    toast('已清理 ' + r.removed + ' 个异常频道' + (r.emptied ? '，' + r.emptied + ' 个源变空并移除' : ''), 'ok');
  }
  function clearAllMarks() {
    var n = 0;
    state.sources.forEach(function (s) {
      return s.channels.forEach(function (c) {
        if (c.health) {
          delete c.health;
          n++;
        }
      });
    });
    save();
    renderSources();
    renderList();
    toast(n ? '已清除 ' + n + ' 条检测标注，恢复为未检测' : '当前没有任何检测标注', 'ok');
  }

  /* 检测进度 UI：在「已导入源」页里用独立的进度条（原来借用在线源面板的，检测时根本看不到） */
  var detT0 = 0,
    detTotal = 0,
    detDone = 0,
    detLast = 0;
  function srcDetBusy(on) {
    var btns = [$('btnCheckAllSrc')].concat([].slice.call(document.querySelectorAll('[data-detbtn]')));
    btns.forEach(function (b) {
      if (!b) return;
      b.disabled = on;
      if (on) {
        if (!b.dataset.old) b.dataset.old = b.textContent;
        b.textContent = '检测中…';
      } else if (b.dataset.old) {
        b.textContent = b.dataset.old;
        delete b.dataset.old;
      }
    });
  }
  function startDetectUI(total, note) {
    var p = $('srcProg'),
      f = $('srcFill'),
      t = $('srcProgTxt');
    if (!p) return;
    p.classList.remove('hidden');
    if (f) f.style.width = '0%';
    detT0 = Date.now();
    detTotal = total;
    detDone = 0;
    detLast = 0;
    if (t) t.textContent = '检测中 0 / ' + total + (note || '');
    srcDetBusy(true);
  }
  function updateDetectUI(done, total) {
    detDone = done;
    var now = Date.now();
    // 进度条每次都刷，文字节流到 150ms，避免几千条时疯狂改 DOM
    var f = $('srcFill'),
      t = $('srcProgTxt');
    if (f) f.style.width = Math.round(done / Math.max(1, total) * 100) + '%';
    if (now - detLast < 150) return;
    detLast = now;
    if (!t) return;
    var pct = Math.round(done / Math.max(1, total) * 100);
    var eta = '';
    var spent = (now - detT0) / 1000;
    if (done > 3 && spent > 1) {
      var rest = Math.round(spent / done * (total - done));
      eta = rest > 0 ? ' · 剩余约 ' + (rest >= 60 ? Math.round(rest / 60) + ' 分 ' + rest % 60 + ' 秒' : rest + ' 秒') : '';
    }
    t.textContent = '检测中 ' + done + ' / ' + total + '（' + pct + '%）' + eta;
    // 顺手让左侧摘要的数字跟着跳，检测过程更有反馈（只重排一行文字，不重绘列表）
    try {
      renderHealthSum();
    } catch (e) {}
  }
  function endDetectUI(note) {
    var f = $('srcFill'),
      t = $('srcProgTxt'),
      p = $('srcProg');
    if (f) f.style.width = '100%';
    if (t) t.textContent = note || '检测完成：共 ' + detDone + ' 条';
    srcDetBusy(false);
    if (p) setTimeout(function () {
      return p.classList.add('hidden');
    }, 3000);
  }

  // 频道去重键：同名同地址视为同一频道
  function chanKey(c) {
    return String(c.name || '').trim().toLowerCase() + '|' + String(c.url || '').trim().toLowerCase();
  }
  function dedupeChannels(list) {
    var seen = {},
      out = [];
    var dup = 0;
    list.forEach(function (c) {
      var k = chanKey(c);
      if (seen[k]) {
        dup++;
        return;
      }
      seen[k] = 1;
      out.push(c);
    });
    return {
      list: out,
      dup: dup
    };
  }

  // 导入结果统一处理。origin 记录清单来源，供「手动重拉」使用：
  //   { kind:'online'|'url'|'file'|'paste'|'manual', urls:[{key,url,name,tag}], names:[...] }
  function applyImport(text, replace, label, origin) {
    var r = TVParser.parse(text);
    if (!r.ok) {
      toast(r.error, 'err');
      return false;
    }
    var src = {
      id: 'src-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: label || '导入 ' + new Date().toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      addedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      enabled: true,
      channels: r.channels,
      origin: origin || null
    };
    if (replace) state.sources = [src];else state.sources.push(src);
    save();
    dismissIdle(); // 导入成功后别再让欢迎页压着列表
    state.activeGroup = '全部';
    state.query = '';
    $('searchBox').value = '';
    renderGroups();
    renderList();
    var gk = Object.keys(r.stats.groups);
    var msg = '导入成功：' + r.stats.total + ' 个频道，' + gk.length + ' 个分组（识别为 ' + r.format.toUpperCase() + '）';
    toast(msg, 'ok');
    if (r.warnings.length) toast('注意：' + r.warnings.slice(0, 2).join('；'), 'err');
    var bad = Object.keys(r.stats.schemes).filter(function (s) {
      return ['dvb', 'iptv', 'rtsp', 'rtmp', 'rtp'].includes(s);
    });
    if (bad.length) toast('含 ' + bad.join('/') + ' 地址 ' + bad.reduce(function (a, s) {
      return a + r.stats.schemes[s];
    }, 0) + ' 条，需原生宿主播放', 'err');
    return true;
  }

  /* 多源合并导入：把已解析的若干份频道列表合成一个源并去重 */
  function applyMergedImport(bundles, replace) {
    var flat = [];
    bundles.forEach(function (b) {
      return (b.channels || []).forEach(function (c) {
        return flat.push(c);
      });
    });
    if (!flat.length) {
      toast('勾选的源都没有解析出频道，无法导入', 'err');
      return false;
    }
    var dd = dedupeChannels(flat);
    var groups = {};
    dd.list.forEach(function (c) {
      groups[c.group] = (groups[c.group] || 0) + 1;
    });
    var names = bundles.map(function (b) {
      return b.name;
    });
    var src = {
      id: 'src-' + Date.now() + '-m',
      name: names.length === 1 ? names[0] : '开源合集 · ' + names.length + ' 个源',
      addedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      enabled: true,
      channels: dd.list,
      origin: {
        kind: 'online',
        urls: bundles.map(function (b) {
          return {
            key: b.key || '',
            url: b.url,
            name: b.name,
            tag: b.tag || ''
          };
        }),
        names: names
      }
    };
    if (replace) state.sources = [src];else state.sources.push(src);
    save();
    dismissIdle(); // 导入成功后别再让欢迎页压着列表
    state.activeGroup = '全部';
    state.query = '';
    $('searchBox').value = '';
    renderGroups();
    renderList();
    toast('合并导入：' + dd.list.length + ' 个频道，' + Object.keys(groups).length + ' 个分组，去重丢弃 ' + dd.dup + ' 条重复', 'ok');
    return true;
  }

  /* ---------- 在线源（开源）面板 ---------- */
  var onlineSel = {}; // key -> true

  function onlineEntries() {
    return window.TVOnline && TVOnline.all() ? TVOnline.all() : [];
  }
  function renderOnline() {
    var box = $('onlineList');
    if (!box) return;
    box.innerHTML = '';
    var net = $('onNet');
    if (net) {
      var has = TVBridge.isHostPresent();
      net.textContent = has ? '原生通道可用（不受同源限制）' : '仅网页模式（跨域会大面积失败）';
      net.className = 'pill ' + (has ? 'native' : 'cors');
    }
    var list = onlineEntries();
    if (!list.length) {
      box.innerHTML = '<p class="hint">没有登记任何在线源，可在下方添加自己的地址。</p>';
      return;
    }
    list.forEach(function (e) {
      var card = document.createElement('div');
      card.className = 'ocard' + (onlineSel[e.key] ? ' checked' : '');
      var urls = TVOnline.urlsFor(e);
      var ttl = document.createElement('div');
      ttl.className = 'ttl';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!onlineSel[e.key];
      cb.onchange = function () {
        onlineSel[e.key] = cb.checked;
        card.classList.toggle('checked', cb.checked);
      };
      var nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = e.name;
      var rg = document.createElement('span');
      rg.className = 'rg';
      rg.textContent = e.region || '';
      ttl.appendChild(cb);
      ttl.appendChild(nm);
      ttl.appendChild(rg);
      if (TVOnline.isOverridden(e.key)) {
        var t = document.createElement('span');
        t.className = 'tag t-custom';
        t.textContent = '已改用你的地址';
        ttl.appendChild(t);
      }
      if (e.kind === 'selfhost') {
        var _t4 = document.createElement('span');
        _t4.className = 'tag t-guess';
        _t4.textContent = '需自建';
        ttl.appendChild(_t4);
      }
      var ds = document.createElement('div');
      ds.className = 'ds';
      ds.textContent = e.desc || '';
      var ul = document.createElement('div');
      ul.className = 'urls';
      urls.slice(0, 3).forEach(function (u) {
        var line = document.createElement('div');
        var tag = document.createElement('span');
        tag.className = 'tag t-' + (u.tag || 'mirror');
        tag.textContent = TVOnline.tagText(u.tag);
        line.appendChild(tag);
        line.appendChild(document.createTextNode(' ' + u.u));
        ul.appendChild(line);
      });
      var acts = document.createElement('div');
      acts.className = 'acts';
      var bEdit = document.createElement('button');
      bEdit.className = 'btn sm ghost focusable';
      bEdit.textContent = '修改地址';
      bEdit.onclick = function () {
        return openEditor(e);
      };
      var bOne = document.createElement('button');
      bOne.className = 'btn sm focusable';
      bOne.textContent = '只拉这一个';
      bOne.onclick = function () {
        onlineSel[e.key] = true;
        fetchOnline(true);
      };
      var bProbe = document.createElement('button');
      bProbe.className = 'btn sm ghost focusable';
      bProbe.textContent = '测可达性';
      var st = document.createElement('span');
      st.className = 'st';
      st.textContent = e._lastResult || '';
      bProbe.onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee() {
        var r;
        return _regenerator().w(function (_context) {
          while (1) switch (_context.n) {
            case 0:
              if (!(e.kind === 'selfhost' && !TVOnline.isOverridden(e.key))) {
                _context.n = 1;
                break;
              }
              st.textContent = '需自建：在「修改地址」填入你的接口后再测';
              st.style.color = 'var(--warn)';
              return _context.a(2);
            case 1:
              st.textContent = '测试中…';
              _context.n = 2;
              return TVHealth.checkPlaylistUrl(urls[0] && urls[0].u, 15000);
            case 2:
              r = _context.v;
              st.textContent = r.status === 'ok' ? '可用 · ' + r.count + ' 频道' : r.status + '：' + (r.why || '');
              st.style.color = r.status === 'ok' ? 'var(--ok)' : 'var(--warn)';
            case 3:
              return _context.a(2);
          }
        }, _callee);
      }));
      acts.appendChild(bEdit);
      acts.appendChild(bOne);
      acts.appendChild(bProbe);
      acts.appendChild(st);
      if (e.id) {
        // 自建源可删除
        var bDel = document.createElement('button');
        bDel.className = 'btn sm ghost focusable';
        bDel.textContent = '删除自建源';
        bDel.onclick = function () {
          TVOnline.removeCustom(e.id);
          delete onlineSel[e.key];
          renderOnline();
          toast('已删除「' + e.name + '」', 'ok');
        };
        acts.appendChild(bDel);
      }
      card.appendChild(ttl);
      card.appendChild(ds);
      card.appendChild(ul);
      card.appendChild(acts);
      box.appendChild(card);
    });
  }

  /* 一键拉取勾选的源：replace=true 表示每个源单独替换全库 */
  function fetchOnline(_x8) {
    return _fetchOnline.apply(this, arguments);
  }
  function _fetchOnline() {
    _fetchOnline = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee1(single) {
      var keys, entries, prog, fill, ptxt, log, appendLog, bundles, failed, i, e, urls, r, parsed, replace, merge, ok;
      return _regenerator().w(function (_context1) {
        while (1) switch (_context1.n) {
          case 0:
            keys = Object.keys(onlineSel).filter(function (k) {
              return onlineSel[k];
            });
            if (keys.length) {
              _context1.n = 1;
              break;
            }
            toast('请先在下方勾选要拉取的在线源', 'err');
            return _context1.a(2);
          case 1:
            entries = keys.map(function (k) {
              return TVOnline.find(k);
            }).filter(Boolean);
            if (!TVBridge.isHostPresent()) toast('网页模式受同源限制，公网源大概率拉取失败，建议用 exe 运行', 'err');
            prog = $('onProg'), fill = $('onFill'), ptxt = $('onProgTxt'), log = $('onLog');
            if (prog) prog.classList.remove('hidden');
            if (log) {
              log.classList.remove('hidden');
              log.textContent = '';
            }
            appendLog = function appendLog(t) {
              if (log) log.textContent += t + '\n';
            };
            appendLog('[' + nowStr() + '] 开始拉取 ' + entries.length + ' 个源');
            bundles = [], failed = [];
            i = 0;
          case 2:
            if (!(i < entries.length)) {
              _context1.n = 8;
              break;
            }
            e = entries[i];
            if (!(e.kind === 'selfhost' && !TVOnline.isOverridden(e.key))) {
              _context1.n = 3;
              break;
            }
            appendLog('⊘ ' + e.name + ' 是需自建的服务（默认 127.0.0.1 占位），请在「修改地址」填入你自己的接口地址后再拉取，已跳过');
            return _context1.a(3, 7);
          case 3:
            if (ptxt) ptxt.textContent = '拉取中 ' + (i + 1) + ' / ' + entries.length + '：' + e.name;
            if (fill) fill.style.width = Math.round(i / entries.length * 100) + '%';
            urls = TVOnline.urlsFor(e);
            _context1.n = 4;
            return fetchPreferred(urls, 25000);
          case 4:
            r = _context1.v;
            if (r.text) {
              _context1.n = 5;
              break;
            }
            failed.push(e.name);
            appendLog('✗ ' + e.name + ' 全部候选失败：' + (r.errors.join('；') || '无可用地址').slice(0, 160));
            return _context1.a(3, 7);
          case 5:
            parsed = TVParser.parse(r.text);
            if (parsed.ok) {
              _context1.n = 6;
              break;
            }
            failed.push(e.name);
            appendLog('✗ ' + e.name + ' 内容无法解析：' + parsed.error);
            return _context1.a(3, 7);
          case 6:
            bundles.push({
              key: e.key,
              name: e.name,
              url: r.url,
              tag: r.tag,
              channels: parsed.channels
            });
            appendLog('✓ ' + e.name + ' → ' + parsed.channels.length + ' 频道（用 ' + hostOf(r.url) + (r.tried > 1 ? '，第 ' + r.tried + ' 个候选才成功' : '') + '）');
          case 7:
            i++;
            _context1.n = 2;
            break;
          case 8:
            if (fill) fill.style.width = '100%';
            if (ptxt) ptxt.textContent = '完成：成功 ' + bundles.length + ' 个，失败 ' + failed.length + ' 个';
            if (bundles.length) {
              _context1.n = 9;
              break;
            }
            appendLog('全部拉取失败。多为网络无法访问这些域名 —— 请用「修改地址」换成镜像或你自建的服务地址。');
            toast('勾选的源全部拉取失败，详见日志', 'err');
            return _context1.a(2);
          case 9:
            replace = single || $('onReplace') && $('onReplace').checked;
            merge = $('onMerge') ? $('onMerge').checked : true;
            ok = false;
            if (bundles.length === 1 || !merge) {
              // 单源或关掉合并：逐份走 applyImport，保留各自的来源记录
              bundles.forEach(function (b, i) {
                var text = TVParser.toM3U(b.channels);
                ok = applyImport(text, replace && i === 0, b.name, {
                  kind: 'online',
                  urls: [{
                    key: b.key,
                    url: b.url,
                    name: b.name,
                    tag: b.tag
                  }],
                  names: [b.name]
                }) || ok;
              });
            } else {
              ok = applyMergedImport(bundles, replace);
            }
            if (ok) {
              appendLog('已导入频道库。之后可在「已导入源」里对每个源单独「手动重拉」。');
              toast('在线源导入完成', 'ok');
              renderOnline();
            }
            if (failed.length) appendLog('失败的源：' + failed.join('、'));
          case 10:
            return _context1.a(2);
        }
      }, _callee1);
    }));
    return _fetchOnline.apply(this, arguments);
  }
  function nowStr() {
    return new Date().toISOString().slice(11, 19);
  }

  /* 自建源添加 */
  function addCustomSource() {
    var name = ($('cusName') || {
      value: ''
    }).value.trim();
    var url = ($('cusUrl') || {
      value: ''
    }).value.trim();
    if (!name || !/^https?:\/\//i.test(url)) {
      toast('填源名称，并填 http(s) 开头的清单地址', 'err');
      return;
    }
    TVOnline.addCustom(name, url, '你手动添加的在线源');
    $('cusName').value = '';
    $('cusUrl').value = '';
    renderOnline();
    toast('已添加自建源「' + name + '」', 'ok');
  }

  /* 地址编辑器 */
  var editing = null;
  function openEditor(entry) {
    editing = entry;
    $('editModal').classList.remove('hidden');
    $('editTitle').textContent = '修改地址 · ' + entry.name;
    $('editDesc').textContent = (entry.repo ? entry.repo + '\n' : '') + (entry.desc || '');
    var cands = TVOnline.urlsFor(entry);
    $('editCandidates').textContent = cands.map(function (u, i) {
      return i + 1 + '. [' + TVOnline.tagText(u.tag) + '] ' + u.u;
    }).join('\n');
    // 若之前已改过地址，把自定义地址回填到输入框，方便继续编辑
    $('editUrl').value = cands[0] && cands[0].tag === 'custom' ? cands[0].u : '';
    $('editNote').value = '';
    $('editProbeResult').classList.add('hidden');
    enterModal($('editModal'));
  }
  function closeEditor() {
    $('editModal').classList.add('hidden');
    editing = null;
    Focus.refocus();
  }

  /* 弹窗打开时把焦点搬进去：不搬的话方向键还在背后的频道列表里跳，
     电视遥控器就永远选不到弹窗里的按钮（"导入频道源窗口里方向键没用"就是这一条）。 */
  function enterModal(mask, prefer) {
    var items = modalItems(mask);
    if (!items.length) return;
    var el = prefer && items.indexOf(prefer) >= 0 ? prefer : items[0];
    _mark(el);
  }
  function probeEditorUrl() {
    return _probeEditorUrl.apply(this, arguments);
  }
  function _probeEditorUrl() {
    _probeEditorUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee10() {
      var u, box, r;
      return _regenerator().w(function (_context10) {
        while (1) switch (_context10.n) {
          case 0:
            u = $('editUrl').value.trim();
            box = $('editProbeResult');
            if (/^https?:\/\//i.test(u)) {
              _context10.n = 1;
              break;
            }
            box.classList.remove('hidden');
            box.textContent = '请先填写 http(s) 地址';
            return _context10.a(2);
          case 1:
            box.classList.remove('hidden');
            box.textContent = '测试中…';
            _context10.n = 2;
            return TVHealth.checkPlaylistUrl(u, 18000);
          case 2:
            r = _context10.v;
            box.textContent = r.status === 'ok' ? '可用：解析出 ' + r.count + ' 个频道，' + (r.groups || 0) + ' 个分组' : r.status + '：' + (r.why || '不可用');
            box.style.color = r.status === 'ok' ? '#9fe8c8' : '#ffd9a0';
          case 3:
            return _context10.a(2);
        }
      }, _callee10);
    }));
    return _probeEditorUrl.apply(this, arguments);
  }
  function saveEditorUrl() {
    if (!editing) return;
    var u = $('editUrl').value.trim();
    if (u && !/^https?:\/\//i.test(u)) {
      toast('地址需以 http:// 或 https:// 开头', 'err');
      return;
    }
    if (!u) TVOnline.clearOverride(editing.key);else TVOnline.setOverride(editing.key, u, $('editNote').value.trim());
    closeEditor();
    renderOnline();
    toast(u ? '已改用你的地址，拉取时优先尝试' : '已恢复官方候选地址', 'ok');
  }

  /* ---------- 遥控器焦点导航 ----------
     电视端此前的三个毛病都出在这一层：
     ① 焦点池只有「侧栏(分组 chips + 频道行)」和「控制栏」，顶栏的导入/电视模式按钮不在任何池里，
        所以遥控器怎么按都到不了顶部按钮栏；
     ② 电视模式下焦点一旦落在频道行，↑↓ 全部被"换台"吃掉（还带环回），永远跳不出列表；
     ③ 弹窗打开时 activeZone() 仍按侧栏判断，弹窗里的按钮不在池中，
        方向键于是在背后的频道列表里乱窜，导入窗口里根本选不到按钮。
     现在按区域导航：顶栏 top → 面板头 head（搜索框 / 类别按钮）→ 频道行 rows → 控制栏 ctl；
     列表第一行再按 ↑ 跳面板头、最后一行按 ↓ 跳控制栏；有弹窗时一律走弹窗内的焦点陷阱。 */

  /* 能看见、能聚焦的控件。全屏时 CSS 把 .topbar/.panel/.controls 设为 visibility:hidden，
     这些元素 offsetParent 仍非空、focus() 却无效——必须按全屏时的可见性排除掉，否则焦点会"掉进暗格" */
  function visibleOf(nodes) {
    var fs = document.body.classList.contains('fs');
    return Array.prototype.slice.call(nodes).filter(function (el) {
      if (!el || el.offsetParent === null || el.closest('.hidden')) return false;
      if (fs && (el.closest('.topbar') || el.closest('.panel') || el.closest('.controls'))) return false;
      return true;
    });
  }
  function topItems() {
    return visibleOf(document.querySelectorAll('.topbar .focusable'));
  }
  function headItems() {
    return visibleOf(document.querySelectorAll('.panel-head .focusable'));
  }
  function rowItems() {
    return visibleOf(document.querySelectorAll('.list .ch'));
  }
  // 播控栏里的按钮（滑块 input[type=range] 不算：它只用遥控器音量键/鼠标调，不该占方向键路径）
  function ctlItems() {
    return visibleOf(document.querySelectorAll('.controls .focusable, .screen .fsbtn')).filter(function (el) {
      return !(el.tagName === 'INPUT' && String(el.type).toLowerCase() === 'range');
    });
  }
  function screenItems() {
    var s = document.getElementById('screen');
    if (!s) return [];
    // 全屏时 #screen 是 position:fixed，offsetParent 为 null，改用盒子是否绘制来判断
    return s.offsetParent !== null || s.getClientRects().length ? [s] : [];
  }

  /* 打开中的弹窗（.mask 未隐藏）；后开的盖前面的，所以从后往前找 */
  function openMask() {
    var masks = Array.prototype.slice.call(document.querySelectorAll('.mask'));
    for (var i = masks.length - 1; i >= 0; i--) if (!masks[i].classList.contains('hidden')) return masks[i];
    return null;
  }
  function modalItems(mask) {
    return visibleOf(mask.querySelectorAll('.focusable'));
  }

  /* 画面里的叠加层（欢迎 / 错误）：它盖在画面上时就是当前场景，方向键只在它里面走 */
  function openOverlay() {
    var ids = ['ovError', 'ovIdle'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el && !el.classList.contains('hidden')) return el;
    }
    return null;
  }
  /* 记住最后一次停留的频道行：从画面按 ← 回列表时落到这一行，而不是弹回第一行 */
  var lastRowEl = null;
  var Focus = {
    collect: function collect() {
      return {
        top: topItems(),
        head: headItems(),
        rows: rowItems(),
        ctl: ctlItems()
      };
    },
    current: function current() {
      return document.activeElement;
    },
    refocus: function refocus() {
      var a = this.current();
      if (a && a.classList && a.classList.contains('focused')) _mark(a);
    },
    move: function move(dir) {
      navigate(dir);
    }
  };

  /* v5.15 导航：五块区域按屏幕位置连成一条环，方向键只做"往那个方向走一格"，不做别的。
       顶栏（导入/电视模式） → 侧栏面板头（搜索/类别） → 频道列表 → 播放画面 → 播控栏
     - 列表：↑↓ 逐行（电视模式焦点到行即换台），首行再 ↑ 回面板头，末行再 ↓ 进播控栏
     - 画面：← → 快退/快进，↑ 顶栏、↓ 播控栏、← 回上次停留的频道行
     - 播控栏：←→ 横走，↑ 回画面、↓ 停住（到底）                                  */
  function navigate(dir) {
    var mask = openMask();
    if (mask) return navModal(mask, dir);
    var ov = openOverlay();
    if (ov) return navGroup(ov, dir);
    var cur = document.activeElement;
    var top = topItems(),
      head = headItems(),
      rows = rowItems(),
      ctl = ctlItems();
    var scr = screenItems();
    var scrEl = scr[0] || null;
    // 用"是否属于这一组"判断所在区域，而不是 closest('.controls')：
    // 全屏字幕按钮 .fsbtn 在 #screen 里、不在 .controls 里，靠 closest 会被当成"无焦点"
    var inRows = rows.indexOf(cur) >= 0;
    var inTop = top.indexOf(cur) >= 0;
    var inHead = head.indexOf(cur) >= 0;
    var inCtl = ctl.indexOf(cur) >= 0;
    var onScreen = !!(scrEl && cur === scrEl);
    var upToTop = function upToTop() {
      return _mark(top[top.length - 1] || head[head.length - 1] || cur);
    };
    var downToCtl = function downToCtl() {
      return _mark(ctl[0] || scrEl || cur);
    };
    if (onScreen) {
      if (dir === 'up') return upToTop();
      if (dir === 'down') return downToCtl();
      if (dir === 'left') {
        var back = lastRowEl && lastRowEl.offsetParent !== null ? lastRowEl : rows[0];
        return _mark(back || head[head.length - 1] || cur);
      }
      return;
    }

    // 没有焦点（刚启动 / 点过空白）：↓ 直接进画面，↑ 去顶栏
    if (!cur || cur === document.body || !inRows && !inTop && !inHead && !inCtl) {
      if (dir === 'up') return upToTop();
      if (dir === 'down') {
        if (scrEl) return _mark(scrEl);
        return downToCtl();
      }
      return;
    }
    if (inTop) {
      if (dir === 'down') return _mark(head[0] || rows[0] || scrEl || ctl[0]);
      if (dir === 'left' || dir === 'right') {
        var i = top.indexOf(cur),
          j = i + (dir === 'right' ? 1 : -1);
        if (j >= 0 && j < top.length) return _mark(top[j]);
      }
      return; // 顶栏再往上没有了
    }
    if (inHead) {
      if (dir === 'up') return upToTop();
      if (dir === 'down') return _mark(rows[0] || scrEl || ctl[0]);
      if (dir === 'left' || dir === 'right') {
        var _i = head.indexOf(cur),
          _j = _i + (dir === 'right' ? 1 : -1);
        if (_j >= 0 && _j < head.length) return _mark(head[_j]);
      }
      return;
    }
    if (inCtl) {
      if (dir === 'up') return _mark(scrEl || rows[rows.length - 1] || head[head.length - 1]);
      if (dir === 'down') return;
      var _i2 = ctl.indexOf(cur),
        _j2 = _i2 + (dir === 'right' ? 1 : -1);
      if (_j2 >= 0 && _j2 < ctl.length) return _mark(ctl[_j2]);
      return;
    }
    if (inRows) {
      var _i3 = rows.indexOf(cur);
      var goRow = function goRow(r, idx) {
        if (state.tvMode && r.click) {
          // 电视模式：焦点到行即换台。换台会重建整个列表，焦点随之掉回 body，按 data-idx 找回来
          r.click();
          var again = document.querySelector('.list .ch[data-idx="' + idx + '"]');
          _mark(again && again.offsetParent !== null ? again : $('screen') || r);
          return;
        }
        _mark(r);
      };
      if (dir === 'up') {
        if (_i3 <= 0) return _mark(head[head.length - 1] || top[top.length - 1]);
        return goRow(rows[_i3 - 1], _i3 - 1);
      }
      if (dir === 'down') {
        if (_i3 >= rows.length - 1) return _mark(ctl[0] || scrEl || rows[rows.length - 1]);
        return goRow(rows[_i3 + 1], _i3 + 1);
      }
      if (dir === 'right') return _mark(scrEl || ctl[0] || cur);
      if (dir === 'left') return _mark(head[head.length - 1] || cur);
    }
  }

  /* 把弹窗里的可聚焦控件按屏幕位置分成「行」，行内按水平位置排序。
     这样一排页签 / 一排 chips 只算一行，↓ 会整行跳过去，不会一个一个页签挪。 */
  function modalRows(items) {
    var rows = [];
    items.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var cy = r.top + r.height / 2,
        cx = r.left + r.width / 2;
      var row = null;
      for (var k = 0; k < rows.length; k++) {
        if (Math.abs(rows[k].cy - cy) <= 16) {
          row = rows[k];
          break;
        }
      }
      if (!row) {
        row = {
          cy: cy,
          els: []
        };
        rows.push(row);
      }
      row.els.push({
        el: el,
        cx: cx
      });
    });
    rows.sort(function (a, b) {
      return a.cy - b.cy;
    });
    rows.forEach(function (row) {
      row.els.sort(function (a, b) {
        return a.cx - b.cx;
      });
    });
    return rows;
  }

  /* 弹窗 / 欢迎层内：←→ 在同一行里横着走，↑↓ 换到上一/下一行并落到水平最近的那个控件；到顶到底环回 */
  function navGroup(box, dir) {
    var items = visibleOf(box.querySelectorAll('.focusable'));
    if (!items.length) return;
    var cur = document.activeElement;
    var rows = modalRows(items);
    var ri = -1,
      ci = -1;
    rows.forEach(function (row, k) {
      row.els.forEach(function (it, m) {
        if (it.el === cur) {
          ri = k;
          ci = m;
        }
      });
    });
    if (ri < 0 || ci < 0) return _mark(items[0]);
    if (dir === 'left' || dir === 'right') {
      var j = ci + (dir === 'right' ? 1 : -1);
      if (j >= 0 && j < rows[ri].els.length) return _mark(rows[ri].els[j].el);
      return; // 行首/行尾再横推就停住，避免跳到别的行
    }
    var step = dir === 'down' ? 1 : -1;
    var nr = rows[ri + step];
    if (!nr) nr = rows[step > 0 ? 0 : rows.length - 1]; // 环回，免得方向键把自己困在某一行
    var cx = rows[ri].els[ci].cx;
    var best = nr.els[0],
      bd = Infinity;
    nr.els.forEach(function (it) {
      var d = Math.abs(it.cx - cx);
      if (d < bd) {
        bd = d;
        best = it;
      }
    });
    _mark(best.el);
  }
  function navModal(mask, dir) {
    return navGroup(mask, dir);
  }
  function _mark(el) {
    document.querySelectorAll('.focused').forEach(function (x) {
      return x.classList.remove('focused');
    });
    if (!el) return;
    el.classList.add('focused');
    if (el.classList && el.classList.contains('ch')) lastRowEl = el;
    try {
      el.focus({
        preventScroll: true
      });
    } catch (e) {
      el.focus();
    }
    if (el.closest('.list, .catlist')) {
      try {
        el.scrollIntoView({
          block: 'nearest'
        });
      } catch (e) {}
    }
  }
  function focusEl(el, playIfRow) {
    if (!el) return;
    _mark(el);
    if (playIfRow && el.classList.contains('ch')) {
      // 电视模式下焦点到频道行即换台（可关）
      if (state.tvMode) el.click();
    }
  }
  document.addEventListener('focusin', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('focusable')) _mark(e.target);
  });

  /* 其它模块（字幕设置弹窗等）也要把焦点搬进自己的弹窗，这里暴露最小接口 */
  window.TVUiFocus = {
    enter: function enter(mask, prefer) {
      enterModal(mask, prefer);
    },
    mark: function mark(el) {
      _mark(el);
    }
  };

  /* ---------- 键盘 / 遥控器 ---------- */
  var KEYMAP = {
    ArrowUp: ['up', 'panel'],
    ArrowDown: ['down', 'panel'],
    ArrowLeft: ['left', null],
    ArrowRight: ['right', null],
    Enter: ['ok', null],
    NumpadEnter: ['ok', null],
    Space: ['ok', null],
    Escape: ['back', null],
    Backspace: ['back', null],
    ContextMenu: ['menu', null],
    Menu: ['menu', null],
    F10: ['menu', null],
    MediaTrackNext: ['next', null],
    MediaTrackPrevious: ['prev', null],
    PageUp: ['prev', null],
    PageDown: ['next', null]
  };

  // bind() 里定义的 doSeek 通过此引用暴露给 onKey（模块级闭包桥）
  var _doSeek = null;
  function onKey(e) {
    var key = e.key,
      code = e.code;
    var t = e.target;
    var tag = t && t.tagName;
    var itype = tag === 'INPUT' && t.type ? String(t.type).toLowerCase() : '';
    // 文本类输入框：左右键留给光标；上下键交给焦点导航（否则进了输入框就再也出不来）
    var isText = tag === 'TEXTAREA' || tag === 'INPUT' && ['text', 'search', 'number', 'password', 'url', 'email', 'tel'].indexOf(itype) >= 0;
    var isSel = tag === 'SELECT';
    var isRange = tag === 'INPUT' && itype === 'range'; // 音量/字号滑块：左右键调值，上下键仍可走出滑块
    if ((isText || isSel) && !(key === 'Escape' || code === 'Escape')) {
      if (isSel) return; // 下拉框的上下键要改选项，不抢
      if (key !== 'ArrowUp' && key !== 'ArrowDown') return; // 其余按键交给输入框自己
    }
    if (isRange && (key === 'ArrowLeft' || key === 'ArrowRight')) return;
    var m = KEYMAP[key] || KEYMAP[code];
    if (m) {
      if (e.preventDefault) e.preventDefault();
      var act = m[0];
      var mask = openMask();
      var ov = mask ? null : openOverlay();
      if (act === 'ok') {
        var cur = document.activeElement;
        var scr = document.getElementById('screen');
        if (ov && (!cur || cur === document.body)) {
          var b = visibleOf(ov.querySelectorAll('.focusable'));
          if (b.length) b[0].click();
          return;
        }
        if (cur && cur !== document.body && cur !== scr && cur.click) cur.click();else TVPlayer.toggle(); // 焦点在画面/空白：OK = 播放暂停
        return;
      }
      if (act === 'back') {
        // 返回键逐层退出：弹窗 → 欢迎层 → CSS 兜底全屏 → 错误提示层。
        // window.__backHandled 供安卓宿主判断"网页已消费返回"，否则宿主继续网页后退/退出
        var handled = false;
        if (mask) {
          if (mask.id === 'catModal') closeCats();else if (mask.id === 'importModal') closeImport();else if (mask.id === 'editModal') closeEditor();else if ($('btnSubClose') && mask === $('subModal')) $('btnSubClose').click();else mask.classList.add('hidden');
          handled = true;
        } else if (ov && ov.id === 'ovIdle') {
          dismissIdle();
          handled = true;
        } else if (document.body.classList.contains('fs')) {
          cssFs(false);
          handled = true;
        } else if (!$('ovError').classList.contains('hidden')) {
          showOverlay('');
          handled = true;
        }
        try {
          window.__backHandled = handled;
        } catch (err) {}
        return;
      }
      if (act === 'menu') {
        openImport();
        return;
      }
      if (act === 'next') {
        stepChannel(1);
        return;
      }
      if (act === 'prev') {
        stepChannel(-1);
        return;
      }
      // 画面区（焦点在 #screen）：左右 = 快退 15s / 快进 30s，与播控栏那两个按钮同一套时移
      if (!mask && !ov && document.activeElement === document.getElementById('screen')) {
        if (act === 'left') {
          if (!_doSeek || !_doSeek(-15)) navigate('left');
          return;
        }
        if (act === 'right') {
          if (!_doSeek || !_doSeek(30)) navigate('right');
          return;
        }
      }
      navigate(act);
      return;
    }
    if (/^[0-9]$/.test(e.key) && !isText && !isSel) {
      digit(e.key);
      return;
    }
    if (e.key === '+' || e.key === 'ArrowVolumeUp') {
      bumpVol(.05);
      return;
    }
    if (e.key === '-') {
      bumpVol(-.05);
      return;
    }
  }
  function stepChannel(dir) {
    var list = visibleChannels();
    if (!list.length) return;
    var i = list.findIndex(function (c) {
      return c.srcId + '|' + c.url + '|' + c.name === state.currentId;
    });
    i = i < 0 ? dir > 0 ? 0 : list.length - 1 : (i + dir + list.length) % list.length;
    var rows = document.querySelectorAll('.list .ch');
    if (rows[i]) {
      rows[i].scrollIntoView({
        block: 'nearest'
      });
      playAt(list, list[i]);
      _mark(rows[i]);
    }
  }

  // 数字选台：按 num 匹配，缓冲 900ms
  function digit(d) {
    state.digitBuffer += d;
    clearTimeout(state.digitTimer);
    state.digitTimer = setTimeout(function () {
      var n = parseInt(state.digitBuffer, 10);
      state.digitBuffer = '';
      var list = allChannels();
      var hit = list.find(function (c) {
        return Number(c.num) === n;
      });
      if (hit) {
        state.activeGroup = '全部';
        state.query = '';
        $('searchBox').value = '';
        renderGroups();
        renderList();
        toast('选台 ' + n + ' → ' + hit.name, 'ok');
        playAt(list, hit);
        TVBridge.hostKey && TVBridge.hostKey('channel:' + n);
      } else toast('没有编号为 ' + n + ' 的频道', 'err');
    }, 900);
    toast('输入中：' + state.digitBuffer + d);
  }
  function bumpVol(dv) {
    var v = Math.max(0, Math.min(1, (TVPlayer.videoEl() ? TVPlayer.videoEl().volume : .8) + dv));
    TVPlayer.setVolume(v);
    $('vol').value = Math.round(v * 100);
    toast('音量 ' + Math.round(v * 100) + '%');
  }

  /* ---------- 检测更新（GitHub Releases） ---------- */
  var UPD = {
    latest: null,
    asset: null,
    busy: false
  };
  function verParts(v) {
    return String(v == null ? '' : v).replace(/^v/i, '').trim().split(/[.\-_+]/).map(function (x) {
      return parseInt(x, 10) || 0;
    });
  }
  function verCmp(a, b) {
    var A = verParts(a),
      B = verParts(b),
      n = Math.max(A.length, B.length);
    for (var i = 0; i < n; i++) {
      var x = A[i] || 0,
        y = B[i] || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  function updPlatform() {
    var p = 'browser';
    try {
      p = window.TVBridge && TVBridge.platform ? TVBridge.platform() : 'browser';
    } catch (e) {}
    if (/android/i.test(p)) return 'android';
    if (/windows/i.test(p)) return 'windows';
    return 'web';
  }

  /* 附件选择：两个变体在同一个 Release 里并行发布，文件名用 -lite 区分
     （TVLivePlayer-Android-lite-5.14.apk / TVLivePlayer-Windows-x64-lite-5.14.exe）。
     ★ 变体必须严格对号：标准版不能把兼容版包装进来，反之亦然——
       装错了要么白屏（老 WebView），要么丢掉新版能力（新设备跑 ES5 包）。 */
  function pickAsset(assets, want) {
    var list = (assets || []).filter(function (a) {
      return a && want.test(a.name || '');
    });
    var mine = list.filter(function (a) {
      return IS_LITE ? /lite/i.test(a.name) : !/lite/i.test(a.name);
    });
    return mine[0] || null;
  }
  function updShow() {
    if ($('updModal')) $('updModal').classList.remove('hidden');
  }
  function updHide() {
    if ($('updModal')) $('updModal').classList.add('hidden');
  }
  function updTitle(t) {
    if ($('updTitle')) $('updTitle').textContent = t;
  }
  function updMeta(t) {
    var el = $('updMeta');
    if (!el) return;
    el.textContent = t || '';
    el.classList.toggle('hidden', !t);
  }
  function updNotes(t) {
    var el = $('updNotes');
    if (!el) return;
    el.textContent = t || '';
    el.classList.toggle('hidden', !t);
  }
  function updTip(t, kind) {
    var el = $('updTip');
    if (!el) return;
    if (!t) {
      el.classList.add('hidden');
      return;
    }
    el.textContent = t;
    el.style.color = kind === 'err' ? '#ffc7bf' : kind === 'ok' ? '#b6f3d9' : '';
    el.classList.remove('hidden');
  }
  function updBar(pct) {
    var w = $('updBarWrap'),
      b = $('updBar');
    if (!w || !b) return;
    if (pct == null) {
      w.classList.add('hidden');
      b.style.width = '0';
      return;
    }
    w.classList.remove('hidden');
    b.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + '%';
  }
  function updBtn(go, page) {
    if ($('btnUpdGo')) $('btnUpdGo').classList.toggle('hidden', !go);
    if ($('btnUpdPage')) $('btnUpdPage').classList.toggle('hidden', !page);
  }

  /* 拉最新 release：宿主原生通道优先（不受 CORS 限制、可带 UA、走系统网络栈），
     纯网页/宿主查不到时退回 fetch（GitHub API 带 ACAO:*，浏览器可直连）。 */
  function fetchLatest() {
    return _fetchLatest.apply(this, arguments);
  }
  function _fetchLatest() {
    _fetchLatest = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee11() {
      var hostErr, r, resp, j, _t9, _t0;
      return _regenerator().w(function (_context11) {
        while (1) switch (_context11.p = _context11.n) {
          case 0:
            hostErr = null;
            if (!(window.TVBridge && TVBridge.isHostPresent && TVBridge.isHostPresent())) {
              _context11.n = 5;
              break;
            }
            _context11.p = 1;
            _context11.n = 2;
            return TVBridge.call('checkUpdate', {
              repo: REPO
            }, 20000);
          case 2:
            r = _context11.v;
            if (!(r && r.ok && r.tag)) {
              _context11.n = 3;
              break;
            }
            return _context11.a(2, r);
          case 3:
            if (r && r.message) hostErr = new Error(r.message);
            _context11.n = 5;
            break;
          case 4:
            _context11.p = 4;
            _t9 = _context11.v;
            hostErr = _t9;
          case 5:
            _context11.p = 5;
            _context11.n = 6;
            return fetch(REL_API, {
              cache: 'no-store',
              headers: {
                'Accept': 'application/vnd.github+json'
              }
            });
          case 6:
            resp = _context11.v;
            if (resp.ok) {
              _context11.n = 7;
              break;
            }
            throw new Error('GitHub 返回 HTTP ' + resp.status + (resp.status === 403 ? '（接口限流，请稍后再试）' : ''));
          case 7:
            _context11.n = 8;
            return resp.json();
          case 8:
            j = _context11.v;
            return _context11.a(2, {
              ok: true,
              tag: j.tag_name,
              name: j.name,
              body: j.body,
              page: j.html_url,
              assets: (j.assets || []).map(function (a) {
                return {
                  name: a.name,
                  size: a.size,
                  url: a.browser_download_url
                };
              })
            });
          case 9:
            _context11.p = 9;
            _t0 = _context11.v;
            throw new Error(String(hostErr && hostErr.message || '') || String(_t0 && _t0.message || _t0) || '网络不可用');
          case 10:
            return _context11.a(2);
        }
      }, _callee11, null, [[5, 9], [1, 4]]);
    }));
    return _fetchLatest.apply(this, arguments);
  }
  function checkUpdate() {
    return _checkUpdate.apply(this, arguments);
  }
  function _checkUpdate() {
    _checkUpdate = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee12() {
      var plat, rel, newer, want, asset, mb, _t1;
      return _regenerator().w(function (_context12) {
        while (1) switch (_context12.p = _context12.n) {
          case 0:
            if (!UPD.busy) {
              _context12.n = 1;
              break;
            }
            return _context12.a(2);
          case 1:
            UPD.busy = true;
            UPD.asset = null;
            updShow();
            updTitle('检查更新');
            updMeta('正在查询 GitHub 上的最新版本…');
            updNotes('');
            updTip('');
            updBar(null);
            updBtn(false, false);
            plat = updPlatform();
            _context12.p = 2;
            _context12.n = 3;
            return fetchLatest();
          case 3:
            rel = _context12.v;
            UPD.latest = rel;
            newer = verCmp(rel.tag, APP_VERSION) > 0;
            if (newer) {
              _context12.n = 4;
              break;
            }
            updTitle('已是最新版本');
            updMeta('当前版本 v' + APP_VERSION + '（' + VARIANT_LABEL + '），GitHub 最新 ' + (rel.tag || '—') + '。');
            updBtn(false, true);
            return _context12.a(2);
          case 4:
            want = plat === 'android' ? /\.apk$/i : /\.exe$/i;
            asset = pickAsset(rel.assets, want);
            UPD.asset = asset || null;
            updTitle('发现新版本 ' + rel.tag);
            updMeta('当前 v' + APP_VERSION + '（' + VARIANT_LABEL + '）→ 最新 ' + rel.tag + '（' + (plat === 'android' ? '安卓 · ' : plat === 'windows' ? 'Windows · ' : '网页 · ') + VARIANT_LABEL + '）');
            updNotes(String(rel.body || '').replace(/\r/g, '').trim() || '（该版本没有填写更新说明）');
            if (asset) {
              mb = asset.size ? (asset.size / 1048576).toFixed(1) + ' MB' : '';
              updTip('安装包：' + asset.name + (mb ? '（' + mb + '）' : ''), 'ok');
              updBtn(true, true);
            } else {
              updTip('该版本没有提供「' + VARIANT_LABEL + '」的安装包（不会给你装错变体），请到发布页手动下载对应版本。', 'err');
              updBtn(false, true);
            }
            _context12.n = 6;
            break;
          case 5:
            _context12.p = 5;
            _t1 = _context12.v;
            updTitle('检查更新失败');
            updMeta(String(_t1 && _t1.message || _t1));
            updTip('也可以直接打开发布页手动下载。', 'err');
            updBtn(false, true);
          case 6:
            _context12.p = 6;
            UPD.busy = false;
            return _context12.f(6);
          case 7:
            return _context12.a(2);
        }
      }, _callee12, null, [[2, 5, 6, 7]]);
    }));
    return _checkUpdate.apply(this, arguments);
  }
  /* 打开 GitHub 发布页。
     WebView 里 window.open 会被拦（Windows WebView2 未处理 NewWindowRequested、
     安卓 WebView 未实现 onCreateWindow），点了就是没反应，所以统一走宿主 openExternal
     交给系统浏览器；实在打不开才把地址显示出来让用户手动复制，不做页面内跳转
     （安卓宿主对 http(s) 是站内导航，跳过去会把播放器变成浏览器）。 */
  function openReleasePage() {
    var fail = function fail(why) {
      if ($('updPageUrl')) {
        $('updPageUrl').textContent = '手动下载地址：' + REL_PAGE;
        $('updPageUrl').classList.remove('hidden');
      }
      toast('未能自动打开浏览器，地址已显示在弹窗里' + (why ? '（' + why + '）' : ''), 'err');
    };
    if (window.TVBridge && TVBridge.isHostPresent && TVBridge.isHostPresent()) {
      TVBridge.call('openExternal', {
        url: REL_PAGE
      }, 8000).then(function (r) {
        if (r && r.ok !== false) toast('已在系统浏览器中打开发布页', 'ok');else fail(r && r.message);
      }).catch(function (e) {
        fail(String(e && e.message || e).slice(0, 40));
      });
      return;
    }
    try {
      var w = window.open(REL_PAGE, '_blank');
      if (w) toast('已打开发布页', 'ok');else fail('浏览器拦截了新窗口');
    } catch (e) {
      fail('调用失败');
    }
  }
  function downloadUpdate() {
    return _downloadUpdate.apply(this, arguments);
  }
  function _downloadUpdate() {
    _downloadUpdate = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee13() {
      var a, plat, r, _t10;
      return _regenerator().w(function (_context13) {
        while (1) switch (_context13.p = _context13.n) {
          case 0:
            a = UPD.asset;
            if (a) {
              _context13.n = 1;
              break;
            }
            toast('没有可下载的安装包', 'err');
            return _context13.a(2);
          case 1:
            plat = updPlatform();
            if (!(plat === 'web')) {
              _context13.n = 2;
              break;
            }
            openReleasePage();
            return _context13.a(2);
          case 2:
            if ($('btnUpdGo')) $('btnUpdGo').disabled = true;
            updTip(plat === 'windows' ? '正在下载新版本，完成后程序会自动重启并替换…' : '正在下载安装包，完成后会拉起系统安装界面…');
            updBar(0);
            _context13.p = 3;
            _context13.n = 4;
            return TVBridge.call('downloadUpdate', {
              url: a.url,
              name: a.name,
              version: UPD.latest && UPD.latest.tag || ''
            }, 900000);
          case 4:
            r = _context13.v;
            if (r && r.ok) {
              updBar(100);
              updTip(r.message || (plat === 'windows' ? '下载完成，正在重启…' : '下载完成，正在打开安装界面…'), 'ok');
              if (plat === 'windows') updMeta('程序会退出并替换为新版本；若几秒后没有自动打开，手动双击一次即可。');
            } else {
              updBar(null);
              updTip(r && r.message || '下载失败', 'err');
            }
            _context13.n = 6;
            break;
          case 5:
            _context13.p = 5;
            _t10 = _context13.v;
            updBar(null);
            updTip('下载失败：' + String(_t10 && _t10.message || _t10), 'err');
          case 6:
            _context13.p = 6;
            if ($('btnUpdGo')) $('btnUpdGo').disabled = false;
            return _context13.f(6);
          case 7:
            return _context13.a(2);
        }
      }, _callee13, null, [[3, 5, 6, 7]]);
    }));
    return _downloadUpdate.apply(this, arguments);
  }
  /* Windows 宿主下载时推百分比：PostWebMessageAsJson {type:'updprog', pct:12.3} */
  function bindUpdateProgress() {
    try {
      if (window.chrome && window.chrome.webview && window.chrome.webview.addEventListener) {
        window.chrome.webview.addEventListener('message', function (ev) {
          var d = ev && ev.data;
          if (!d || _typeof(d) !== 'object' || d.type !== 'updprog') return;
          if (typeof d.pct === 'number') {
            updBar(d.pct);
            var mb = function mb(n) {
              return (n / 1048576).toFixed(1);
            };
            var detail = d.got && d.total ? mb(d.got) + ' / ' + mb(d.total) + ' MB，' + d.pct.toFixed(0) + '%' : (d.got ? mb(d.got) + ' MB，' : '') + d.pct.toFixed(0) + '%';
            updTip('正在下载新版本… ' + detail);
          }
        });
      }
    } catch (e) {}
  }

  /* ---------- 绑定 ---------- */
  function bind() {
    $('btnImport').onclick = function () {
      return openImport();
    };
    $('btnImport2').onclick = function () {
      return openImport();
    };
    if ($('btnIdleClose')) $('btnIdleClose').onclick = dismissIdle;
    $('btnCloseImport').onclick = closeImport;
    if ($('btnCheckUpd')) $('btnCheckUpd').onclick = function () {
      checkUpdate();
    };
    if ($('btnUpdClose')) $('btnUpdClose').onclick = updHide;
    if ($('btnUpdAgain')) $('btnUpdAgain').onclick = function () {
      checkUpdate();
    };
    if ($('btnUpdGo')) $('btnUpdGo').onclick = downloadUpdate;
    if ($('btnUpdPage')) $('btnUpdPage').onclick = openReleasePage;
    if ($('updModal')) $('updModal').onclick = function (e) {
      if (e.target === $('updModal')) updHide();
    };
    $('importModal').onclick = function (e) {
      if (e.target === $('importModal')) closeImport();
    };
    $('importModal').querySelectorAll('.tab').forEach(function (t) {
      return t.onclick = function () {
        return switchTab(t.dataset.tab);
      };
    });
    $('btnDemo').onclick = function () {
      var list = visibleChannels().length ? visibleChannels() : allChannels();
      var pick = list.find(function (c) {
        return /apple|bipbop/i.test(c.url);
      }) || list[0];
      if (pick) {
        playAt(list, pick);
        toast('已播放示例测试流：' + pick.name, 'ok');
      }
    };
    $('searchBox').oninput = function (e) {
      state.query = e.target.value;
      renderList();
    };
    $('btnParsePaste').onclick = function () {
      var txt = $('pasteArea').value;
      if (!txt.trim()) {
        toast('请先粘贴清单内容', 'err');
        return;
      }
      if (applyImport(txt, $('pasteReplace').checked, '粘贴导入')) closeImport();
    };
    $('dropZone').onclick = function () {
      return $('fileInput').click();
    };
    $('fileInput').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      $('fileName').textContent = '已选择：' + f.name + '（' + Math.round(f.size / 1024) + ' KB）';
      var fr = new FileReader();
      fr.onload = function () {
        window.__pendingFile = {
          name: f.name,
          text: String(fr.result || '')
        };
        toast('文件已读取，点「解析所选文件」完成导入', 'ok');
      };
      fr.onerror = function () {
        return toast('文件读取失败', 'err');
      };
      fr.readAsText(f, 'utf-8');
    };
    ['dragenter', 'dragover'].forEach(function (ev) {
      return $('dropZone').addEventListener(ev, function (e) {
        e.preventDefault();
        $('dropZone').style.borderColor = 'var(--accent2)';
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      return $('dropZone').addEventListener(ev, function (e) {
        e.preventDefault();
        $('dropZone').style.borderColor = '';
      });
    });
    $('dropZone').addEventListener('drop', function (e) {
      var f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        window.__pendingFile = {
          name: f.name,
          text: String(fr.result || '')
        };
        $('fileName').textContent = '已选择：' + f.name;
        toast('文件已读取，点「解析所选文件」', 'ok');
      };
      fr.readAsText(f, 'utf-8');
    });
    $('btnParseFile').onclick = function () {
      var pf = window.__pendingFile;
      if (!pf) {
        toast('请先选择文件', 'err');
        return;
      }
      if (applyImport(pf.text, $('fileReplace').checked, pf.name)) {
        window.__pendingFile = null;
        closeImport();
      }
    };

    // 宿主原生文件对话框（Windows exe 可用；安卓走页面 <input type=file> 的系统选择器）
    $('btnHostFile').onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2() {
      var r, _t5;
      return _regenerator().w(function (_context2) {
        while (1) switch (_context2.p = _context2.n) {
          case 0:
            _context2.p = 0;
            _context2.n = 1;
            return TVBridge.openFile();
          case 1:
            r = _context2.v;
            if (r) {
              _context2.n = 2;
              break;
            }
            toast('当前宿主未提供原生对话框，请用上方「点击选择文件」', 'err');
            return _context2.a(2);
          case 2:
            if (!r.cancelled) {
              _context2.n = 3;
              break;
            }
            return _context2.a(2);
          case 3:
            if (!r.text) {
              _context2.n = 4;
              break;
            }
            if (applyImport(r.text, $('fileReplace').checked, r.name || '清单文件')) closeImport();
            return _context2.a(2);
          case 4:
            if (r.message) toast(r.message, 'err');
            _context2.n = 6;
            break;
          case 5:
            _context2.p = 5;
            _t5 = _context2.v;
            toast('原生选择失败：' + _t5.message, 'err');
          case 6:
            return _context2.a(2);
        }
      }, _callee2, null, [[0, 5]]);
    }));

    /* 宿主推送的外部清单（安卓「用其他应用打开」/ intent 传入） */
    window.__tvHostFile = function (name, b64Text) {
      var text = '';
      try {
        var bin = atob(String(b64Text || ''));
        var u = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        text = new TextDecoder('utf-8').decode(u);
      } catch (e) {
        toast('外部清单解码失败', 'err');
        return;
      }
      if (applyImport(text, true, name || '外部清单')) {
        toast('已从外部打开的文件导入：' + name, 'ok');
        closeImport();
      }
    };
    $('btnFetchUrl').onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3() {
      var u, txt, label, _t6;
      return _regenerator().w(function (_context3) {
        while (1) switch (_context3.p = _context3.n) {
          case 0:
            u = $('urlInput').value.trim();
            if (/^https?:\/\//i.test(u)) {
              _context3.n = 1;
              break;
            }
            toast('请输入 http(s) 开头的清单地址', 'err');
            return _context3.a(2);
          case 1:
            toast('正在拉取…');
            _context3.p = 2;
            _context3.n = 3;
            return TVBridge.fetchPlaylist(u, {
              timeoutMs: 25000
            });
          case 3:
            txt = _context3.v;
            label = u.replace(/^https?:\/\//, '').slice(0, 30);
            if (applyImport(txt, $('urlReplace').checked, label, {
              kind: 'url',
              urls: [{
                url: u,
                name: label
              }],
              names: [label]
            })) closeImport();
            _context3.n = 5;
            break;
          case 4:
            _context3.p = 4;
            _t6 = _context3.v;
            toast('拉取失败：' + String(_t6.message || _t6).slice(0, 70) + '（浏览器同源限制，建议在 exe/宿主内使用）', 'err');
          case 5:
            return _context3.a(2);
        }
      }, _callee3, null, [[2, 4]]);
    }));

    /* ---------- 在线源（开源）页签 ---------- */
    var bOnFetch = $('btnOnFetch');
    if (bOnFetch) bOnFetch.onclick = function () {
      return fetchOnline(false);
    };
    var bOnAll = $('btnOnSelectAll');
    if (bOnAll) bOnAll.onclick = function () {
      onlineEntries().forEach(function (e) {
        onlineSel[e.key] = true;
      });
      renderOnline();
    };
    var bOnNone = $('btnOnSelectNone');
    if (bOnNone) bOnNone.onclick = function () {
      Object.keys(onlineSel).forEach(function (k) {
        onlineSel[k] = false;
      });
      renderOnline();
    };
    var bOnCheck = $('btnOnCheckAll');
    if (bOnCheck) bOnCheck.onclick = /*#__PURE__*/_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee4() {
      var keys, log, _iterator, _step, k, e, urls, r, line, _t7;
      return _regenerator().w(function (_context4) {
        while (1) switch (_context4.p = _context4.n) {
          case 0:
            keys = Object.keys(onlineSel).filter(function (k) {
              return onlineSel[k];
            });
            if (keys.length) {
              _context4.n = 1;
              break;
            }
            toast('请先勾选要检测的在线源', 'err');
            return _context4.a(2);
          case 1:
            log = $('onLog');
            if (log) {
              log.classList.remove('hidden');
              log.textContent = '';
            }
            _iterator = _createForOfIteratorHelper(keys);
            _context4.p = 2;
            _iterator.s();
          case 3:
            if ((_step = _iterator.n()).done) {
              _context4.n = 7;
              break;
            }
            k = _step.value;
            e = TVOnline.find(k);
            if (e) {
              _context4.n = 4;
              break;
            }
            return _context4.a(3, 6);
          case 4:
            urls = TVOnline.urlsFor(e);
            _context4.n = 5;
            return TVHealth.checkPlaylistUrl(urls[0] && urls[0].u, 18000);
          case 5:
            r = _context4.v;
            line = (r.status === 'ok' ? '✓ ' : '✗ ') + e.name + ' → ' + (r.status === 'ok' ? r.count + ' 频道 / ' + (r.groups || 0) + ' 分组' : r.status + '：' + (r.why || ''));
            if (log) log.textContent += line + '\n';
            e._lastResult = r.status === 'ok' ? '上次检测：' + r.count + ' 频道可用' : '上次检测：' + (r.why || r.status);
          case 6:
            _context4.n = 3;
            break;
          case 7:
            _context4.n = 9;
            break;
          case 8:
            _context4.p = 8;
            _t7 = _context4.v;
            _iterator.e(_t7);
          case 9:
            _context4.p = 9;
            _iterator.f();
            return _context4.f(9);
          case 10:
            renderOnline();
            toast('勾选源检测完成，结果见日志区', 'ok');
          case 11:
            return _context4.a(2);
        }
      }, _callee4, null, [[2, 8, 9, 10]]);
    }));
    var bCusAdd = $('btnCusAdd');
    if (bCusAdd) bCusAdd.onclick = addCustomSource;

    /* 地址编辑器 */
    var bEditClose = $('btnEditClose');
    if (bEditClose) bEditClose.onclick = closeEditor;
    var bEditSave = $('btnEditSave');
    if (bEditSave) bEditSave.onclick = saveEditorUrl;
    var bEditReset = $('btnEditReset');
    if (bEditReset) bEditReset.onclick = function () {
      $('editUrl').value = '';
      $('editNote').value = '';
      saveEditorUrl();
    };
    var bEditProbe = $('btnEditProbe');
    if (bEditProbe) bEditProbe.onclick = probeEditorUrl;
    var editModal = $('editModal');
    if (editModal) editModal.onclick = function (e) {
      if (e.target === editModal) closeEditor();
    };

    /* 已导入源：批量检测 / 清理失效 / 清除标注 */
    var bCheckAll = $('btnCheckAllSrc');
    if (bCheckAll) bCheckAll.onclick = detectAllSources;
    var bClean = $('btnCleanDead');
    if (bClean) bClean.onclick = cleanDead;
    var bCleanFail = $('btnCleanFail');
    if (bCleanFail) bCleanFail.onclick = cleanFail;
    var bMarks = $('btnClearMarks');
    if (bMarks) bMarks.onclick = clearAllMarks;

    /* 频道类别（弹窗）：状态 chips 单选 + 隐藏失效/异常两个开关 + 类别清单 */
    if ($('btnCats')) $('btnCats').onclick = openCats;
    if ($('btnCatClose')) $('btnCatClose').onclick = function () {
      return closeCats();
    };
    var stRow = $('catStatus');
    if (stRow) {
      stRow.onclick = function (e) {
        var b = e.target.closest ? e.target.closest('[data-hf],[data-tog]') : null;
        if (!b) return;
        if (b.dataset.hf) {
          state.healthFilter = b.dataset.hf;
          // 下拉精确指定了某一类状态时，两个隐藏开关就没意义了，统一放开避免"选了没结果"
          if (b.dataset.hf !== 'all') {
            state.hideDead = false;
            state.hideFail = false;
          }
        } else if (b.dataset.tog === 'dead') {
          state.hideDead = !state.hideDead;
          if (state.hideDead) state.healthFilter = 'all';
        } else if (b.dataset.tog === 'fail') {
          state.hideFail = !state.hideFail;
          if (state.hideFail) state.healthFilter = 'all';
        }
        renderGroups();
        renderList();
        _mark(b);
      };
    }
    if ($('catModal')) $('catModal').onclick = function (e) {
      if (e.target === $('catModal')) closeCats();
    };
    $('btnAddOne').onclick = function () {
      var name = $('oneName').value.trim(),
        url = $('oneUrl').value.trim();
      if (!name || !url) {
        toast('频道名称和地址都要填', 'err');
        return;
      }
      var src = state.sources.find(function (s) {
        return s.id === 'manual';
      });
      if (!src) {
        src = {
          id: 'manual',
          name: '手动添加',
          addedAt: '',
          enabled: true,
          channels: []
        };
        state.sources.push(src);
      }
      src.channels.push({
        num: Number($('oneNum').value) || src.channels.length + 1,
        name: name,
        group: $('oneGroup').value.trim() || '手动添加',
        logo: $('oneLogo').value.trim(),
        url: url,
        tvgId: '',
        note: '手动单条'
      });
      save();
      renderGroups();
      renderList();
      ['oneName', 'oneUrl', 'oneLogo', 'oneNum'].forEach(function (i) {
        return $(i).value = '';
      });
      toast('已添加：' + name, 'ok');
    };
    $('btnAddSrcOnly').onclick = function () {
      state.sources.push({
        id: 'src-' + Date.now(),
        name: '空源（待粘贴）',
        addedAt: '',
        enabled: true,
        channels: []
      });
      save();
      renderSources();
      renderList();
      toast('已新建空源', 'ok');
    };
    $('btnExport').onclick = function () {
      var m3u = TVParser.toM3U(allChannels());
      var blob = new Blob([m3u], {
        type: 'text/plain;charset=utf-8'
      });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'channels-export.m3u';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        return URL.revokeObjectURL(a.href);
      }, 3000);
      toast('已导出 ' + allChannels().length + ' 个频道为 M3U', 'ok');
    };
    $('btnResetDemo').onclick = function () {
      seedSample();
      renderGroups();
      renderList();
      switchTab('src');
      toast('已恢复示例测试流', 'ok');
    };
    // 清空全部需二次确认：遥控器上单键易误触，且频道多时重新导入麻烦
    var clearArmed = false,
      clearTimer = null;
    $('btnClearAll').onclick = function () {
      if (!state.sources.length) {
        toast('频道库已经是空的', 'err');
        return;
      }
      if (!clearArmed) {
        clearArmed = true;
        $('btnClearAll').textContent = '确认清空 ' + allChannels().length + ' 个频道？';
        $('btnClearAll').classList.add('primary');
        clearTimeout(clearTimer);
        clearTimer = setTimeout(function () {
          clearArmed = false;
          $('btnClearAll').textContent = '清空全部频道';
          $('btnClearAll').classList.remove('primary');
        }, 4000);
        return;
      }
      clearTimeout(clearTimer);
      clearArmed = false;
      $('btnClearAll').textContent = '清空全部频道';
      $('btnClearAll').classList.remove('primary');
      var removed = allChannels().length;
      state.sources = [];
      state.currentId = null;
      save();
      TVPlayer.stop();
      renderGroups();
      renderList();
      switchTab('src');
      toast('已清空 ' + removed + ' 个频道（重启后不会自动恢复示例）', 'ok');
    };
    $('btnProbe').onclick = function () {
      switchTab('api');
      updatePlatform();
      TVPlayer.selfTest().forEach(function (r) {});
      toast('已重新探测宿主能力', 'ok');
    };
    $('btnSelfTest').onclick = function () {
      var rows = TVPlayer.selfTest();
      $('apiDoc').textContent = window.TV_BRIDGE_DOC + '\n\n自检结果：\n' + rows.map(function (r) {
        return '· ' + r[0] + '：' + r[1];
      }).join('\n');
      toast('自检完成，结果见面板', 'ok');
    };

    /* 播控 */
    /* 画面区鼠标/触摸交互：单击播放暂停，双击全屏（鼠标用户的自然预期） */
    var lastScreenClick = 0;
    $('screen').addEventListener('click', function (e) {
      // 覆盖层内的按钮不触发画面切换
      if (e.target.closest('.overlay .box') || e.target.closest('.osd')) return;
      // 点画面就把遥控器焦点放到画面上：此后左右键快退快进、上下键跳顶栏/播控栏
      _mark($('screen'));
      if (!state.currentId) return;
      var now = Date.now();
      if (now - lastScreenClick < 320) {
        // 双击 → 全屏切换
        lastScreenClick = 0;
        toggleFullscreen();
        return;
      }
      lastScreenClick = now;
      setTimeout(function () {
        if (lastScreenClick && Date.now() - lastScreenClick >= 320) {
          TVPlayer.toggle();
          flashOsd();
        }
      }, 330);
    });
    $('screen').style.cursor = 'pointer';
    function cssFs(on) {
      document.body.classList.toggle('fs', !!on);
    }
    function toggleFullscreen() {
      var doc = document,
        scr = $('screen'); // 只对视频画面元素全屏
      var inFs = !!(doc.fullscreenElement || doc.webkitFullscreenElement || doc.body.classList.contains('fs'));
      if (!inFs) {
        // HTML5 全屏照常请求（Windows WebView2 走此路真全屏）。
        // 关键：安卓 WebView 对非 video 元素的 requestFullscreen 只"受理不执行"——promise 不 reject、
        // 界面无任何变化（用户看到的"全屏(F11退出)"toast 即此情形）。所以无论请求是否被受理，
        // 都无条件叠加 CSS 兜底全屏：position:fixed 在任何 WebView 都必然生效。
        var rq = scr.requestFullscreen || scr.webkitRequestFullscreen;
        if (rq) {
          try {
            var p = rq.call(scr);
            if (p && p.catch) p.catch(function () {});
          } catch (err) {}
        }
        cssFs(true);
        toast('全屏（返回键 / Esc / 再双击退出）');
      } else {
        if (doc.fullscreenElement || doc.webkitFullscreenElement) {
          var ex = doc.exitFullscreen || doc.webkitExitFullscreen;
          if (ex) {
            try {
              var _p = ex.call(doc);
              if (_p && _p.catch) _p.catch(function () {});
            } catch (err) {}
          }
        }
        cssFs(false);
      }
    }
    // 标准全屏被系统方式退出（Esc / F11 / 系统手势）时，同步清掉 CSS 兜底类，避免状态错位
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        if (!(document.fullscreenElement || document.webkitFullscreenElement)) document.body.classList.remove('fs');
      });
    });
    // OSD 短暂显示后自动隐藏，避免遮挡画面
    var osdTimer = null;
    function flashOsd() {
      var o = $('osd');
      o.classList.remove('hidden');
      o.style.opacity = '1';
      clearTimeout(osdTimer);
      osdTimer = setTimeout(function () {
        o.style.opacity = '0';
      }, 2600);
    }
    $('btnPlay').onclick = function () {
      if (!state.currentId) {
        var l = visibleChannels();
        if (l.length) playAt(l, l[0]);else toast('请先导入或选择频道', 'err');
        return;
      }
      TVPlayer.toggle();
    };
    $('btnPrev').onclick = function () {
      return stepChannel(-1);
    };
    $('btnNext').onclick = function () {
      return stepChannel(1);
    };
    $('btnMute').onclick = function () {
      var v = TVPlayer.videoEl();
      if (!v) return;
      v.muted = !v.muted;
      $('btnMute').textContent = v.muted ? '🔇' : '🔊';
    };
    $('vol').oninput = function (e) {
      return TVPlayer.setVolume(e.target.value / 100);
    };

    /* ---------- 快进快退 / 时移 ---------- */
    function fmtT(sec) {
      sec = Math.max(0, Math.round(sec));
      var m = Math.floor(sec / 60),
        s = sec % 60;
      return m + ':' + (s < 10 ? '0' : '') + s;
    }
    function doSeek(sec) {
      var t = TVPlayer.seekBy(sec);
      if (t === null || t === undefined) {
        toast(sec < 0 ? '该直播源未提供时移窗口，无法回退' : '已到可快进的边缘', 'err');
        return false; // 没时移窗口时返回 false：画面里的 ←→ 改去列表/别的去处，不再把遥控器卡死在画面上
      }
      flashOsd();
      return true;
    }
    _doSeek = doSeek; /* 供 onKey 的遥控器 ←→ 时移使用 */
    $('btnBack15').onclick = function () {
      return doSeek(-15);
    };
    $('btnBack30').onclick = function () {
      return doSeek(-30);
    };
    $('btnBack60').onclick = function () {
      return doSeek(-60);
    };
    $('btnFwd30').onclick = function () {
      return doSeek(30);
    };
    $('btnLive').onclick = function () {
      if (TVPlayer.toLive() !== null) toast('已回到直播', 'ok');
    };
    var seekBar = $('seekBar'),
      seekBox = $('seekBox'),
      seekLbl = $('seekLbl');
    var seekDrag = false;
    seekBar.addEventListener('pointerdown', function () {
      seekDrag = true;
    });
    ['pointerup', 'change'].forEach(function (ev) {
      return seekBar.addEventListener(ev, function () {
        seekDrag = false;
      });
    });
    seekBar.addEventListener('input', function () {
      var i = TVPlayer.seekInfo();
      if (!i || !i.end) return;
      var t = i.start + (i.end - i.start) * (seekBar.value / 1000);
      if (TVPlayer.seekTo(t) !== null) {
        seekLbl.textContent = i.mode === 'vod' ? fmtT(t) + ' / ' + fmtT(i.end) : '直播 -' + fmtT(i.end - t);
      }
    });
    // 500ms 轮询：刷新进度条 / 时移标签 / 回直播按钮可见性
    setInterval(function () {
      var i = TVPlayer.seekInfo();
      var has = i && i.end && i.end - i.start > 5;
      seekBox.style.display = has ? '' : 'none';
      if (!has) {
        $('btnLive').style.display = 'none';
        return;
      }
      if (!seekDrag) seekBar.value = String(Math.round(1000 * (i.pos - i.start) / (i.end - i.start)));
      seekLbl.textContent = i.mode === 'vod' ? fmtT(i.pos) + ' / ' + fmtT(i.end) : '直播 -' + fmtT(i.behind);
      $('btnLive').style.display = i.mode === 'live' && i.behind > 8 ? '' : 'none';
    }, 500);
    // 键盘快捷键：[ / , 回退15s；] / . 快进30s；L 回直播（不占用上下左右焦点导航）
    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === '[' || e.key === ',') doSeek(-15);else if (e.key === ']' || e.key === '.') doSeek(30);else if (e.key === 'l' || e.key === 'L') {
        if (TVPlayer.toLive() !== null) toast('已回到直播', 'ok');
      }
    });
    $('btnRatio').onclick = function () {
      var v = TVPlayer.videoEl();
      if (!v) return;
      state.ratio = state.ratio === 'contain' ? 'cover' : state.ratio === 'cover' ? 'fill' : 'contain';
      v.style.objectFit = state.ratio;
      $('btnRatio').textContent = '画面：' + {
        contain: '适应',
        cover: '裁满',
        fill: '拉伸'
      }[state.ratio];
    };
    $('btnEngine').onclick = function () {
      var canNative = TVBridge.canNative();
      var order = canNative ? ['auto', 'hlsjs', 'video', 'native'] : ['auto', 'hlsjs', 'video'];
      var label = {
        auto: '自动',
        hlsjs: 'hls.js',
        video: '系统',
        native: '原生硬件解码'
      };
      var cur = TVPlayer.getEngine();
      if (!canNative && cur === 'native') cur = 'auto';
      var nx = order[(order.indexOf(cur) + 1) % order.length];
      TVPlayer.setEngine(nx);
      $('btnEngine').textContent = '引擎：' + label[nx];
      if (state.currentId) {
        var c = allChannels().find(function (x) {
          return x.srcId + '|' + x.url + '|' + x.name === state.currentId;
        });
        if (c) TVPlayer.play(c);
      }
      toast('播放引擎：' + label[nx] + '（实际 ' + TVPlayer.engineLabel() + '）', 'ok');
    };

    // Windows 端 .ts 等内置无法解码的格式，可配置外部播放器(VLC/MPV/PotPlayer)兜底
    if (TVBridge.platform() === 'windows') {
      var extBtn = $('btnExtPlayer'),
        extBox = $('extBox'),
        extPath = $('extPath');
      if (extBtn && extBox && extPath) {
        extBtn.style.display = '';
        extPath.value = TVBridge.getExternalPlayer ? TVBridge.getExternalPlayer() : '';
        extBtn.onclick = function () {
          extBox.style.display = extBox.style.display === 'none' ? '' : 'none';
        };
        $('btnExtSave').onclick = function () {
          if (TVBridge.setExternalPlayer) TVBridge.setExternalPlayer(extPath.value.trim());
          toast(extPath.value.trim() ? '已保存外部播放器路径' : '已恢复自动探测', 'ok');
          extBox.style.display = 'none';
        };
      }
    }
    $('btnRebuild').onclick = function () {
      var c = allChannels().find(function (x) {
        return x.srcId + '|' + x.url + '|' + x.name === state.currentId;
      });
      if (!c) {
        toast('当前没有播放中的频道', 'err');
        return;
      }
      TVPlayer.play(c);
      toast('已重建当前源');
    };
    $('btnRetry').onclick = function () {
      var c = allChannels().find(function (x) {
        return x.srcId + '|' + x.url + '|' + x.name === state.currentId;
      });
      if (c) TVPlayer.play(c);
    };
    $('btnNextErr').onclick = function () {
      showOverlay('');
      stepChannel(1);
    };
    $('btnCloseErr').onclick = function () {
      return showOverlay('');
    };
    $('btnTv').onclick = function () {
      state.tvMode = !state.tvMode;
      document.body.classList.toggle('tv', state.tvMode);
      $('btnTv').textContent = state.tvMode ? '退出电视模式' : '电视模式';
      save();
      toast(state.tvMode ? '电视模式：字号放大，方向键移动焦点（频道行上↑↓即换台），画面里←→快退快进' : '已切回桌面模式', 'ok');
      Focus.refocus();
    };
    document.addEventListener('keydown', onKey);
    // 供宿主转发遥控器按键
    TVBridge.onKey(function (code) {
      if (code === 'oklong') {
        toggleFullscreen();
        return;
      } // 遥控器 OK 长按 = 全屏切换
      var map = {
        up: 'ArrowUp',
        down: 'ArrowDown',
        left: 'ArrowLeft',
        right: 'ArrowRight',
        ok: 'Enter',
        back: 'Escape',
        menu: 'ContextMenu',
        next: 'MediaTrackNext',
        prev: 'MediaTrackPrevious'
      };
      // 遥控器媒体专用键：无视焦点直接生效（playpause/play/pause/ff/rw/mute）
      if (code === 'playpause' || code === 'play' || code === 'pause') {
        var v = TVPlayer.videoEl();
        if (code === 'play' && v && !v.paused) return;
        if (code === 'pause' && v && v.paused) return;
        TVPlayer.toggle();
        flashOsd();
        return;
      }
      if (code === 'ff') {
        if (_doSeek) _doSeek(30);
        return;
      }
      if (code === 'rw') {
        if (_doSeek) _doSeek(-15);
        return;
      }
      if (code === 'mute') {
        var _v = TVPlayer.videoEl();
        if (_v) {
          _v.muted = !_v.muted;
          $('btnMute').textContent = _v.muted ? '🔇' : '🔊';
          toast(_v.muted ? '已静音' : '取消静音');
        }
        return;
      }
      var k = map[code];
      if (k) onKey({
        key: k,
        code: k,
        target: document.body,
        preventDefault: function preventDefault() {}
      });
    });

    // 播放中保持屏幕常亮
    TVPlayer.on(function (st) {
      TVBridge.wakeLock(st === 'playing');
    });
  }
  function updatePlatform() {
    var p = TVBridge.probe();
    var plat = TVBridge.platform();
    var labelMap = {
      windows: 'Windows 桌面宿主',
      'android-tv': '安卓电视宿主',
      android: '安卓宿主',
      'browser-win': 'Windows 浏览器',
      browser: '浏览器直开'
    };
    // 宿主的 platform() 可能给出 windows-webview2 / android-webview 这类细分名，这里归一成一句中文，避免顶栏出现两遍同样的词
    var label = labelMap[plat] || (plat.indexOf('windows') === 0 ? 'Windows 桌面宿主' : plat.indexOf('android') === 0 ? plat.indexOf('tv') >= 0 ? '安卓电视宿主' : '安卓宿主' : plat);
    var hostTxt = p.host && p.host !== plat && p.host !== label ? ' · ' + p.host : '';
    $('platBadge').textContent = label + hostTxt + ' · 视口' + window.innerWidth + '×' + window.innerHeight;
    $('platBadge').className = 'badge' + (p.present ? ' native' : '');
    $('engineBadge').textContent = '播放引擎 ' + (p.hlsJs ? p.mse ? 'hls.js 就绪' : 'hls.js（无 MSE）' : '系统播放器') + (p.nativeVideo ? ' + 原生' : '');
  }

  // 窗口尺寸变化时刷新顶栏的"视口 W×H"，否则拖大窗口后徽章还写着旧尺寸
  var _vpTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(_vpTimer);
    _vpTimer = setTimeout(updatePlatform, 250);
    // 横竖屏切换后重写一次 object-fit：部分安卓 WebView 旋转时不重算替换元素的适配，
    // 画面会被拉变形或只显示一部分；重写样式即可让内核重新算一遍。
    var v = $('video');
    if (v) v.style.objectFit = state.ratio || 'contain';
  });

  /* ---------- 启动 ---------- */
  function boot() {
    // 标题后的版本号 + 宿主下载进度通道
    var verEl = $('appVer');
    if (verEl) {
      verEl.textContent = 'v' + APP_VERSION + ' ' + VARIANT_LABEL;
      verEl.title = '当前程序版本 v' + APP_VERSION + '（' + VARIANT_LABEL + '）';
    }
    bindUpdateProgress();
    // 只有本机从未存过频道数据（首次运行）才放示例流；已管理过则尊重用户的选择，包括清空
    if (!load()) seedSample();
    // 已经导入过源（或用户关过一次欢迎页）就别再弹欢迎卡：HTML 里它默认是可见的
    if (allChannels().length || idleSeen()) $('ovIdle').classList.add('hidden');
    document.body.classList.toggle('tv', state.tvMode);
    if (state.tvMode) $('btnTv').textContent = '退出电视模式';
    bind();
    renderGroups();
    renderList();
    updatePlatform();
    TVBridge.onReady(function () {
      updatePlatform();
      toast('宿主已接管，原生能力可用', 'ok');
    });
    // 启动恢复：记住的上次频道自动续播（两端一致）；已删/已清空则回落到首行聚焦
    setTimeout(function () {
      var last = currentChannel();
      if (last) {
        // ① 先把左侧定位到上次频道所在分组，并清掉会把它滤掉的搜索/失效过滤
        state.activeGroup = last.group || '全部';
        state.query = '';
        $('searchBox').value = '';
        state.healthFilter = 'all';
        state.hideDead = false;
        state.hideFail = false;
        renderGroups();
        renderList();
        // ② 计算可见列表并起播（playAt 内部会重建列表 DOM）
        var list = visibleChannels();
        var idx = list.indexOf(last);
        playAt(list.length ? list : [last], last);
        // ③ playAt 之后重新取行，才能标记到真实存在的节点并滚动定位
        var rows = document.querySelectorAll('.list .ch');
        var idxFocus = idx >= 0 && rows[idx] ? rows[idx] : document.querySelector('.list .ch');
        if (idxFocus) _mark(idxFocus);
        toast('已恢复上次频道：' + last.name, 'ok');
      }
      // 启动后的默认焦点：欢迎层还开着就落它第一个按钮，否则直接落画面
      // （画面是遥控器的主状态：左右快退快进、上下跳顶栏/播控栏，OK 播放暂停）
      var idle = $('ovIdle');
      var startFocus = null;
      if (idle && !idle.classList.contains('hidden')) {
        var b = visibleOf(idle.querySelectorAll('.focusable'));
        startFocus = b[0] || null;
      }
      if (!startFocus) startFocus = $('screen') || document.querySelector('.list .ch');
      if (startFocus) _mark(startFocus);
    }, 100);
    var p = TVBridge.probe();
    if (!p.present && location.protocol === 'file:') {
      toast('浏览器直接双击打开：部分频道可能因跨域受限，建议用 Windows exe 或安卓 apk 运行', 'err');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);else boot();
})();