/* SECTION: ui
 * 界面层：频道库管理、导入流程、遥控器焦点导航、数字选台、状态提示。
 * 数据落 localStorage（宿主可用 TVStore 覆盖为原生存储）。
 */
(function () {
  'use strict';

  const KEY = 'tv-liv…e-v1';
  const $ = id => document.getElementById(id);

  /* ---------- 状态 ---------- */
  const state = {
    sources: [],        // [{id,name,addedAt,enabled,channels:[]}]
    activeGroup: '全部',
    query: '',
    currentId: null,
    tvMode: false,
    ratio: 'contain',
    digitBuffer: '',
    digitTimer: null
  };

  function allChannels() {
    const out = [];
    state.sources.forEach(s => { if (s.enabled !== false) s.channels.forEach(c => out.push(Object.assign({ srcId: s.id, srcName: s.name }, c))); });
    return out;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        sources: state.sources, tvMode: state.tvMode, currentId: state.currentId
      }));
    } catch (e) { toast('本地存储写入失败（空间不足或被禁用）', 'err'); }
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      // 只要本机有过频道记录就完全尊重，空数组=用户主动清空，不再塞示例流回去
      if (d && Array.isArray(d.sources)) {
        state.sources = d.sources; state.tvMode = !!d.tvMode; state.currentId = d.currentId || null;
        return true;
      }
    } catch (e) { }
    return false;
  }
  function seedSample() {
    const s = window.TV_SAMPLE_SOURCE;
    state.sources = [{
      id: s.id, name: s.name, addedAt: s.addedAt, enabled: true,
      channels: s.channels.map((c, i) => Object.assign({ tvgId: '', num: c.num || i + 1 }, c))
    }];
    save();
  }

  /* ---------- 提示条 ---------- */
  function toast(msg, kind) {
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    $('toast').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = '.4s'; setTimeout(() => el.remove(), 400); }, 2600);
  }

  /* ---------- 分组与列表 ---------- */
  function groupList() {
    const gs = ['全部'];
    const seen = {};
    allChannels().forEach(c => { if (c.group && !seen[c.group]) { seen[c.group] = 1; gs.push(c.group); } });
    return gs;
  }

  function visibleChannels() {
    let list = allChannels();
    if (state.activeGroup !== '全部') list = list.filter(c => c.group === state.activeGroup);
    const q = state.query.trim().toLowerCase();
    if (q) list = list.filter(c => (c.name + ' ' + c.num + ' ' + c.group).toLowerCase().includes(q));
    return list;
  }

  function renderGroups() {
    const box = $('groups');
    box.innerHTML = '';
    groupList().forEach(g => {
      const b = document.createElement('button');
      b.className = 'chip focusable' + (g === state.activeGroup ? ' on' : '');
      b.textContent = g;
      b.onclick = () => { state.activeGroup = g; renderGroups(); renderList(); Focus.refocus(); };
      box.appendChild(b);
    });
  }

  function renderList() {
    const list = visibleChannels();
    const box = $('list');
    box.innerHTML = '';
    $('countBadge').textContent = allChannels().length + ' 个频道';
    if (!list.length) {
      const box2 = document.createElement('div');
      box2.className = 'empty';
      const h = document.createElement('h4'); h.textContent = allChannels().length ? '没有匹配的频道' : '频道库是空的';
      const p = document.createElement('p');
      p.textContent = allChannels().length
        ? '当前筛选条件下没有频道，试试切换分组或清空搜索框。'
        : '点右上角「导入频道源」，粘贴或选择你自己的 M3U / TXT / JSON 清单。';
      box2.appendChild(h); box2.appendChild(p);
      if (!allChannels().length) {
        const b = document.createElement('button');
        b.className = 'btn sm focusable'; b.style.marginTop = '12px';
        b.textContent = '重新载入示例测试流';
        b.onclick = () => { seedSample(); renderGroups(); renderList(); toast('已重新载入示例测试流', 'ok'); };
        box2.appendChild(b);
      }
      box.appendChild(box2);
      return;
    }
    list.forEach((c, idx) => {
      const row = document.createElement('div');
      row.className = 'ch focusable' + (c.id && c.id === state.currentId ? ' on' : '');
      row.dataset.idx = idx;
      const isCur = state.currentId && (c.srcId + '|' + c.url + '|' + c.name) === state.currentId;
      if (isCur) row.classList.add('on');

      const no = document.createElement('div'); no.className = 'no'; no.textContent = c.num || idx + 1;
      const logo = document.createElement('div'); logo.className = 'logo';
      if (c.logo) {
        const im = document.createElement('img'); im.alt = ''; im.src = c.logo;
        im.onerror = () => { im.remove(); logo.textContent = (c.name || '').slice(0, 2); };
        logo.appendChild(im);
      } else logo.textContent = (c.name || '').slice(0, 2);

      const meta = document.createElement('div'); meta.className = 'meta';
      const nm = document.createElement('div'); nm.className = 'name'; nm.textContent = c.name || '未命名';
      const sub = document.createElement('div'); sub.className = 'sub';
      sub.textContent = c.group + ' · ' + TVParser.schemeOf(c.url).toUpperCase() + (c.srcName ? ' · ' + c.srcName : '');
      meta.appendChild(nm); meta.appendChild(sub);

      const hd = document.createElement('span'); hd.className = 'hd';
      hd.textContent = TVParser.isHlsUrl(c.url) ? 'HLS' : '直连';

      row.appendChild(no); row.appendChild(logo); row.appendChild(meta); row.appendChild(hd);
      row.onclick = () => playAt(list, c);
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
    ['ovIdle', 'ovLoading', 'ovError'].forEach(o => $(o).classList.toggle('hidden', o !== id));
    $('osd').classList.toggle('hidden', id === 'ovIdle');
  }

  TVPlayer.on((st, d, s) => {
    const cur = s.current;
    $('osdName').textContent = cur ? cur.name : '—';
    $('osdGroup').textContent = cur ? cur.group : '—';
    const stEl = $('osdState');
    if (st === 'loading') {
      showOverlay('ovLoading');
      $('loadName').textContent = cur ? cur.name : '加载中';
      $('loadStep').textContent = '解析播放列表 · 引擎 ' + (TVBridge.isHostPresent() ? '宿主优先' : 'hls.js/系统');
      stEl.textContent = '接入中…'; stEl.className = 'st';
    } else if (st === 'playing') {
      showOverlay('');
      $('osd').classList.remove('hidden');
      $('btnPlay').textContent = '⏸';
      stEl.textContent = '播放中 · ' + (d.engine || TVPlayer.engineLabel()) + (d.levels ? ' · ' + d.levels + ' 档码率' : '');
      stEl.className = 'st';
      $('engineBadge').textContent = '播放引擎 ' + (d.engine || TVPlayer.engineLabel());
    } else if (st === 'retrying') {
      $('loadStep').textContent = d.err; showOverlay('ovLoading');
      stEl.textContent = d.err; stEl.className = 'st';
    } else if (st === 'paused') {
      $('btnPlay').textContent = '▶'; stEl.textContent = '已暂停'; stEl.className = 'st';
    } else if (st === 'error') {
      showOverlay('ovError');
      $('errDetail').textContent = d.err || '未知错误';
      $('btnPlay').textContent = '▶';
      stEl.textContent = '失败'; stEl.className = 'st err';
      toast(d.err ? d.err.slice(0, 60) : '播放失败', 'err');
    } else if (st === 'idle') {
      showOverlay('ovIdle');
    }
  });

  /* ---------- 导入面板 ---------- */
  function openImport(tab) {
    $('importModal').classList.remove('hidden');
    if (tab) switchTab(tab); else switchTab($('importModal').querySelector('.tab.on').dataset.tab);
    Focus.refocus();
  }
  function closeImport() { $('importModal').classList.add('hidden'); Focus.refocus(); }
  function switchTab(name) {
    $('importModal').querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === name));
    $('importModal').querySelectorAll('[data-pane]').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== name));
    if (name === 'src') renderSources();
    if (name === 'api') $('apiDoc').textContent = (window.TV_BRIDGE_DOC || '') + '\n\n能力探测：\n' +
      TVPlayer.selfTest().map(r => '· ' + r[0] + '：' + r[1]).join('\n');
  }

  function renderSources() {
    const box = $('srcList');
    box.innerHTML = '';
    if (!state.sources.length) { box.innerHTML = '<p class="hint">还没有导入任何频道源。</p>'; return; }
    state.sources.forEach(s => {
      const row = document.createElement('div'); row.className = 'srcrow';
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = s.name;
      if (s.enabled === false) nm.style.opacity = '.45';
      const ct = document.createElement('div'); ct.className = 'ct'; ct.textContent = s.channels.length + ' 频道 · ' + (s.addedAt || '');
      const tg = document.createElement('button'); tg.className = 'btn sm focusable';
      tg.textContent = s.enabled === false ? '启用' : '停用';
      tg.onclick = () => { s.enabled = s.enabled === false; save(); renderSources(); renderGroups(); renderList(); };
      const del = document.createElement('button'); del.className = 'btn sm ghost focusable'; del.textContent = '删除';
      del.onclick = () => {
        state.sources = state.sources.filter(x => x.id !== s.id);
        save(); renderSources(); renderGroups(); renderList(); toast('已删除「' + s.name + '」', 'ok');
      };
      row.appendChild(nm); row.appendChild(ct); row.appendChild(tg); row.appendChild(del);
      box.appendChild(row);
    });
  }

  // 导入结果统一处理
  function applyImport(text, replace, label) {
    const r = TVParser.parse(text);
    if (!r.ok) { toast(r.error, 'err'); return false; }
    const src = {
      id: 'src-' + Date.now(),
      name: label || ('导入 ' + new Date().toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })),
      addedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      enabled: true,
      channels: r.channels
    };
    if (replace) state.sources = [src]; else state.sources.push(src);
    save();
    state.activeGroup = '全部'; state.query = ''; $('searchBox').value = '';
    renderGroups(); renderList();
    const gk = Object.keys(r.stats.groups);
    let msg = '导入成功：' + r.stats.total + ' 个频道，' + gk.length + ' 个分组（识别为 ' + r.format.toUpperCase() + '）';
    toast(msg, 'ok');
    if (r.warnings.length) toast('注意：' + r.warnings.slice(0, 2).join('；'), 'err');
    const bad = Object.keys(r.stats.schemes).filter(s => ['dvb', 'iptv', 'rtsp', 'rtmp', 'rtp'].includes(s));
    if (bad.length) toast('含 ' + bad.join('/') + ' 地址 ' + bad.reduce((a, s) => a + r.stats.schemes[s], 0) + ' 条，需原生宿主播放', 'err');
    return true;
  }

  /* ---------- 遥控器焦点导航 ---------- */
  const Focus = {
    items: [], idx: -1,
    collect() {
      const sel = '.focusable';
      this.items = Array.prototype.slice.call(document.querySelectorAll(sel))
        .filter(el => el.offsetParent !== null && !el.closest('.hidden'));
      // 列表按可见顺序，频道行加入
      const rows = Array.prototype.slice.call(document.querySelectorAll('.list .ch'));
      this.items = this.items.filter(el => !el.classList.contains('ch'));
      const panel = Array.prototype.slice.call(document.querySelectorAll('.panel .focusable'));
      const groups = Array.prototype.slice.call(document.querySelectorAll('.groups .chip'));
      const ctl = Array.prototype.slice.call(document.querySelectorAll('.controls .focusable'));
      return { panel: panel.concat(rows).filter(Boolean), groups: groups, ctl: ctl, rows: rows };
    },
    current() { return document.activeElement; },
    refocus() {
      const a = this.current();
      if (a && a.classList && a.classList.contains('focused')) mark(a);
    },
    move(dir, zone) {
      // zone: 'panel' | 'controls'
      const groups = Array.prototype.slice.call(document.querySelectorAll('.groups .chip'));
      const rows = Array.prototype.slice.call(document.querySelectorAll('.list .ch'));
      const ctl = Array.prototype.slice.call(document.querySelectorAll('.controls .focusable')).filter(el => el.offsetParent !== null);
      const panelEls = groups.concat(rows);
      const cur = document.activeElement;

      let pool, idx;
      if (zone === 'controls') { pool = ctl; idx = pool.indexOf(cur); }
      else { pool = panelEls; idx = pool.indexOf(cur); }

      if (dir === 'up' || dir === 'down') {
        if (zone === 'controls' && dir === 'up') {
          if (panelEls.length) return focusEl(panelEls[Math.max(0, panelEls.length - 1)], true);
          if (groups.length) return focusEl(groups[0], true);
        }
        if (!pool.length) return;
        if (idx < 0) idx = dir === 'down' ? -1 : pool.length;
        const next = pool[Math.min(pool.length - 1, Math.max(0, idx + (dir === 'down' ? 1 : -1)))];
        return focusEl(next, dir === 'down' && pool === rows);
      }
      // 左右
      if (dir === 'right' && zone === 'panel' && cur && cur.classList.contains('chip')) {
        const i = groups.indexOf(cur);
        if (i >= 0 && i < groups.length - 1) return focusEl(groups[i + 1]);
      }
      if (dir === 'left' && zone === 'panel' && cur && cur.classList.contains('chip')) {
        const i = groups.indexOf(cur);
        if (i > 0) return focusEl(groups[i - 1]);
      }
      if (dir === 'right' && zone === 'panel') { if (ctl.length) return focusEl(ctl[0], false, 'controls'); }
      if (dir === 'left' && zone === 'controls') {
        if (panelEls.length) return focusEl(panelEls[Math.min(panelEls.length - 1, Math.max(0, rows.indexOf(cur)))] || panelEls[0], false, 'panel');
      }
      if (dir === 'right' && zone === 'controls') {
        const j = ctl.indexOf(cur); if (j >= 0 && j < ctl.length - 1) return focusEl(ctl[j + 1], false, 'controls');
      }
      if (dir === 'left' && zone === 'controls') {
        const j = ctl.indexOf(cur); if (j > 0) return focusEl(ctl[j - 1], false, 'controls');
      }
    }
  };
  function mark(el) {
    document.querySelectorAll('.focused').forEach(x => x.classList.remove('focused'));
    if (!el) return;
    el.classList.add('focused');
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    if (el.closest('.list')) el.scrollIntoView({ block: 'nearest' });
  }
  function focusEl(el, playIfRow, forceZone) {
    if (!el) return;
    mark(el);
    if (playIfRow && el.classList.contains('ch')) {
      // 电视模式下焦点到频道行即换台（可关）
      if (state.tvMode) el.click();
    }
  }
  document.addEventListener('focusin', e => { if (e.target.classList) mark(e.target); });

  /* ---------- 键盘 / 遥控器 ---------- */
  const KEYMAP = {
    ArrowUp: ['up', 'panel'], ArrowDown: ['down', 'panel'],
    ArrowLeft: ['left', null], ArrowRight: ['right', null],
    Enter: ['ok', null], NumpadEnter: ['ok', null], Space: ['ok', null],
    Escape: ['back', null], Backspace: ['back', null],
    ContextMenu: ['menu', null], Menu: ['menu', null], F10: ['menu', null],
    MediaTrackNext: ['next', null], MediaTrackPrevious: ['prev', null],
    PageUp: ['prev', null], PageDown: ['next', null]
  };

  function activeZone() {
    const cur = document.activeElement;
    if (cur && cur.closest('.controls')) return 'controls';
    return 'panel';
  }

  function onKey(e) {
    // 输入框内不拦截方向键与数字
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    if (typing && !(e.code === 'Escape' || e.key === 'Escape')) return;

    const m = KEYMAP[e.key] || KEYMAP[e.code];
    if (m) {
      e.preventDefault();
      const [act, zone] = m;
      if (act === 'ok') {
        const cur = document.activeElement;
        if (cur && cur.click) cur.click();
        else if (!cur || cur.tagName === 'BODY') { TVPlayer.toggle(); }
      } else if (act === 'back') {
        if (!$('importModal').classList.contains('hidden')) closeImport();
        else if (!$('ovError').classList.contains('hidden')) showOverlay('');
      } else if (act === 'menu') openImport();
      else if (act === 'next') stepChannel(1);
      else if (act === 'prev') stepChannel(-1);
      else Focus.move(act, zone || activeZone());
      return;
    }
    if (/^[0-9]$/.test(e.key)) { digit(e.key); return; }
    if (e.key === '+' || e.key === 'ArrowVolumeUp') { bumpVol(.05); return; }
    if (e.key === '-') { bumpVol(-.05); return; }
  }

  function stepChannel(dir) {
    const list = visibleChannels();
    if (!list.length) return;
    let i = list.findIndex(c => (c.srcId + '|' + c.url + '|' + c.name) === state.currentId);
    i = (i < 0) ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
    const rows = document.querySelectorAll('.list .ch');
    if (rows[i]) { rows[i].scrollIntoView({ block: 'nearest' }); playAt(list, list[i]); mark(rows[i]); }
  }

  // 数字选台：按 num 匹配，缓冲 900ms
  function digit(d) {
    state.digitBuffer += d;
    clearTimeout(state.digitTimer);
    state.digitTimer = setTimeout(() => {
      const n = parseInt(state.digitBuffer, 10);
      state.digitBuffer = '';
      const list = allChannels();
      const hit = list.find(c => Number(c.num) === n);
      if (hit) {
        state.activeGroup = '全部'; state.query = ''; $('searchBox').value = '';
        renderGroups(); renderList();
        toast('选台 ' + n + ' → ' + hit.name, 'ok');
        playAt(list, hit);
        TVBridge.hostKey && TVBridge.hostKey('channel:' + n);
      } else toast('没有编号为 ' + n + ' 的频道', 'err');
    }, 900);
    toast('输入中：' + state.digitBuffer + d);
  }

  function bumpVol(dv) {
    const v = Math.max(0, Math.min(1, (TVPlayer.videoEl() ? TVPlayer.videoEl().volume : .8) + dv));
    TVPlayer.setVolume(v); $('vol').value = Math.round(v * 100);
    toast('音量 ' + Math.round(v * 100) + '%');
  }

  /* ---------- 绑定 ---------- */
  function bind() {
    $('btnImport').onclick = () => openImport();
    $('btnImport2').onclick = () => openImport();
    $('btnCloseImport').onclick = closeImport;
    $('importModal').onclick = e => { if (e.target === $('importModal')) closeImport(); };
    $('importModal').querySelectorAll('.tab').forEach(t => t.onclick = () => switchTab(t.dataset.tab));

    $('btnDemo').onclick = () => {
      const list = visibleChannels().length ? visibleChannels() : allChannels();
      const pick = list.find(c => /apple|bipbop/i.test(c.url)) || list[0];
      if (pick) { playAt(list, pick); toast('已播放示例测试流：' + pick.name, 'ok'); }
    };

    $('searchBox').oninput = e => { state.query = e.target.value; renderList(); };

    $('btnParsePaste').onclick = () => {
      const txt = $('pasteArea').value;
      if (!txt.trim()) { toast('请先粘贴清单内容', 'err'); return; }
      if (applyImport(txt, $('pasteReplace').checked, '粘贴导入')) closeImport();
    };

    $('dropZone').onclick = () => $('fileInput').click();
    $('fileInput').onchange = e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      $('fileName').textContent = '已选择：' + f.name + '（' + Math.round(f.size / 1024) + ' KB）';
      const fr = new FileReader();
      fr.onload = () => {
        window.__pendingFile = { name: f.name, text: String(fr.result || '') };
        toast('文件已读取，点「解析所选文件」完成导入', 'ok');
      };
      fr.onerror = () => toast('文件读取失败', 'err');
      fr.readAsText(f, 'utf-8');
    };
    ['dragenter', 'dragover'].forEach(ev => $('dropZone').addEventListener(ev, e => { e.preventDefault(); $('dropZone').style.borderColor = 'var(--accent2)'; }));
    ['dragleave', 'drop'].forEach(ev => $('dropZone').addEventListener(ev, e => { e.preventDefault(); $('dropZone').style.borderColor = ''; }));
    $('dropZone').addEventListener('drop', e => {
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => { window.__pendingFile = { name: f.name, text: String(fr.result || '') }; $('fileName').textContent = '已选择：' + f.name; toast('文件已读取，点「解析所选文件」', 'ok'); };
      fr.readAsText(f, 'utf-8');
    });
    $('btnParseFile').onclick = () => {
      const pf = window.__pendingFile;
      if (!pf) { toast('请先选择文件', 'err'); return; }
      if (applyImport(pf.text, $('fileReplace').checked, pf.name)) { window.__pendingFile = null; closeImport(); }
    };

    // 宿主原生文件对话框（Windows exe 可用；安卓走页面 <input type=file> 的系统选择器）
    $('btnHostFile').onclick = async () => {
      try {
        const r = await TVBridge.openFile();
        if (!r) { toast('当前宿主未提供原生对话框，请用上方「点击选择文件」', 'err'); return; }
        if (r.cancelled) return;
        if (r.text) { if (applyImport(r.text, $('fileReplace').checked, r.name || '清单文件')) closeImport(); return; }
        if (r.message) toast(r.message, 'err');
      } catch (e) { toast('原生选择失败：' + e.message, 'err'); }
    };

    /* 宿主推送的外部清单（安卓「用其他应用打开」/ intent 传入） */
    window.__tvHostFile = function (name, b64Text) {
      let text = '';
      try {
        const bin = atob(String(b64Text || ''));
        const u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        text = new TextDecoder('utf-8').decode(u);
      } catch (e) { toast('外部清单解码失败', 'err'); return; }
      if (applyImport(text, true, name || '外部清单')) {
        toast('已从外部打开的文件导入：' + name, 'ok');
        closeImport();
      }
    };

    $('btnFetchUrl').onclick = async () => {
      const u = $('urlInput').value.trim();
      if (!/^https?:\/\//i.test(u)) { toast('请输入 http(s) 开头的清单地址', 'err'); return; }
      toast('正在拉取…');
      try {
        const txt = await TVBridge.fetchPlaylist(u);
        if (applyImport(txt, $('urlReplace').checked, u.replace(/^https?:\/\//, '').slice(0, 30))) closeImport();
      } catch (e) {
        toast('拉取失败：' + e.message.slice(0, 70) + '（浏览器同源限制，建议在 exe/宿主内使用）', 'err');
      }
    };

    $('btnAddOne').onclick = () => {
      const name = $('oneName').value.trim(), url = $('oneUrl').value.trim();
      if (!name || !url) { toast('频道名称和地址都要填', 'err'); return; }
      let src = state.sources.find(s => s.id === 'manual');
      if (!src) { src = { id: 'manual', name: '手动添加', addedAt: '', enabled: true, channels: [] }; state.sources.push(src); }
      src.channels.push({
        num: Number($('oneNum').value) || (src.channels.length + 1),
        name: name, group: $('oneGroup').value.trim() || '手动添加',
        logo: $('oneLogo').value.trim(), url: url, tvgId: '', note: '手动单条'
      });
      save(); renderGroups(); renderList();
      ['oneName', 'oneUrl', 'oneLogo', 'oneNum'].forEach(i => $(i).value = '');
      toast('已添加：' + name, 'ok');
    };
    $('btnAddSrcOnly').onclick = () => {
      state.sources.push({ id: 'src-' + Date.now(), name: '空源（待粘贴）', addedAt: '', enabled: true, channels: [] });
      save(); renderSources(); renderList(); toast('已新建空源', 'ok');
    };

    $('btnExport').onclick = () => {
      const m3u = TVParser.toM3U(allChannels());
      const blob = new Blob([m3u], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'channels-export.m3u';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      toast('已导出 ' + allChannels().length + ' 个频道为 M3U', 'ok');
    };
    $('btnResetDemo').onclick = () => { seedSample(); renderGroups(); renderList(); switchTab('src'); toast('已恢复示例测试流', 'ok'); };
    // 清空全部需二次确认：遥控器上单键易误触，且频道多时重新导入麻烦
    let clearArmed = false, clearTimer = null;
    $('btnClearAll').onclick = () => {
      if (!state.sources.length) { toast('频道库已经是空的', 'err'); return; }
      if (!clearArmed) {
        clearArmed = true;
        $('btnClearAll').textContent = '确认清空 ' + allChannels().length + ' 个频道？';
        $('btnClearAll').classList.add('primary');
        clearTimeout(clearTimer);
        clearTimer = setTimeout(() => {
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
      const removed = allChannels().length;
      state.sources = []; state.currentId = null; save();
      TVPlayer.stop(); renderGroups(); renderList(); switchTab('src');
      toast('已清空 ' + removed + ' 个频道（重启后不会自动恢复示例）', 'ok');
    };

    $('btnProbe').onclick = () => { switchTab('api'); updatePlatform(); TVPlayer.selfTest().forEach(r => { }); toast('已重新探测宿主能力', 'ok'); };
    $('btnSelfTest').onclick = () => {
      const rows = TVPlayer.selfTest();
      $('apiDoc').textContent = window.TV_BRIDGE_DOC + '\n\n自检结果：\n' + rows.map(r => '· ' + r[0] + '：' + r[1]).join('\n');
      toast('自检完成，结果见面板', 'ok');
    };

    /* 播控 */
    $('btnPlay').onclick = () => {
      if (!state.currentId) { const l = visibleChannels(); if (l.length) playAt(l, l[0]); else toast('请先导入或选择频道', 'err'); return; }
      TVPlayer.toggle();
    };
    $('btnPrev').onclick = () => stepChannel(-1);
    $('btnNext').onclick = () => stepChannel(1);
    $('btnMute').onclick = () => {
      const v = TVPlayer.videoEl(); if (!v) return;
      v.muted = !v.muted; $('btnMute').textContent = v.muted ? '🔇' : '🔊';
    };
    $('vol').oninput = e => TVPlayer.setVolume(e.target.value / 100);
    $('btnRatio').onclick = () => {
      const v = TVPlayer.videoEl(); if (!v) return;
      state.ratio = state.ratio === 'contain' ? 'cover' : state.ratio === 'cover' ? 'fill' : 'contain';
      v.style.objectFit = state.ratio;
      $('btnRatio').textContent = '画面：' + ({ contain: '适应', cover: '裁满', fill: '拉伸' }[state.ratio]);
    };
    $('btnEngine').onclick = () => {
      const canNative = TVBridge.canNative();
      const order = canNative ? ['auto', 'hlsjs', 'video', 'native'] : ['auto', 'hlsjs', 'video'];
      const label = { auto: '自动', hlsjs: 'hls.js', video: '系统', native: '原生硬件解码' };
      let cur = TVPlayer.getEngine();
      if (!canNative && cur === 'native') cur = 'auto';
      const nx = order[(order.indexOf(cur) + 1) % order.length];
      TVPlayer.setEngine(nx);
      $('btnEngine').textContent = '引擎：' + label[nx];
      if (state.currentId) {
        const c = allChannels().find(x => (x.srcId + '|' + x.url + '|' + x.name) === state.currentId);
        if (c) TVPlayer.play(c);
      }
      toast('播放引擎：' + label[nx] + '（实际 ' + TVPlayer.engineLabel() + '）', 'ok');
    };
    $('btnRebuild').onclick = () => {
      const c = allChannels().find(x => (x.srcId + '|' + x.url + '|' + x.name) === state.currentId);
      if (!c) { toast('当前没有播放中的频道', 'err'); return; }
      TVPlayer.play(c); toast('已重建当前源');
    };
    $('btnRetry').onclick = () => {
      const c = allChannels().find(x => (x.srcId + '|' + x.url + '|' + x.name) === state.currentId);
      if (c) TVPlayer.play(c);
    };
    $('btnNextErr').onclick = () => { showOverlay(''); stepChannel(1); };
    $('btnCloseErr').onclick = () => showOverlay('');

    $('btnTv').onclick = () => {
      state.tvMode = !state.tvMode;
      document.body.classList.toggle('tv', state.tvMode);
      $('btnTv').textContent = state.tvMode ? '退出电视模式' : '电视模式';
      save();
      toast(state.tvMode ? '电视模式：字号放大、遥控器上下换台、焦点即选' : '已切回桌面模式', 'ok');
      Focus.refocus();
    };

    document.addEventListener('keydown', onKey);
    // 供宿主转发遥控器按键
    TVBridge.onKey(code => {
      const map = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter', back: 'Escape', menu: 'ContextMenu', next: 'MediaTrackNext', prev: 'MediaTrackPrevious' };
      const k = map[code];
      if (k) onKey({ key: k, code: k, target: document.body, preventDefault() { } });
    });

    // 播放中保持屏幕常亮
    TVPlayer.on(st => { TVBridge.wakeLock(st === 'playing'); });
  }

  function updatePlatform() {
    const p = TVBridge.probe();
    const plat = TVBridge.platform();
    const label = { windows: 'Windows 桌面宿主', 'android-tv': '安卓电视宿主', android: '安卓宿主', 'browser-win': 'Windows 浏览器', browser: '浏览器直开' }[plat] || plat;
    $('platBadge').textContent = label + (p.host ? ' · ' + p.host : '');
    $('platBadge').className = 'badge' + (p.present ? ' native' : '');
    $('engineBadge').textContent = '播放引擎 ' + (p.hlsJs ? (p.mse ? 'hls.js 就绪' : 'hls.js（无 MSE）') : '系统播放器') + (p.nativeVideo ? ' + 原生' : '');
  }

  /* ---------- 启动 ---------- */
  function boot() {
    // 只有本机从未存过频道数据（首次运行）才放示例流；已管理过则尊重用户的选择，包括清空
    if (!load()) seedSample();
    document.body.classList.toggle('tv', state.tvMode);
    if (state.tvMode) $('btnTv').textContent = '退出电视模式';
    bind();
    renderGroups(); renderList(); updatePlatform();
    TVBridge.onReady(() => { updatePlatform(); toast('宿主已接管，原生能力可用', 'ok'); });
    // 默认焦点落在频道列表首行，遥控器即按即用
    setTimeout(() => { const r = document.querySelector('.list .ch'); if (r) mark(r); }, 100);
    const p = TVBridge.probe();
    if (!p.present && location.protocol === 'file:') {
      toast('浏览器直接双击打开：部分频道可能因跨域受限，建议用 Windows exe 或安卓 apk 运行', 'err');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
