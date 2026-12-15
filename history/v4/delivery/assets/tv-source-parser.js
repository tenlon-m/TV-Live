/* SECTION: parser
 * 频道清单解析器：M3U/M3U8、TXT（名称,地址）、JSON 三种格式统一识别。
 * 纯函数，返回 {ok, format, channels[], warnings[]}，不触碰 DOM。
 */
window.TVParser = (function () {
  'use strict';

  // 从 #EXTINF 行提取属性与显示名
  function parseExtinf(line) {
    const out = { name: '', group: '', logo: '', id: '', tvgName: '', raw: line };
    // 属性形如 group-title="央视" tvg-id="cctv1" tvg-logo="http://…"
    const attr = (key) => {
      const m = line.match(new RegExp(key + '="([^"]*)"', 'i'));
      return m ? m[1].trim() : '';
    };
    out.group = attr('group-title');
    out.id = attr('tvg-id');
    out.logo = attr('tvg-logo');
    out.tvgName = attr('tvg-name');
    // 逗号后的显示名：#EXTINF:-1 ...,频道名
    const tail = line.split(',');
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
    const name = meta.name || meta.tvgName || guessName(url);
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
      const clean = String(url).split('?')[0].split('#')[0];
      const last = clean.split('/').filter(Boolean).pop() || clean;
      return last.replace(/\.(m3u8|ts|mp4|flv|mkv)$/i, '') || '未命名频道';
    } catch (e) { return '未命名频道'; }
  }

  // 协议判定：供播放层决定走哪条通道
  function schemeOf(url) {
    const m = String(url).trim().match(/^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//);
    if (!m) return 'http';
    const s = m[1].toLowerCase();
    if (s === 'dvb' || s === 'iptv' || s === 'rtp') return s;
    if (s === 'rtsp' || s === 'rtmp' || s === 'rtmps') return s;
    if (s === 'https') return 'https';
    return 'http';
  }

  function isHlsUrl(url) {
    const u = String(url).split('?')[0].split('#')[0].toLowerCase();
    return u.endsWith('.m3u8') || u.includes('m3u8');
  }

  /* ---------- M3U ---------- */
  function parseM3U(text, channels, warn) {
    const lines = text.split(/\r?\n/);
    let pending = null;
    let trackNum = 0;
    // 记录 #EXTVLCOPT / #EXTGRP 之类辅助信息
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const line = raw.trim();
      if (!line) continue;
      if (/^#EXTINF/i.test(line)) {
        pending = parseExtinf(line);
        continue;
      }
      if (/^#EXTGRP/i.test(line)) {
        const g = line.split(':').slice(1).join(':').trim();
        if (g) { if (!pending) pending = { name: '' }; pending.group = g; }
        continue;
      }
      if (/^#KODIPROP|^#EXTVLCOPT|^#EXT-X-/i.test(line)) continue;
      if (line.startsWith('#')) {
        // 部分清单用 "# 说明:xxx" 存备注
        const cm = line.match(/^#\s*(?:说明|note|desc)[:：]\s*(.+)$/i);
        if (cm && pending) pending.note = cm[1];
        continue;
      }
      // 非注释行视为地址；不像地址的行按说明文字跳过
      if (!looksLikeResource(line)) {
        warn.push('已忽略不像播放地址的内容：' + line.slice(0, 30));
        continue;
      }
      trackNum++;
      const meta = pending || { name: '' };
      meta.num = meta.num || trackNum;
      pushChannel(channels, meta, line);
      pending = null;
    }
    if (pending && !channels.length) warn.push('清单里有频道名但缺少地址，最后一条已忽略');
    return channels;
  }

  /* ---------- TXT：名称,地址  或  分组,名称,地址 ---------- */
  function parseTxt(text, channels, warn) {
    const lines = text.split(/\r?\n/);
    let n = 0;
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#') || line.startsWith('//')) continue;
      // 支持中英文逗号；地址本身不含逗号
      const parts = line.split(/[,，]/).map(s => s.trim()).filter(Boolean);
      if (parts.length < 2) { warn.push('跳过无法识别的行：' + line.slice(0, 40)); continue; }
      let group = '未分组', name = '', url = '';
      if (parts.length === 2) { name = parts[0]; url = parts[1]; }
      else {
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
      pushChannel(channels, { name: name, group: group, num: n }, url);
    }
    return channels;
  }

  /* ---------- JSON ---------- */
  function parseJson(text, channels, warn) {
    let data;
    try { data = JSON.parse(text); }
    catch (e) { return { ok: false, error: 'JSON 解析失败：' + e.message }; }
    const arr = Array.isArray(data) ? data
      : (data && Array.isArray(data.channels)) ? data.channels
      : (data && Array.isArray(data.list)) ? data.list : null;
    if (!arr) return { ok: false, error: 'JSON 需要是频道数组，或含 channels / list 数组字段' };
    arr.forEach((c, i) => {
      if (!c) return;
      const url = c.url || c.src || c.link || c.address || '';
      if (!url) { warn.push('第 ' + (i + 1) + ' 条缺少 url，已跳过'); return; }
      pushChannel(channels, {
        num: c.num || c.no || c.number || (i + 1),
        name: c.name || c.title || c.titleName || '',
        group: c.group || c.groupTitle || c.category || '未分组',
        logo: c.logo || c.tvgLogo || c.icon || '',
        note: c.note || c.desc || ''
      }, url);
    });
    return { ok: true };
  }

  /* ---------- 自动识别并解析 ---------- */
  function detect(text) {
    const t = String(text || '').trim();
    if (!t) return 'empty';
    if (/^#EXTM3U/i.test(t) || /#EXTINF/i.test(t)) return 'm3u';
    if (t[0] === '{' || t[0] === '[') return 'json';
    // 多数行含 http 且以逗号分隔 → txt
    const sample = t.split(/\r?\n/).filter(l => l.trim()).slice(0, 5);
    const urlish = sample.filter(l => /https?:\/\/|[a-zA-Z]+:\/\//i.test(l)).length;
    if (urlish >= Math.ceil(sample.length / 2)) return 'txt';
    return 'm3u';
  }

  function parse(text) {
    const channels = [];
    const warnings = [];
    const fmt = detect(text);
    if (fmt === 'empty') return { ok: false, error: '内容为空', format: 'empty', channels: [], warnings: [] };

    let res = { ok: true };
    if (fmt === 'm3u') parseM3U(text, channels, warnings);
    else if (fmt === 'txt') parseTxt(text, channels, warnings);
    else res = parseJson(text, channels, warnings);
    if (!res.ok) return { ok: false, error: res.error, format: fmt, channels: [], warnings: warnings };

    if (!channels.length) return { ok: false, error: '未解析到任何频道，请检查格式', format: fmt, channels: [], warnings: warnings };

    // 统计分组与协议，供 UI 反馈
    const groups = {};
    const schemes = {};
    channels.forEach(c => {
      groups[c.group] = (groups[c.group] || 0) + 1;
      const s = schemeOf(c.url);
      schemes[s] = (schemes[s] || 0) + 1;
    });
    return {
      ok: true, format: fmt, channels: channels, warnings: warnings,
      stats: { total: channels.length, groups: groups, schemes: schemes }
    };
  }

  /* ---------- 导出为 M3U ---------- */
  function toM3U(channels) {
    const out = ['#EXTM3U'];
    channels.forEach(c => {
      const attr = '#EXTINF:-1 tvg-id="' + (c.tvgId || '') + '" tvg-name="' + c.name +
        '" tvg-logo="' + (c.logo || '') + '" group-title="' + c.group + '",' + c.name;
      out.push(attr);
      if (c.note) out.push('# 说明:' + c.note);
      out.push(c.url);
    });
    return out.join('\n');
  }

  return {
    parse: parse, toM3U: toM3U, detect: detect,
    schemeOf: schemeOf, isHlsUrl: isHlsUrl, guessName: guessName
  };
})();
