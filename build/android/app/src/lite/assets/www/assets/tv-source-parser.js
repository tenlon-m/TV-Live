function _createForOfIteratorHelper(r, t) { var e = "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (!e) { if (Array.isArray(r) || (e = _unsupportedIterableToArray(r)) || t && r && "number" == typeof r.length) { e && (r = e); var _n = 0, F = function F() {}; return { s: F, n: function n() { return _n >= r.length ? { done: !0 } : { done: !1, value: r[_n++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var o, a = !0, i = !1; return { s: function s() { e = e.call(r); }, n: function n() { var r = e.next(); return a = r.done, r; }, e: function e(r) { i = !0, o = r; }, f: function f() { try { if (!a) { var r = e.return; if (null != r && (r = r.call(e), Object(r) !== r)) throw TypeError("iterator result is not an object"); } } finally { if (i) throw o; } } }; }
function _unsupportedIterableToArray(r, a) { if (r) { if ("string" == typeof r) return _arrayLikeToArray(r, a); var t = {}.toString.call(r).slice(8, -1); return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
/* SECTION: parser
 * 频道清单解析器：M3U/M3U8、TXT（名称,地址）、JSON 三种格式统一识别。
 * 纯函数，返回 {ok, format, channels[], warnings[]}，不触碰 DOM。
 */
window.TVParser = function () {
  'use strict';

  // 从 #EXTINF 行提取属性与显示名
  function parseExtinf(line) {
    var out = {
      name: '',
      group: '',
      logo: '',
      id: '',
      tvgName: '',
      raw: line
    };
    // 属性形如 group-title="央视" tvg-id="cctv1" tvg-logo="http://…"
    var attr = function attr(key) {
      var m = line.match(new RegExp(key + '="([^"]*)"', 'i'));
      return m ? m[1].trim() : '';
    };
    out.group = attr('group-title');
    out.id = attr('tvg-id');
    out.logo = attr('tvg-logo');
    out.tvgName = attr('tvg-name');
    // 逗号后的显示名：#EXTINF:-1 ...,频道名
    var tail = line.split(',');
    if (tail.length > 1) out.name = tail.slice(1).join(',').trim();
    if (!out.name) out.name = out.tvgName;
    return out;
  }
  function looksLikeResource(s) {
    // 地址允许：带协议前缀、协议相对(//)、本机路径(file/udp/rtp) 或 单纯的 .m3u8/.ts 等文件名
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(s)) return true;
    if (/^\/\//.test(s)) return true;
    if (/^(udp|rtp|multicast):\/?/i.test(s)) return true;
    if (/\.(m3u8|m3u|ts|mp4|flv|mkv|mpd|mpegts)([?#]|$)/i.test(s)) return true;
    return false;
  }
  function pushChannel(list, meta, url) {
    if (!url) return;
    var name = meta.name || meta.tvgName || guessName(url);
    list.push({
      num: meta.num || 0,
      name: name,
      group: meta.group || '未分组',
      logo: meta.logo || '',
      url: url,
      tvgId: meta.id || '',
      note: meta.note || ''
    });
  }
  function guessName(url) {
    try {
      var clean = String(url).split('?')[0].split('#')[0];
      var last = clean.split('/').filter(Boolean).pop() || clean;
      return last.replace(/\.(m3u8|ts|mp4|flv|mkv)$/i, '') || '未命名频道';
    } catch (e) {
      return '未命名频道';
    }
  }

  // 协议判定：供播放层决定走哪条通道
  function schemeOf(url) {
    var m = String(url).trim().match(/^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//);
    if (!m) return 'http';
    var s = m[1].toLowerCase();
    if (s === 'dvb' || s === 'iptv' || s === 'rtp') return s;
    if (s === 'rtsp' || s === 'rtmp' || s === 'rtmps') return s;
    if (s === 'https') return 'https';
    return 'http';
  }
  function isHlsUrl(url) {
    var u = String(url).split('?')[0].split('#')[0].toLowerCase();
    return u.endsWith('.m3u8') || u.includes('m3u8');
  }

  /* ---------- M3U ---------- */
  function parseM3U(text, channels, warn) {
    var lines = text.split(/\r?\n/);
    var pending = null;
    var trackNum = 0;
    // 记录 #EXTVLCOPT / #EXTGRP 之类辅助信息
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i];
      var line = raw.trim();
      if (!line) continue;
      if (/^#EXTINF/i.test(line)) {
        pending = parseExtinf(line);
        continue;
      }
      if (/^#EXTGRP/i.test(line)) {
        var g = line.split(':').slice(1).join(':').trim();
        if (g) {
          if (!pending) pending = {
            name: ''
          };
          pending.group = g;
        }
        continue;
      }
      if (/^#KODIPROP|^#EXTVLCOPT|^#EXT-X-/i.test(line)) continue;
      if (line.startsWith('#')) {
        // 部分清单用 "# 说明:xxx" 存备注
        var cm = line.match(/^#\s*(?:说明|note|desc)[:：]\s*(.+)$/i);
        if (cm && pending) pending.note = cm[1];
        continue;
      }
      // 非注释行视为地址；不像地址的行按说明文字跳过
      if (!looksLikeResource(line)) {
        warn.push('已忽略不像播放地址的内容：' + line.slice(0, 30));
        continue;
      }
      trackNum++;
      var meta = pending || {
        name: ''
      };
      meta.num = meta.num || trackNum;
      pushChannel(channels, meta, line);
      pending = null;
    }
    if (pending && !channels.length) warn.push('清单里有频道名但缺少地址，最后一条已忽略');
    return channels;
  }

  /* ---------- TXT：名称,地址  或  分组,名称,地址 ---------- */
  function parseTxt(text, channels, warn) {
    var lines = text.split(/\r?\n/);
    var n = 0;
    var _iterator = _createForOfIteratorHelper(lines),
      _step;
    try {
      for (_iterator.s(); !(_step = _iterator.n()).done;) {
        var raw = _step.value;
        var line = raw.trim();
        if (!line || line.startsWith('#') || line.startsWith('//')) continue;
        // 支持中英文逗号；地址本身不含逗号
        var parts = line.split(/[,，]/).map(function (s) {
          return s.trim();
        }).filter(Boolean);
        if (parts.length < 2) {
          warn.push('跳过无法识别的行：' + line.slice(0, 40));
          continue;
        }
        var group = '未分组',
          name = '',
          url = '';
        if (parts.length === 2) {
          name = parts[0];
          url = parts[1];
        } else {
          // 末段是地址，倒数第二段是频道名，其余合并为分组
          url = parts[parts.length - 1];
          name = parts[parts.length - 2];
          group = parts.slice(0, parts.length - 2).join('/');
        }
        if (!/^https?:\/\//i.test(url) && !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//i.test(url)) {
          warn.push('第 ' + (n + 1) + ' 行的地址缺少协议前缀，已按 http:// 补全');
          url = 'http://' + url;
        }
        n++;
        pushChannel(channels, {
          name: name,
          group: group,
          num: n
        }, url);
      }
    } catch (err) {
      _iterator.e(err);
    } finally {
      _iterator.f();
    }
    return channels;
  }

  /* ---------- JSON ---------- */
  function parseJson(text, channels, warn) {
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return {
        ok: false,
        error: 'JSON 解析失败：' + e.message
      };
    }
    var arr = Array.isArray(data) ? data : data && Array.isArray(data.channels) ? data.channels : data && Array.isArray(data.list) ? data.list : null;
    if (!arr) return {
      ok: false,
      error: 'JSON 需要是频道数组，或含 channels / list 数组字段'
    };
    arr.forEach(function (c, i) {
      if (!c) return;
      var url = c.url || c.src || c.link || c.address || '';
      if (!url) {
        warn.push('第 ' + (i + 1) + ' 条缺少 url，已跳过');
        return;
      }
      pushChannel(channels, {
        num: c.num || c.no || c.number || i + 1,
        name: c.name || c.title || c.titleName || '',
        group: c.group || c.groupTitle || c.category || '未分组',
        logo: c.logo || c.tvgLogo || c.icon || '',
        note: c.note || c.desc || ''
      }, url);
    });
    return {
      ok: true
    };
  }

  /* ---------- 自动识别并解析 ---------- */
  function detect(text) {
    var t = String(text || '').trim();
    if (!t) return 'empty';
    if (/^#EXTM3U/i.test(t) || /#EXTINF/i.test(t)) return 'm3u';
    if (t[0] === '{' || t[0] === '[') return 'json';
    // 多数行含 http 且以逗号分隔 → txt
    var sample = t.split(/\r?\n/).filter(function (l) {
      return l.trim();
    }).slice(0, 5);
    var urlish = sample.filter(function (l) {
      return /https?:\/\/|[a-zA-Z]+:\/\//i.test(l);
    }).length;
    if (urlish >= Math.ceil(sample.length / 2)) return 'txt';
    return 'm3u';
  }
  function parse(text) {
    var channels = [];
    var warnings = [];
    var fmt = detect(text);
    if (fmt === 'empty') return {
      ok: false,
      error: '内容为空',
      format: 'empty',
      channels: [],
      warnings: []
    };
    var res = {
      ok: true
    };
    if (fmt === 'm3u') parseM3U(text, channels, warnings);else if (fmt === 'txt') parseTxt(text, channels, warnings);else res = parseJson(text, channels, warnings);
    if (!res.ok) return {
      ok: false,
      error: res.error,
      format: fmt,
      channels: [],
      warnings: warnings
    };
    if (!channels.length) return {
      ok: false,
      error: '未解析到任何频道，请检查格式',
      format: fmt,
      channels: [],
      warnings: warnings
    };

    // 统计分组与协议，供 UI 反馈
    var groups = {};
    var schemes = {};
    channels.forEach(function (c) {
      groups[c.group] = (groups[c.group] || 0) + 1;
      var s = schemeOf(c.url);
      schemes[s] = (schemes[s] || 0) + 1;
    });
    return {
      ok: true,
      format: fmt,
      channels: channels,
      warnings: warnings,
      stats: {
        total: channels.length,
        groups: groups,
        schemes: schemes
      }
    };
  }

  /* ---------- 导出为 M3U ---------- */
  function toM3U(channels) {
    var out = ['#EXTM3U'];
    channels.forEach(function (c) {
      var attr = '#EXTINF:-1 tvg-id="' + (c.tvgId || '') + '" tvg-name="' + c.name + '" tvg-logo="' + (c.logo || '') + '" group-title="' + c.group + '",' + c.name;
      out.push(attr);
      if (c.note) out.push('# 说明:' + c.note);
      out.push(c.url);
    });
    return out.join('\n');
  }
  return {
    parse: parse,
    toM3U: toM3U,
    detect: detect,
    schemeOf: schemeOf,
    isHlsUrl: isHlsUrl,
    guessName: guessName
  };
}();