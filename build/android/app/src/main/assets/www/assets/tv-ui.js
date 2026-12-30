/* SECTION: ui
 * 界面层：频道库管理、导入流程、遥控器焦点导航、数字选台、状态提示。
 * 数据落 localStorage（宿主可用 TVStore 覆盖为原生存储）。
 */
(function () {
  'use strict';

  const KEY = 'tv-live-state-v1';

  /* 早先有一版把存储键写成了带省略号的残串（'tv-liv…e-v1'），用户的频道库其实存在那儿。
     换回正常键名后必须搬一次，否则打开就是“频道列表空了”。顺带把同一模式的其它残键也捞出来。 */
  (function migrateStorage() {
    try {
      if (localStorage.getItem(KEY)) return;
      var found = null;
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k === KEY) continue;
        if (k.indexOf('tv-liv') === 0 && k.indexOf('\u2026') >= 0) { found = k; break; }
      }
      if (found) localStorage.setItem(KEY, localStorage.getItem(found));
    } catch (e) { }
  })();
  const $ = id => document.getElementById(id);

  /* 当前程序版本：三端（网页 / Windows exe / 安卓 APK）统一用这一个号，
     安卓 versionName、Release tag 都跟它对齐，检测更新只比这个字符串。 */
  const APP_VERSION = '5.15';
  const REPO = 'tenlon-m/TV-Live';
  const REL_API = 'https://api.github.com/repos/' + REPO + '/releases/latest';
  const REL_PAGE = 'https://github.com/' + REPO + '/releases/latest';
  /* 安装包变体：std = 标准版（现代 WebView，ES2017 语法，体积小）；
     lite = 兼容版（转译成 ES5 + core-js，老车机 / 老盒子 Chrome 40+ 也能跑）。
     变体由 HTML 的 <meta name="tv-variant"> 声明，兼容版 HTML 由构建脚本改成 lite。
     ★ 两个版本各自只认自己变体的 Release 附件，绝不互相串装。 */
  const APP_VARIANT = (function () {
    try {
      var m = document.querySelector('meta[name="tv-variant"]');
      return (m && m.getAttribute('content')) === 'lite' ? 'lite' : 'std';
    } catch (e) { return 'std'; }
  })();
  const IS_LITE = APP_VARIANT === 'lite';
  const VARIANT_LABEL = IS_LITE ? '兼容版' : '标准版';

  /* ---------- 状态 ---------- */
  const state = {
    sources: [],        // [{id,name,addedAt,enabled,origin:{key,url,refetchedAt},channels:[{…,health}]}]
    activeGroup: '全部',
    query: '',
    currentId: null,
    tvMode: true,
    ratio: 'contain',
    digitBuffer: '',
    digitTimer: null,
    healthFilter: 'all',   // all | ok | fail | dead | unknown
    hideDead: false,
    hideFail: false
  };

  function allChannels() {
    const out = [];
    state.sources.forEach(s => { if (s.enabled !== false) s.channels.forEach(c => out.push(Object.assign({ srcId: s.id, srcName: s.name }, c))); });
    return out;
  }

  /* 频道健康状态归一：未检测一律算 unknown，不参与「清理失效」 */
  function healthKeyOf(c) {
    const h = c && c.health;
    if (!h || !h.status) return 'unknown';
    if (h.status === 'ok') return 'ok';
    if (h.status === 'dead') return 'dead';
    if (h.status === 'fail') return 'fail';
    return 'unknown';
  }
  function setChannelHealth(srcId, url, name, res) {
    const s = state.sources.find(x => x.id === srcId);
    if (!s) return;
    const c = s.channels.find(x => x.url === url && x.name === name);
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
  window.TVToast = toast;   // 播放层要报“有声音没画面”这类软提示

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
    if (state.healthFilter !== 'all') list = list.filter(c => healthKeyOf(c) === state.healthFilter);
    else {
      if (state.hideDead) list = list.filter(c => healthKeyOf(c) !== 'dead');
      if (state.hideFail) list = list.filter(c => healthKeyOf(c) !== 'fail');
    }
    return list;
  }

  function healthSummary() {
    const all = allChannels();
    const s = { ok: 0, fail: 0, dead: 0, unknown: 0 };
    all.forEach(c => { s[healthKeyOf(c)]++; });
    return s;
  }
  function renderHealthSum() {
    const el = $('healthSum');
    if (!el) return;
    const s = healthSummary();
    const total = s.ok + s.fail + s.dead + s.unknown;
    if (total) el.textContent = '通过 ' + s.ok + ' · 异常 ' + s.fail + ' · 失效 ' + s.dead + ' · 未检测 ' + s.unknown;
    else el.textContent = '';
    // 清理按钮上的数字要跟着最新的检测结果走（弹窗没打开时也要正确）
    updateSrcToolbar();
  }

  /* 类别：侧栏只留一个「全部类别 ▾」按钮，完整类别清单在弹窗里选。
     renderGroups 这个名字沿用（几十处调用点），实际做的是刷新按钮文字、汇总行和弹窗内容。 */
  function renderGroups() {
    const all = allChannels();
    const shown = visibleChannels().length;
    if ($('catLabel')) $('catLabel').textContent = (state.activeGroup === '全部' ? '全部类别' : state.activeGroup);
    if ($('catCount')) $('catCount').textContent = shown;
    if ($('catMeta')) {
      const s = healthSummary();
      const bits = [all.length + ' 个频道'];
      if (state.activeGroup !== '全部') {
        bits.push('本类 ' + all.filter(c => c.group === state.activeGroup).length);
      }
      if (state.query && state.query.trim()) bits.push('搜索「' + state.query.trim() + '」');
      bits.push('通过 ' + s.ok + ' · 异常 ' + s.fail + ' · 失效 ' + s.dead);
      $('catMeta').textContent = bits.join(' · ');
    }
    if ($('catModal') && !$('catModal').classList.contains('hidden')) renderCatList();
  }

  function renderCatList() {
    const box = $('catList');
    if (!box) return;
    box.innerHTML = '';
    const all = allChannels();
    const counts = {};
    all.forEach(c => { const g = c.group || '未分组'; counts[g] = (counts[g] || 0) + 1; });
    const rows = [{ name: '全部', n: all.length }].concat(
      Object.keys(counts).map(k => ({ name: k, n: counts[k] }))
    );
    rows.forEach(r => {
      const b = document.createElement('button');
      b.className = 'catrow focusable' + (r.name === state.activeGroup ? ' on' : '');
      b.tabIndex = 0;
      b.setAttribute('role', 'button');
      const tick = document.createElement('span'); tick.className = 'tick';
      tick.textContent = r.name === state.activeGroup ? '✓' : '';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.name;
      const ct = document.createElement('span'); ct.className = 'ct'; ct.textContent = r.n + ' 个';
      b.appendChild(tick); b.appendChild(nm); b.appendChild(ct);
      b.onclick = () => pickCat(r.name);
      box.appendChild(b);
    });
    const st = $('catStatus');
    if (st) {
      Array.prototype.forEach.call(st.querySelectorAll('[data-hf]'), x => {
        x.classList.toggle('on', x.dataset.hf === state.healthFilter);
      });
      Array.prototype.forEach.call(st.querySelectorAll('[data-tog]'), x => {
        x.classList.toggle('on', x.dataset.tog === 'dead' ? state.hideDead : state.hideFail);
      });
    }
    if ($('healthSum')) {
      const s = healthSummary();
      $('healthSum').textContent = '通过 ' + s.ok + ' · 异常 ' + s.fail + ' · 失效 ' + s.dead + ' · 未检测 ' + s.unknown;
    }
  }

  function openCats() {
    renderCatList();
    $('catModal').classList.remove('hidden');
    const cur = $('catList') ? $('catList').querySelector('.catrow.on') || $('catList').querySelector('.catrow') : null;
    mark(cur || $('btnCatClose'));
  }
  function closeCats(back) {
    $('catModal').classList.add('hidden');
    if (back !== false) mark($('btnCats'));
  }
  function pickCat(name) {
    state.activeGroup = name;
    renderGroups(); renderList();
    closeCats(false);
    const rows = document.querySelectorAll('.list .ch');
    mark(rows.length ? rows[0] : $('btnCats'));
    toast(name === '全部' ? '已显示全部类别' : ('已切换到「' + name + '」'), 'ok');
  }

  function renderList() {
    const list = visibleChannels();
    const box = $('list');
    box.innerHTML = '';
    $('countBadge').textContent = allChannels().length + ' 个频道';
    renderHealthSum();
    if (!list.length) {
      const box2 = document.createElement('div');
      box2.className = 'empty';
      const h = document.createElement('h4'); h.textContent = allChannels().length ? '没有匹配的频道' : '频道库是空的';
      const p = document.createElement('p');
      p.textContent = allChannels().length
        ? '当前筛选条件下没有频道，试试切换分组、放宽健康筛选或清空搜索框。'
        : '点右上角「导入频道源」：可在「在线源（开源）」勾选社区清单一键拉取，或粘贴/选择你自己的 M3U / TXT / JSON 清单。';
      box2.appendChild(h); box2.appendChild(p);
      if (!allChannels().length) {
        const b = document.createElement('button');
        b.className = 'btn sm focusable'; b.style.marginTop = '12px';
        b.textContent = '重新载入自检测试流';
        b.onclick = () => { seedSample(); renderGroups(); renderList(); toast('已重新载入自检测试流（非真实电视台）', 'ok'); };
        box2.appendChild(b);
      }
      box.appendChild(box2);
      return;
    }
    list.forEach((c, idx) => {
      const row = document.createElement('div');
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
      const hk = healthKeyOf(c);
      hd.textContent = (TVParser.isHlsUrl(c.url) ? 'HLS' : '直连');
      if (hk !== 'unknown') {
        const chip = document.createElement('span');
        chip.className = 'hchip ' + hk;
        chip.textContent = hk === 'ok' ? '✓' : (hk === 'dead' ? '失效' : (hk === 'fail' ? '异常' : '未判定'));
        if (c.health && c.health.why) chip.title = c.health.why + '（' + c.health.at + '）';
        hd.appendChild(document.createElement('br'));
        hd.appendChild(chip);
      }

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

  /* 欢迎页（#ovIdle）只在“一条频道都没有”时自动露头，并且用户关过一次就不再自动弹。
     安卓上最常见的抱怨就是：早就导入过频道源，一启动还是被这块欢迎卡挡着，还没有关闭按钮。 */
  const IDLE_SEEN_KEY = 'tv_idle_seen_v1';
  function idleSeen() { try { return localStorage.getItem(IDLE_SEEN_KEY) === '1'; } catch (e) { return false; } }
  function dismissIdle() {
    try { localStorage.setItem(IDLE_SEEN_KEY, '1'); } catch (e) { }
    $('ovIdle').classList.add('hidden');
    $('osd').classList.remove('hidden');
  }
  function maybeIdleOverlay() {
    if (allChannels().length || idleSeen()) { $('ovIdle').classList.add('hidden'); return; }
    showOverlay('ovIdle');
  }

  function currentChannel() {
    if (!state.currentId) return null;
    return allChannels().find(x => (x.srcId + '|' + x.url + '|' + x.name) === state.currentId) || null;
  }
  /* 播放结果是最真实的健康证据：成功标 ok，失败标 fail（不标 dead，避免误删） */
  function markFromPlayback(status, why) {
    const cur = currentChannel();
    if (!cur || !cur.srcId) return;
    const prev = cur.health && cur.health.status;
    // 已经由逐条检测判定为明确失效的，不被播放结果覆盖成 ok 之外的状态
    setChannelHealth(cur.srcId, cur.url, cur.name, { status: status, why: why || '' });
    if (prev !== status) { save(); renderList(); }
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
      stEl.textContent = '空画面（上游无信号）'; stEl.className = 'st err';
      toast('这条源上游没信号：画面全黑、没有声音。已标记为异常，可在左侧勾「隐藏异常」或点「清理异常频道」删掉', 'err');
    } else if (st === 'retrying') {
      $('loadStep').textContent = d.err; showOverlay('ovLoading');
      stEl.textContent = d.err; stEl.className = 'st';
    } else if (st === 'paused') {
      $('btnPlay').textContent = '▶'; stEl.textContent = '已暂停'; stEl.className = 'st';
    } else if (st === 'error') {
      markFromPlayback('fail', '播放失败：' + String(d.err || '未知错误').slice(0, 50));
      showOverlay('ovError');
      $('errDetail').textContent = d.err || '未知错误';
      $('btnPlay').textContent = '▶';
      stEl.textContent = '失败'; stEl.className = 'st err';
      toast(d.err ? d.err.slice(0, 60) : '播放失败', 'err');
    } else if (st === 'idle') {
      maybeIdleOverlay();
    }
  });

  /* ---------- 导入面板 ---------- */
  function openImport(tab) {
    $('importModal').classList.remove('hidden');
    if (tab) switchTab(tab); else switchTab($('importModal').querySelector('.tab.on').dataset.tab);
    enterModal($('importModal'), $('importModal').querySelector('.tab.on'));
  }
  function closeImport() { $('importModal').classList.add('hidden'); Focus.refocus(); }
  function switchTab(name) {
    $('importModal').querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === name));
    $('importModal').querySelectorAll('[data-pane]').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== name));
    if (name === 'src') renderSources();
    if (name === 'online') renderOnline();
    if (name === 'api') $('apiDoc').textContent = (window.TV_BRIDGE_DOC || '') + '\n\n能力探测：\n' +
      TVPlayer.selfTest().map(r => '· ' + r[0] + '：' + r[1]).join('\n');
  }

  /* ---------- 已导入源：列表 + 手动重拉 + 检测 ---------- */
  function srcHealthStats(s) {
    const st = { ok: 0, fail: 0, dead: 0, unknown: 0 };
    s.channels.forEach(c => { st[healthKeyOf(c)]++; });
    return st;
  }
  function originUrlText(s) {
    const o = s.origin;
    if (!o) return '';
    if (o.kind === 'online') return (o.urls || []).map(u => u.url).join(' | ');
    if (o.kind === 'url') return o.url || '';
    if (o.kind === 'file') return '本地文件 ' + (o.name || '');
    return '';
  }

  function renderSources() {
    const box = $('srcList');
    if (!box) return;
    box.innerHTML = '';
    const hint = $('srcCorsHint');
    if (hint) hint.classList.toggle('hidden', TVBridge.isHostPresent());
    if (!state.sources.length) { box.innerHTML = '<p class="hint">还没有导入任何频道源。</p>'; updateSrcToolbar(); return; }
    state.sources.forEach(s => {
      const row = document.createElement('div'); row.className = 'srcrow';
      const st = srcHealthStats(s);
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = s.name;
      if (s.enabled === false) nm.style.opacity = '.45';
      const tags = document.createElement('div'); tags.className = 'tags';
      if (s.origin && s.origin.kind === 'online') {
        const t = document.createElement('span'); t.className = 'tag t-verified'; t.textContent = '在线源'; tags.appendChild(t);
      }
      if (st.dead > 0) {
        const t = document.createElement('span'); t.className = 'hchip dead'; t.textContent = '失效 ' + st.dead; tags.appendChild(t);
      } else if (st.ok > 0) {
        const t = document.createElement('span'); t.className = 'hchip ok'; t.textContent = '通过 ' + st.ok; tags.appendChild(t);
      } else {
        const t = document.createElement('span'); t.className = 'hchip unknown'; t.textContent = '未检测'; tags.appendChild(t);
      }

      const ct = document.createElement('div'); ct.className = 'ct';
      ct.textContent = s.channels.length + ' 频道 · ' + (s.addedAt || '') +
        (s.origin && s.origin.refetchedAt ? ' · 重拉 ' + s.origin.refetchedAt : '');
      ct.title = originUrlText(s);

      const btns = document.createElement('div'); btns.className = 'rowline'; btns.style.margin = '0';

      const mkBtn = (txt, fn, kind) => {
        const b = document.createElement('button');
        b.className = 'btn sm ' + (kind || 'focusable'); b.classList.add('focusable');
        b.textContent = txt; b.onclick = fn; btns.appendChild(b); return b;
      };
      mkBtn(s.enabled === false ? '启用' : '停用', () => {
        s.enabled = s.enabled === false; save(); renderSources(); renderGroups(); renderList();
      });
      const hasOnline = !!(s.origin && s.origin.urls && s.origin.urls.length);
      mkBtn('手动重拉', () => refetchSource(s.id), hasOnline ? '' : 'ghost');
      const bDet = mkBtn('检测本源', () => detectSource(s.id));
      bDet.dataset.detbtn = '1';   // 检测期间统一切成"检测中…"并禁用，防止重复点
      mkBtn('删除', () => {
        state.sources = state.sources.filter(x => x.id !== s.id);
        save(); renderSources(); renderGroups(); renderList(); toast('已删除「' + s.name + '」', 'ok');
      }, 'ghost');

      row.appendChild(nm); row.appendChild(tags); row.appendChild(ct); row.appendChild(btns);
      box.appendChild(row);
    });
    updateSrcToolbar();
  }

  // 有失效/异常项时把对应的「清理」按钮点亮，提示可执行
  function updateSrcToolbar() {
    const btn = $('btnCleanDead');
    if (btn) {
      const n = allChannels().filter(c => healthKeyOf(c) === 'dead').length;
      btn.textContent = n ? ('清理 ' + n + ' 个失效频道') : '清理标记为失效的频道';
      btn.classList.toggle('primary', n > 0);
    }
    const bf = $('btnCleanFail');
    if (bf) {
      const m = allChannels().filter(c => healthKeyOf(c) === 'fail').length;
      bf.textContent = m ? ('清理 ' + m + ' 个异常频道') : '清理标记为异常的频道';
      bf.classList.toggle('primary', m > 0);
    }
  }

  /* 拉取：按候选顺序试，第一个成功即返回 */
  async function fetchPreferred(urlList, timeoutMs) {
    const errs = [];
    for (let i = 0; i < urlList.length; i++) {
      const it = urlList[i];
      const u = typeof it === 'string' ? it : (it.u || it.url);
      if (!u) continue;
      try {
        const text = await TVBridge.fetchPlaylist(u, { timeoutMs: timeoutMs || 20000 });
        if (text && String(text).trim()) return { text: String(text), url: u, tag: (it && it.tag) || '', tried: errs.length + 1, errors: errs };
        errs.push(hostOf(u) + '：返回空内容');
      } catch (e) {
        errs.push(hostOf(u) + '：' + String(e && e.message || e).slice(0, 50));
      }
    }
    return { text: '', errors: errs };
  }
  function hostOf(u) { try { return new URL(u).host; } catch (e) { return String(u).slice(0, 24); } }

  /* 手动重拉：只覆盖该源自己的频道，继承同名同地址的既有健康标注 */
  async function refetchSource(srcId) {
    const s = state.sources.find(x => x.id === srcId);
    if (!s) return;
    const urls = (s.origin && s.origin.urls ? s.origin.urls : []).filter(u => u && u.url);
    if (!urls.length) {
      toast('「' + s.name + '」不是在线清单导入的（粘贴/本地文件），没有可重拉地址', 'err');
      return;
    }
    toast('正在重拉「' + s.name + '」…');
    const r = await fetchPreferred(urls, 25000);
    if (!r.text) {
      toast('重拉失败：' + (r.errors.join('；') || '所有候选地址都不可用').slice(0, 90), 'err');
      return;
    }
    const parsed = TVParser.parse(r.text);
    if (!parsed.ok) { toast('重拉内容解析失败：' + parsed.error, 'err'); return; }
    const oldMap = {};
    s.channels.forEach(c => { oldMap[chanKey(c)] = c.health || null; });
    parsed.channels.forEach(c => { const h = oldMap[chanKey(c)]; if (h) c.health = h; });
    const dd = dedupeChannels(parsed.channels);
    s.channels = dd.list;
    s.origin.refetchedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
    s.origin.usedUrl = r.url;
    if (!s.origin.names) s.origin.names = [];
    save(); renderSources(); renderGroups(); renderList();
    toast('已重拉「' + s.name + '」：' + dd.list.length + ' 个频道，丢弃重复 ' + dd.dup + ' 条', 'ok');
  }

  /* 逐条可达性检测：受控并发，结果只写状态；跨域/超时归为 unknown/fail，不计入清理 */
  async function detectChannels(list, conc, onProgress) {
    const limit = Math.max(1, Math.min(conc || 4, 8));
    let changed = 0;
    await TVHealth.run(list, async (c) => {
      const res = await TVHealth.probeChannel(c, 8);
      if (c.srcId && c.name !== undefined) {
        setChannelHealth(c.srcId, c.url, c.name, res);
        changed++;
      }
      return res;
    }, limit, onProgress);
    return changed;
  }

  const DETECT_CAP = 800;
  async function detectSource(srcId) {
    const s = state.sources.find(x => x.id === srcId);
    if (!s || !s.channels.length) { toast('该源没有频道可检测', 'err'); return; }
    let targets = s.channels.map(c => Object.assign({ srcId: s.id }, c));
    let capped = false;
    if (targets.length > DETECT_CAP) { targets = targets.slice(0, DETECT_CAP); capped = true; }
    if (!TVBridge.isHostPresent()) {
      toast('当前为网页模式，跨域会让结果多为「无法判定」，建议在 exe 内检测', 'err');
    }
    startDetectUI(targets.length, capped ? '（超出上限，仅检测前 ' + DETECT_CAP + ' 条）' : '');
    let done = 0;
    await detectChannels(targets, Number(($('onConc') || { value: 4 }).value) || 4, () => {
      done++; updateDetectUI(done, targets.length);
    });
    const st = srcHealthStats(s);
    save(); renderSources(); renderList();
    endDetectUI('「' + s.name + '」检查完 ' + targets.length + ' 条：通过 ' + st.ok + '，异常 ' + st.fail + '，失效 ' + st.dead + '，未判定 ' + st.unknown);
    toast('「' + s.name + '」检测完成：通过 ' + st.ok + '，异常 ' + st.fail + '，明确失效 ' + st.dead + '，无法判定 ' + st.unknown, 'ok');
  }

  async function detectAllSources() {
    const targets = allChannels();
    if (!targets.length) { toast('频道库是空的', 'err'); return; }
    let list = targets, capped = false;
    if (list.length > DETECT_CAP) { list = list.slice(0, DETECT_CAP); capped = true; }
    if (!TVBridge.isHostPresent()) toast('网页模式跨域严重，多数结果会是无法判定；建议用 exe 检测', 'err');
    startDetectUI(list.length, capped ? '（频道较多，仅检测前 ' + DETECT_CAP + ' 条）' : '');
    let done = 0;
    await detectChannels(list, Number(($('onConc') || { value: 4 }).value) || 4, () => {
      done++; updateDetectUI(done, list.length);
    });
    save(); renderSources(); renderList();
    updateSrcToolbar();
    const s = healthSummary();
    endDetectUI('检查完 ' + list.length + ' 条：通过 ' + s.ok + '，异常 ' + s.fail + '，失效 ' + s.dead + '，未判定 ' + s.unknown);
    toast('全部检测完成：通过 ' + s.ok + '，异常 ' + s.fail + '，明确失效 ' + s.dead + '，未判定 ' + s.unknown, 'ok');
  }

  /* 清理：只删「明确失效」的频道（404 / 域名解析失败 / 非播放列表） */
  let cleanArmed = false, cleanTimer = null;

  /* 真正执行删除：kind = 'dead' | 'fail' */
  function dropByHealth(kind) {
    let removed = 0;
    state.sources.forEach(s => {
      const before = s.channels.length;
      s.channels = s.channels.filter(c => healthKeyOf(c) !== kind);
      const gone = before - s.channels.length;
      if (gone > 0) { removed += gone; s.origin && (s.origin.cleanedAt = new Date().toISOString().slice(0, 16).replace('T', ' ')); }
    });
    const keep = state.sources.filter(s => s.channels.length);
    const emptied = state.sources.length - keep.length;
    state.sources = keep;
    save(); renderSources(); renderGroups(); renderList();
    return { removed: removed, emptied: emptied };
  }

  function cleanDead() {
    const btn = $('btnCleanDead');
    const deads = allChannels().filter(c => healthKeyOf(c) === 'dead');
    if (!deads.length) {
      const fails = allChannels().filter(c => healthKeyOf(c) === 'fail').length;
      toast('没有被标记为「明确失效」的频道' + (fails ? '；另有 ' + fails + ' 个异常频道，可用旁边的「清理异常频道」' : ''), 'err');
      return;
    }
    if (!cleanArmed) {
      cleanArmed = true;
      if (btn) { btn.textContent = '确认清理 ' + deads.length + ' 个？'; btn.classList.add('primary'); }
      clearTimeout(cleanTimer);
      cleanTimer = setTimeout(() => {
        cleanArmed = false;
        if (btn) { btn.textContent = '清理 ' + deads.length + ' 个失效频道'; btn.classList.remove('primary'); }
      }, 5000);
      return;
    }
    clearTimeout(cleanTimer); cleanArmed = false;
    const r = dropByHealth('dead');
    updateSrcToolbar();
    toast('已清理 ' + r.removed + ' 个失效频道' + (r.emptied ? '，' + r.emptied + ' 个源变空并移除' : ''), 'ok');
  }

  /* 清理「直连异常」：播放失败 / 超时 / 连不上。风险高于失效清理，所以文案里写明并要二次确认 */
  let failArmed = false, failTimer = null;
  function cleanFail() {
    const btn = $('btnCleanFail');
    const bads = allChannels().filter(c => healthKeyOf(c) === 'fail');
    if (!bads.length) { toast('没有被标记为「直连异常」的频道，无需清理', 'err'); return; }
    if (!failArmed) {
      failArmed = true;
      if (btn) { btn.textContent = '确认删除 ' + bads.length + ' 个异常频道？（含临时超时的）'; btn.classList.add('primary'); }
      toast('这些是播放失败或连不上的频道，可能只是当时网络抖动，删除后需重新导入源才能找回', 'err');
      clearTimeout(failTimer);
      failTimer = setTimeout(() => {
        failArmed = false;
        if (btn) { updateSrcToolbar(); }
      }, 6000);
      return;
    }
    clearTimeout(failTimer); failArmed = false;
    const r = dropByHealth('fail');
    updateSrcToolbar();
    toast('已清理 ' + r.removed + ' 个异常频道' + (r.emptied ? '，' + r.emptied + ' 个源变空并移除' : ''), 'ok');
  }

  function clearAllMarks() {
    let n = 0;
    state.sources.forEach(s => s.channels.forEach(c => { if (c.health) { delete c.health; n++; } }));
    save(); renderSources(); renderList();
    toast(n ? '已清除 ' + n + ' 条检测标注，恢复为未检测' : '当前没有任何检测标注', 'ok');
  }

  /* 检测进度 UI：在「已导入源」页里用独立的进度条（原来借用在线源面板的，检测时根本看不到） */
  let detT0 = 0, detTotal = 0, detDone = 0, detLast = 0;
  function srcDetBusy(on) {
    const btns = [$('btnCheckAllSrc')].concat([].slice.call(document.querySelectorAll('[data-detbtn]')));
    btns.forEach(b => {
      if (!b) return;
      b.disabled = on;
      if (on) { if (!b.dataset.old) b.dataset.old = b.textContent; b.textContent = '检测中…'; }
      else if (b.dataset.old) { b.textContent = b.dataset.old; delete b.dataset.old; }
    });
  }
  function startDetectUI(total, note) {
    const p = $('srcProg'), f = $('srcFill'), t = $('srcProgTxt');
    if (!p) return;
    p.classList.remove('hidden');
    if (f) f.style.width = '0%';
    detT0 = Date.now(); detTotal = total; detDone = 0; detLast = 0;
    if (t) t.textContent = '检测中 0 / ' + total + (note || '');
    srcDetBusy(true);
  }
  function updateDetectUI(done, total) {
    detDone = done;
    const now = Date.now();
    // 进度条每次都刷，文字节流到 150ms，避免几千条时疯狂改 DOM
    const f = $('srcFill'), t = $('srcProgTxt');
    if (f) f.style.width = Math.round(done / Math.max(1, total) * 100) + '%';
    if (now - detLast < 150) return;
    detLast = now;
    if (!t) return;
    const pct = Math.round(done / Math.max(1, total) * 100);
    let eta = '';
    const spent = (now - detT0) / 1000;
    if (done > 3 && spent > 1) {
      const rest = Math.round(spent / done * (total - done));
      eta = rest > 0 ? ' · 剩余约 ' + (rest >= 60 ? Math.round(rest / 60) + ' 分 ' + (rest % 60) + ' 秒' : rest + ' 秒') : '';
    }
    t.textContent = '检测中 ' + done + ' / ' + total + '（' + pct + '%）' + eta;
    // 顺手让左侧摘要的数字跟着跳，检测过程更有反馈（只重排一行文字，不重绘列表）
    try { renderHealthSum(); } catch (e) { }
  }
  function endDetectUI(note) {
    const f = $('srcFill'), t = $('srcProgTxt'), p = $('srcProg');
    if (f) f.style.width = '100%';
    if (t) t.textContent = note || ('检测完成：共 ' + detDone + ' 条');
    srcDetBusy(false);
    if (p) setTimeout(() => p.classList.add('hidden'), 3000);
  }


  // 频道去重键：同名同地址视为同一频道
  function chanKey(c) { return String(c.name || '').trim().toLowerCase() + '|' + String(c.url || '').trim().toLowerCase(); }
  function dedupeChannels(list) {
    const seen = {}, out = [];
    let dup = 0;
    list.forEach(c => {
      const k = chanKey(c);
      if (seen[k]) { dup++; return; }
      seen[k] = 1;
      out.push(c);
    });
    return { list: out, dup: dup };
  }

  // 导入结果统一处理。origin 记录清单来源，供「手动重拉」使用：
  //   { kind:'online'|'url'|'file'|'paste'|'manual', urls:[{key,url,name,tag}], names:[...] }
  function applyImport(text, replace, label, origin) {
    const r = TVParser.parse(text);
    if (!r.ok) { toast(r.error, 'err'); return false; }
    const src = {
      id: 'src-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: label || ('导入 ' + new Date().toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })),
      addedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      enabled: true,
      channels: r.channels,
      origin: origin || null
    };
    if (replace) state.sources = [src]; else state.sources.push(src);
    save();
    dismissIdle();   // 导入成功后别再让欢迎页压着列表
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

  /* 多源合并导入：把已解析的若干份频道列表合成一个源并去重 */
  function applyMergedImport(bundles, replace) {
    const flat = [];
    bundles.forEach(b => (b.channels || []).forEach(c => flat.push(c)));
    if (!flat.length) { toast('勾选的源都没有解析出频道，无法导入', 'err'); return false; }
    const dd = dedupeChannels(flat);
    const groups = {};
    dd.list.forEach(c => { groups[c.group] = (groups[c.group] || 0) + 1; });
    const names = bundles.map(b => b.name);
    const src = {
      id: 'src-' + Date.now() + '-m',
      name: names.length === 1 ? names[0] : ('开源合集 · ' + names.length + ' 个源'),
      addedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      enabled: true,
      channels: dd.list,
      origin: {
        kind: 'online',
        urls: bundles.map(b => ({ key: b.key || '', url: b.url, name: b.name, tag: b.tag || '' })),
        names: names
      }
    };
    if (replace) state.sources = [src]; else state.sources.push(src);
    save();
    dismissIdle();   // 导入成功后别再让欢迎页压着列表
    state.activeGroup = '全部'; state.query = ''; $('searchBox').value = '';
    renderGroups(); renderList();
    toast('合并导入：' + dd.list.length + ' 个频道，' + Object.keys(groups).length + ' 个分组，去重丢弃 ' + dd.dup + ' 条重复', 'ok');
    return true;
  }

  /* ---------- 在线源（开源）面板 ---------- */
  const onlineSel = {};   // key -> true

  function onlineEntries() {
    return (window.TVOnline && TVOnline.all()) ? TVOnline.all() : [];
  }

  function renderOnline() {
    const box = $('onlineList');
    if (!box) return;
    box.innerHTML = '';
    const net = $('onNet');
    if (net) {
      const has = TVBridge.isHostPresent();
      net.textContent = has ? '原生通道可用（不受同源限制）' : '仅网页模式（跨域会大面积失败）';
      net.className = 'pill ' + (has ? 'native' : 'cors');
    }
    const list = onlineEntries();
    if (!list.length) { box.innerHTML = '<p class="hint">没有登记任何在线源，可在下方添加自己的地址。</p>'; return; }

    list.forEach(e => {
      const card = document.createElement('div');
      card.className = 'ocard' + (onlineSel[e.key] ? ' checked' : '');
      const urls = TVOnline.urlsFor(e);

      const ttl = document.createElement('div'); ttl.className = 'ttl';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!onlineSel[e.key];
      cb.onchange = () => { onlineSel[e.key] = cb.checked; card.classList.toggle('checked', cb.checked); };
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name;
      const rg = document.createElement('span'); rg.className = 'rg'; rg.textContent = e.region || '';
      ttl.appendChild(cb); ttl.appendChild(nm); ttl.appendChild(rg);
      if (TVOnline.isOverridden(e.key)) {
        const t = document.createElement('span'); t.className = 'tag t-custom'; t.textContent = '已改用你的地址'; ttl.appendChild(t);
      }
      if (e.kind === 'selfhost') {
        const t = document.createElement('span'); t.className = 'tag t-guess'; t.textContent = '需自建'; ttl.appendChild(t);
      }

      const ds = document.createElement('div'); ds.className = 'ds'; ds.textContent = e.desc || '';

      const ul = document.createElement('div'); ul.className = 'urls';
      urls.slice(0, 3).forEach(u => {
        const line = document.createElement('div');
        const tag = document.createElement('span');
        tag.className = 'tag t-' + (u.tag || 'mirror');
        tag.textContent = TVOnline.tagText(u.tag);
        line.appendChild(tag);
        line.appendChild(document.createTextNode(' ' + u.u));
        ul.appendChild(line);
      });

      const acts = document.createElement('div'); acts.className = 'acts';
      const bEdit = document.createElement('button'); bEdit.className = 'btn sm ghost focusable';
      bEdit.textContent = '修改地址'; bEdit.onclick = () => openEditor(e);
      const bOne = document.createElement('button'); bOne.className = 'btn sm focusable';
      bOne.textContent = '只拉这一个';
      bOne.onclick = () => { onlineSel[e.key] = true; fetchOnline(true); };
      const bProbe = document.createElement('button'); bProbe.className = 'btn sm ghost focusable';
      bProbe.textContent = '测可达性';
      const st = document.createElement('span'); st.className = 'st'; st.textContent = e._lastResult || '';
      bProbe.onclick = async () => {
        if (e.kind === 'selfhost' && !TVOnline.isOverridden(e.key)) {
          st.textContent = '需自建：在「修改地址」填入你的接口后再测';
          st.style.color = 'var(--warn)';
          return;
        }
        st.textContent = '测试中…';
        const r = await TVHealth.checkPlaylistUrl(urls[0] && urls[0].u, 15000);
        st.textContent = (r.status === 'ok' ? '可用 · ' + r.count + ' 频道' : (r.status + '：' + (r.why || '')));
        st.style.color = r.status === 'ok' ? 'var(--ok)' : 'var(--warn)';
      };
      acts.appendChild(bEdit); acts.appendChild(bOne); acts.appendChild(bProbe); acts.appendChild(st);

      if (e.id) {  // 自建源可删除
        const bDel = document.createElement('button'); bDel.className = 'btn sm ghost focusable';
        bDel.textContent = '删除自建源';
        bDel.onclick = () => {
          TVOnline.removeCustom(e.id); delete onlineSel[e.key];
          renderOnline(); toast('已删除「' + e.name + '」', 'ok');
        };
        acts.appendChild(bDel);
      }

      card.appendChild(ttl); card.appendChild(ds); card.appendChild(ul); card.appendChild(acts);
      box.appendChild(card);
    });
  }

  /* 一键拉取勾选的源：replace=true 表示每个源单独替换全库 */
  async function fetchOnline(single) {
    const keys = Object.keys(onlineSel).filter(k => onlineSel[k]);
    if (!keys.length) { toast('请先在下方勾选要拉取的在线源', 'err'); return; }
    const entries = keys.map(k => TVOnline.find(k)).filter(Boolean);
    if (!TVBridge.isHostPresent()) toast('网页模式受同源限制，公网源大概率拉取失败，建议用 exe 运行', 'err');

    const prog = $('onProg'), fill = $('onFill'), ptxt = $('onProgTxt'), log = $('onLog');
    if (prog) prog.classList.remove('hidden');
    if (log) { log.classList.remove('hidden'); log.textContent = ''; }
    const appendLog = t => { if (log) log.textContent += t + '\n'; };
    appendLog('[' + nowStr() + '] 开始拉取 ' + entries.length + ' 个源');

    const bundles = [], failed = [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.kind === 'selfhost' && !TVOnline.isOverridden(e.key)) {
        appendLog('⊘ ' + e.name + ' 是需自建的服务（默认 127.0.0.1 占位），请在「修改地址」填入你自己的接口地址后再拉取，已跳过');
        continue;
      }
      if (ptxt) ptxt.textContent = '拉取中 ' + (i + 1) + ' / ' + entries.length + '：' + e.name;
      if (fill) fill.style.width = Math.round(i / entries.length * 100) + '%';
      const urls = TVOnline.urlsFor(e);
      const r = await fetchPreferred(urls, 25000);
      if (!r.text) {
        failed.push(e.name);
        appendLog('✗ ' + e.name + ' 全部候选失败：' + (r.errors.join('；') || '无可用地址').slice(0, 160));
        continue;
      }
      const parsed = TVParser.parse(r.text);
      if (!parsed.ok) {
        failed.push(e.name);
        appendLog('✗ ' + e.name + ' 内容无法解析：' + parsed.error);
        continue;
      }
      bundles.push({ key: e.key, name: e.name, url: r.url, tag: r.tag, channels: parsed.channels });
      appendLog('✓ ' + e.name + ' → ' + parsed.channels.length + ' 频道（用 ' + hostOf(r.url) +
        (r.tried > 1 ? '，第 ' + r.tried + ' 个候选才成功' : '') + '）');
    }
    if (fill) fill.style.width = '100%';
    if (ptxt) ptxt.textContent = '完成：成功 ' + bundles.length + ' 个，失败 ' + failed.length + ' 个';

    if (!bundles.length) {
      appendLog('全部拉取失败。多为网络无法访问这些域名 —— 请用「修改地址」换成镜像或你自建的服务地址。');
      toast('勾选的源全部拉取失败，详见日志', 'err');
      return;
    }

    const replace = single || ($('onReplace') && $('onReplace').checked);
    const merge = $('onMerge') ? $('onMerge').checked : true;
    let ok = false;
    if (bundles.length === 1 || !merge) {
      // 单源或关掉合并：逐份走 applyImport，保留各自的来源记录
      bundles.forEach((b, i) => {
        const text = TVParser.toM3U(b.channels);
        ok = applyImport(text, replace && i === 0, b.name,
          { kind: 'online', urls: [{ key: b.key, url: b.url, name: b.name, tag: b.tag }], names: [b.name] }) || ok;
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
  }

  function nowStr() { return new Date().toISOString().slice(11, 19); }

  /* 自建源添加 */
  function addCustomSource() {
    const name = ($('cusName') || { value: '' }).value.trim();
    const url = ($('cusUrl') || { value: '' }).value.trim();
    if (!name || !/^https?:\/\//i.test(url)) { toast('填源名称，并填 http(s) 开头的清单地址', 'err'); return; }
    TVOnline.addCustom(name, url, '你手动添加的在线源');
    $('cusName').value = ''; $('cusUrl').value = '';
    renderOnline(); toast('已添加自建源「' + name + '」', 'ok');
  }

  /* 地址编辑器 */
  let editing = null;
  function openEditor(entry) {
    editing = entry;
    $('editModal').classList.remove('hidden');
    $('editTitle').textContent = '修改地址 · ' + entry.name;
    $('editDesc').textContent = (entry.repo ? entry.repo + '\n' : '') + (entry.desc || '');
    const cands = TVOnline.urlsFor(entry);
    $('editCandidates').textContent = cands.map((u, i) =>
      (i + 1) + '. [' + TVOnline.tagText(u.tag) + '] ' + u.u).join('\n');
    // 若之前已改过地址，把自定义地址回填到输入框，方便继续编辑
    $('editUrl').value = (cands[0] && cands[0].tag === 'custom') ? cands[0].u : '';
    $('editNote').value = '';
    $('editProbeResult').classList.add('hidden');
    enterModal($('editModal'));
  }
  function closeEditor() { $('editModal').classList.add('hidden'); editing = null; Focus.refocus(); }

  /* 弹窗打开时把焦点搬进去：不搬的话方向键还在背后的频道列表里跳，
     电视遥控器就永远选不到弹窗里的按钮（"导入频道源窗口里方向键没用"就是这一条）。 */
  function enterModal(mask, prefer) {
    const items = modalItems(mask);
    if (!items.length) return;
    const el = (prefer && items.indexOf(prefer) >= 0) ? prefer : items[0];
    mark(el);
  }

  async function probeEditorUrl() {
    const u = $('editUrl').value.trim();
    const box = $('editProbeResult');
    if (!/^https?:\/\//i.test(u)) { box.classList.remove('hidden'); box.textContent = '请先填写 http(s) 地址'; return; }
    box.classList.remove('hidden'); box.textContent = '测试中…';
    const r = await TVHealth.checkPlaylistUrl(u, 18000);
    box.textContent = r.status === 'ok'
      ? ('可用：解析出 ' + r.count + ' 个频道，' + (r.groups || 0) + ' 个分组')
      : (r.status + '：' + (r.why || '不可用'));
    box.style.color = r.status === 'ok' ? '#9fe8c8' : '#ffd9a0';
  }

  function saveEditorUrl() {
    if (!editing) return;
    const u = $('editUrl').value.trim();
    if (u && !/^https?:\/\//i.test(u)) { toast('地址需以 http:// 或 https:// 开头', 'err'); return; }
    if (!u) TVOnline.clearOverride(editing.key);
    else TVOnline.setOverride(editing.key, u, $('editNote').value.trim());
    closeEditor(); renderOnline();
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
    const fs = document.body.classList.contains('fs');
    return Array.prototype.slice.call(nodes).filter(function (el) {
      if (!el || el.offsetParent === null || el.closest('.hidden')) return false;
      if (fs && (el.closest('.topbar') || el.closest('.panel') || el.closest('.controls'))) return false;
      return true;
    });
  }
  function topItems() { return visibleOf(document.querySelectorAll('.topbar .focusable')); }
  function headItems() { return visibleOf(document.querySelectorAll('.panel-head .focusable')); }
  function rowItems() { return visibleOf(document.querySelectorAll('.list .ch')); }
  // 播控栏里的按钮（滑块 input[type=range] 不算：它只用遥控器音量键/鼠标调，不该占方向键路径）
  function ctlItems() {
    return visibleOf(document.querySelectorAll('.controls .focusable, .screen .fsbtn')).filter(function (el) {
      return !(el.tagName === 'INPUT' && String(el.type).toLowerCase() === 'range');
    });
  }
  function screenItems() {
    const s = document.getElementById('screen');
    if (!s) return [];
    // 全屏时 #screen 是 position:fixed，offsetParent 为 null，改用盒子是否绘制来判断
    return (s.offsetParent !== null || s.getClientRects().length) ? [s] : [];
  }

  /* 打开中的弹窗（.mask 未隐藏）；后开的盖前面的，所以从后往前找 */
  function openMask() {
    const masks = Array.prototype.slice.call(document.querySelectorAll('.mask'));
    for (var i = masks.length - 1; i >= 0; i--) if (!masks[i].classList.contains('hidden')) return masks[i];
    return null;
  }
  function modalItems(mask) { return visibleOf(mask.querySelectorAll('.focusable')); }

  /* 画面里的叠加层（欢迎 / 错误）：它盖在画面上时就是当前场景，方向键只在它里面走 */
  function openOverlay() {
    const ids = ['ovError', 'ovIdle'];
    for (var i = 0; i < ids.length; i++) {
      const el = document.getElementById(ids[i]);
      if (el && !el.classList.contains('hidden')) return el;
    }
    return null;
  }
  /* 记住最后一次停留的频道行：从画面按 ← 回列表时落到这一行，而不是弹回第一行 */
  let lastRowEl = null;

  const Focus = {
    collect() { return { top: topItems(), head: headItems(), rows: rowItems(), ctl: ctlItems() }; },
    current() { return document.activeElement; },
    refocus() {
      const a = this.current();
      if (a && a.classList && a.classList.contains('focused')) mark(a);
    },
    move(dir) { navigate(dir); }
  };

  /* v5.15 导航：五块区域按屏幕位置连成一条环，方向键只做"往那个方向走一格"，不做别的。
       顶栏（导入/电视模式） → 侧栏面板头（搜索/类别） → 频道列表 → 播放画面 → 播控栏
     - 列表：↑↓ 逐行（电视模式焦点到行即换台），首行再 ↑ 回面板头，末行再 ↓ 进播控栏
     - 画面：← → 快退/快进，↑ 顶栏、↓ 播控栏、← 回上次停留的频道行
     - 播控栏：←→ 横走，↑ 回画面、↓ 停住（到底）                                  */
  function navigate(dir) {
    const mask = openMask();
    if (mask) return navModal(mask, dir);
    const ov = openOverlay();
    if (ov) return navGroup(ov, dir);

    const cur = document.activeElement;
    const top = topItems(), head = headItems(), rows = rowItems(), ctl = ctlItems();
    const scr = screenItems();
    const scrEl = scr[0] || null;
    // 用"是否属于这一组"判断所在区域，而不是 closest('.controls')：
    // 全屏字幕按钮 .fsbtn 在 #screen 里、不在 .controls 里，靠 closest 会被当成"无焦点"
    const inRows = rows.indexOf(cur) >= 0;
    const inTop = top.indexOf(cur) >= 0;
    const inHead = head.indexOf(cur) >= 0;
    const inCtl = ctl.indexOf(cur) >= 0;
    const onScreen = !!(scrEl && cur === scrEl);

    const upToTop = function () { return mark(top[top.length - 1] || head[head.length - 1] || cur); };
    const downToCtl = function () { return mark(ctl[0] || scrEl || cur); };

    if (onScreen) {
      if (dir === 'up') return upToTop();
      if (dir === 'down') return downToCtl();
      if (dir === 'left') {
        const back = (lastRowEl && lastRowEl.offsetParent !== null) ? lastRowEl : rows[0];
        return mark(back || head[head.length - 1] || cur);
      }
      return;
    }

    // 没有焦点（刚启动 / 点过空白）：↓ 直接进画面，↑ 去顶栏
    if (!cur || cur === document.body || (!inRows && !inTop && !inHead && !inCtl)) {
      if (dir === 'up') return upToTop();
      if (dir === 'down') { if (scrEl) return mark(scrEl); return downToCtl(); }
      return;
    }

    if (inTop) {
      if (dir === 'down') return mark(head[0] || rows[0] || scrEl || ctl[0]);
      if (dir === 'left' || dir === 'right') {
        const i = top.indexOf(cur), j = i + (dir === 'right' ? 1 : -1);
        if (j >= 0 && j < top.length) return mark(top[j]);
      }
      return;   // 顶栏再往上没有了
    }

    if (inHead) {
      if (dir === 'up') return upToTop();
      if (dir === 'down') return mark(rows[0] || scrEl || ctl[0]);
      if (dir === 'left' || dir === 'right') {
        const i = head.indexOf(cur), j = i + (dir === 'right' ? 1 : -1);
        if (j >= 0 && j < head.length) return mark(head[j]);
      }
      return;
    }

    if (inCtl) {
      if (dir === 'up') return mark(scrEl || rows[rows.length - 1] || head[head.length - 1]);
      if (dir === 'down') return;
      const i = ctl.indexOf(cur), j = i + (dir === 'right' ? 1 : -1);
      if (j >= 0 && j < ctl.length) return mark(ctl[j]);
      return;
    }

    if (inRows) {
      const i = rows.indexOf(cur);
      const goRow = function (r, idx) {
        if (state.tvMode && r.click) {
          // 电视模式：焦点到行即换台。换台会重建整个列表，焦点随之掉回 body，按 data-idx 找回来
          r.click();
          const again = document.querySelector('.list .ch[data-idx="' + idx + '"]');
          mark((again && again.offsetParent !== null) ? again : ($('screen') || r));
          return;
        }
        mark(r);
      };
      if (dir === 'up') {
        if (i <= 0) return mark(head[head.length - 1] || top[top.length - 1]);
        return goRow(rows[i - 1], i - 1);
      }
      if (dir === 'down') {
        if (i >= rows.length - 1) return mark(ctl[0] || scrEl || rows[rows.length - 1]);
        return goRow(rows[i + 1], i + 1);
      }
      if (dir === 'right') return mark(scrEl || ctl[0] || cur);
      if (dir === 'left') return mark(head[head.length - 1] || cur);
    }
  }

  /* 把弹窗里的可聚焦控件按屏幕位置分成「行」，行内按水平位置排序。
     这样一排页签 / 一排 chips 只算一行，↓ 会整行跳过去，不会一个一个页签挪。 */
  function modalRows(items) {
    const rows = [];
    items.forEach(function (el) {
      const r = el.getBoundingClientRect();
      const cy = r.top + r.height / 2, cx = r.left + r.width / 2;
      let row = null;
      for (var k = 0; k < rows.length; k++) {
        if (Math.abs(rows[k].cy - cy) <= 16) { row = rows[k]; break; }
      }
      if (!row) { row = { cy: cy, els: [] }; rows.push(row); }
      row.els.push({ el: el, cx: cx });
    });
    rows.sort(function (a, b) { return a.cy - b.cy; });
    rows.forEach(function (row) { row.els.sort(function (a, b) { return a.cx - b.cx; }); });
    return rows;
  }

  /* 弹窗 / 欢迎层内：←→ 在同一行里横着走，↑↓ 换到上一/下一行并落到水平最近的那个控件；到顶到底环回 */
  function navGroup(box, dir) {
    const items = visibleOf(box.querySelectorAll('.focusable'));
    if (!items.length) return;
    const cur = document.activeElement;
    const rows = modalRows(items);
    let ri = -1, ci = -1;
    rows.forEach(function (row, k) { row.els.forEach(function (it, m) { if (it.el === cur) { ri = k; ci = m; } }); });
    if (ri < 0 || ci < 0) return mark(items[0]);

    if (dir === 'left' || dir === 'right') {
      const j = ci + (dir === 'right' ? 1 : -1);
      if (j >= 0 && j < rows[ri].els.length) return mark(rows[ri].els[j].el);
      return;   // 行首/行尾再横推就停住，避免跳到别的行
    }

    const step = dir === 'down' ? 1 : -1;
    let nr = rows[ri + step];
    if (!nr) nr = rows[step > 0 ? 0 : rows.length - 1];   // 环回，免得方向键把自己困在某一行
    const cx = rows[ri].els[ci].cx;
    let best = nr.els[0], bd = Infinity;
    nr.els.forEach(function (it) { const d = Math.abs(it.cx - cx); if (d < bd) { bd = d; best = it; } });
    mark(best.el);
  }
  function navModal(mask, dir) { return navGroup(mask, dir); }
  function mark(el) {
    document.querySelectorAll('.focused').forEach(x => x.classList.remove('focused'));
    if (!el) return;
    el.classList.add('focused');
    if (el.classList && el.classList.contains('ch')) lastRowEl = el;
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    if (el.closest('.list, .catlist')) { try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { } }
  }
  function focusEl(el, playIfRow) {
    if (!el) return;
    mark(el);
    if (playIfRow && el.classList.contains('ch')) {
      // 电视模式下焦点到频道行即换台（可关）
      if (state.tvMode) el.click();
    }
  }
  document.addEventListener('focusin', e => {
    if (e.target && e.target.classList && e.target.classList.contains('focusable')) mark(e.target);
  });

  /* 其它模块（字幕设置弹窗等）也要把焦点搬进自己的弹窗，这里暴露最小接口 */
  window.TVUiFocus = { enter: function (mask, prefer) { enterModal(mask, prefer); }, mark: function (el) { mark(el); } };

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

  // bind() 里定义的 doSeek 通过此引用暴露给 onKey（模块级闭包桥）
  let _doSeek = null;

  function onKey(e) {
    const key = e.key, code = e.code;
    const t = e.target;
    const tag = t && t.tagName;
    const itype = (tag === 'INPUT' && t.type) ? String(t.type).toLowerCase() : '';
    // 文本类输入框：左右键留给光标；上下键交给焦点导航（否则进了输入框就再也出不来）
    const isText = tag === 'TEXTAREA' || (tag === 'INPUT' && ['text', 'search', 'number', 'password', 'url', 'email', 'tel'].indexOf(itype) >= 0);
    const isSel = tag === 'SELECT';
    const isRange = tag === 'INPUT' && itype === 'range';   // 音量/字号滑块：左右键调值，上下键仍可走出滑块
    if ((isText || isSel) && !(key === 'Escape' || code === 'Escape')) {
      if (isSel) return;                                    // 下拉框的上下键要改选项，不抢
      if (key !== 'ArrowUp' && key !== 'ArrowDown') return;  // 其余按键交给输入框自己
    }
    if (isRange && (key === 'ArrowLeft' || key === 'ArrowRight')) return;

    const m = KEYMAP[key] || KEYMAP[code];
    if (m) {
      if (e.preventDefault) e.preventDefault();
      const act = m[0];
      const mask = openMask();
      const ov = mask ? null : openOverlay();
      if (act === 'ok') {
        const cur = document.activeElement;
        const scr = document.getElementById('screen');
        if (ov && (!cur || cur === document.body)) { const b = visibleOf(ov.querySelectorAll('.focusable')); if (b.length) b[0].click(); return; }
        if (cur && cur !== document.body && cur !== scr && cur.click) cur.click();
        else TVPlayer.toggle();                             // 焦点在画面/空白：OK = 播放暂停
        return;
      }
      if (act === 'back') {
        // 返回键逐层退出：弹窗 → 欢迎层 → CSS 兜底全屏 → 错误提示层。
        // window.__backHandled 供安卓宿主判断"网页已消费返回"，否则宿主继续网页后退/退出
        let handled = false;
        if (mask) {
          if (mask.id === 'catModal') closeCats();
          else if (mask.id === 'importModal') closeImport();
          else if (mask.id === 'editModal') closeEditor();
          else if ($('btnSubClose') && mask === $('subModal')) $('btnSubClose').click();
          else mask.classList.add('hidden');
          handled = true;
        }
        else if (ov && ov.id === 'ovIdle') { dismissIdle(); handled = true; }
        else if (document.body.classList.contains('fs')) { cssFs(false); handled = true; }
        else if (!$('ovError').classList.contains('hidden')) { showOverlay(''); handled = true; }
        try { window.__backHandled = handled; } catch (err) { }
        return;
      }
      if (act === 'menu') { openImport(); return; }
      if (act === 'next') { stepChannel(1); return; }
      if (act === 'prev') { stepChannel(-1); return; }
      // 画面区（焦点在 #screen）：左右 = 快退 15s / 快进 30s，与播控栏那两个按钮同一套时移
      if (!mask && !ov && document.activeElement === document.getElementById('screen')) {
        if (act === 'left') { if (!_doSeek || !_doSeek(-15)) navigate('left'); return; }
        if (act === 'right') { if (!_doSeek || !_doSeek(30)) navigate('right'); return; }
      }
      navigate(act);
      return;
    }
    if (/^[0-9]$/.test(e.key) && !isText && !isSel) { digit(e.key); return; }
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

  /* ---------- 检测更新（GitHub Releases） ---------- */
  const UPD = { latest: null, asset: null, busy: false };

  function verParts(v) {
    return String(v == null ? '' : v).replace(/^v/i, '').trim().split(/[.\-_+]/)
      .map(function (x) { return parseInt(x, 10) || 0; });
  }
  function verCmp(a, b) {
    const A = verParts(a), B = verParts(b), n = Math.max(A.length, B.length);
    for (let i = 0; i < n; i++) {
      const x = A[i] || 0, y = B[i] || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  function updPlatform() {
    let p = 'browser';
    try { p = (window.TVBridge && TVBridge.platform) ? TVBridge.platform() : 'browser'; } catch (e) { }
    if (/android/i.test(p)) return 'android';
    if (/windows/i.test(p)) return 'windows';
    return 'web';
  }

  /* 附件选择：两个变体在同一个 Release 里并行发布，文件名用 -lite 区分
     （TVLivePlayer-Android-lite-5.14.apk / TVLivePlayer-Windows-x64-lite-5.14.exe）。
     ★ 变体必须严格对号：标准版不能把兼容版包装进来，反之亦然——
       装错了要么白屏（老 WebView），要么丢掉新版能力（新设备跑 ES5 包）。 */
  function pickAsset(assets, want) {
    const list = (assets || []).filter(function (a) { return a && want.test(a.name || ''); });
    const mine = list.filter(function (a) { return IS_LITE ? /lite/i.test(a.name) : !/lite/i.test(a.name); });
    return mine[0] || null;
  }
  function updShow() { if ($('updModal')) $('updModal').classList.remove('hidden'); }
  function updHide() { if ($('updModal')) $('updModal').classList.add('hidden'); }
  function updTitle(t) { if ($('updTitle')) $('updTitle').textContent = t; }
  function updMeta(t) {
    const el = $('updMeta'); if (!el) return;
    el.textContent = t || ''; el.classList.toggle('hidden', !t);
  }
  function updNotes(t) {
    const el = $('updNotes'); if (!el) return;
    el.textContent = t || ''; el.classList.toggle('hidden', !t);
  }
  function updTip(t, kind) {
    const el = $('updTip'); if (!el) return;
    if (!t) { el.classList.add('hidden'); return; }
    el.textContent = t;
    el.style.color = kind === 'err' ? '#ffc7bf' : (kind === 'ok' ? '#b6f3d9' : '');
    el.classList.remove('hidden');
  }
  function updBar(pct) {
    const w = $('updBarWrap'), b = $('updBar');
    if (!w || !b) return;
    if (pct == null) { w.classList.add('hidden'); b.style.width = '0'; return; }
    w.classList.remove('hidden');
    b.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + '%';
  }
  function updBtn(go, page) {
    if ($('btnUpdGo')) $('btnUpdGo').classList.toggle('hidden', !go);
    if ($('btnUpdPage')) $('btnUpdPage').classList.toggle('hidden', !page);
  }

  /* 拉最新 release：宿主原生通道优先（不受 CORS 限制、可带 UA、走系统网络栈），
     纯网页/宿主查不到时退回 fetch（GitHub API 带 ACAO:*，浏览器可直连）。 */
  async function fetchLatest() {
    let hostErr = null;
    if (window.TVBridge && TVBridge.isHostPresent && TVBridge.isHostPresent()) {
      try {
        const r = await TVBridge.call('checkUpdate', { repo: REPO }, 20000);
        if (r && r.ok && r.tag) return r;
        if (r && r.message) hostErr = new Error(r.message);
      } catch (e) { hostErr = e; }
    }
    try {
      const resp = await fetch(REL_API, { cache: 'no-store', headers: { 'Accept': 'application/vnd.github+json' } });
      if (!resp.ok) {
        throw new Error('GitHub 返回 HTTP ' + resp.status + (resp.status === 403 ? '（接口限流，请稍后再试）' : ''));
      }
      const j = await resp.json();
      return {
        ok: true, tag: j.tag_name, name: j.name, body: j.body, page: j.html_url,
        assets: (j.assets || []).map(function (a) { return { name: a.name, size: a.size, url: a.browser_download_url }; })
      };
    } catch (e) {
      throw new Error(String((hostErr && hostErr.message) || '') || String(e && e.message || e) || '网络不可用');
    }
  }

  async function checkUpdate() {
    if (UPD.busy) return;
    UPD.busy = true;
    UPD.asset = null;
    updShow();
    updTitle('检查更新');
    updMeta('正在查询 GitHub 上的最新版本…');
    updNotes('');
    updTip('');
    updBar(null);
    updBtn(false, false);
    const plat = updPlatform();
    try {
      const rel = await fetchLatest();
      UPD.latest = rel;
      const newer = verCmp(rel.tag, APP_VERSION) > 0;
      if (!newer) {
        updTitle('已是最新版本');
        updMeta('当前版本 v' + APP_VERSION + '（' + VARIANT_LABEL + '），GitHub 最新 ' + (rel.tag || '—') + '。');
        updBtn(false, true);
        return;
      }
      const want = plat === 'android' ? /\.apk$/i : /\.exe$/i;
      const asset = pickAsset(rel.assets, want);
      UPD.asset = asset || null;
      updTitle('发现新版本 ' + rel.tag);
      updMeta('当前 v' + APP_VERSION + '（' + VARIANT_LABEL + '）→ 最新 ' + rel.tag +
        '（' + (plat === 'android' ? '安卓 · ' : plat === 'windows' ? 'Windows · ' : '网页 · ') + VARIANT_LABEL + '）');
      updNotes(String(rel.body || '').replace(/\r/g, '').trim() || '（该版本没有填写更新说明）');
      if (asset) {
        const mb = asset.size ? (asset.size / 1048576).toFixed(1) + ' MB' : '';
        updTip('安装包：' + asset.name + (mb ? '（' + mb + '）' : ''), 'ok');
        updBtn(true, true);
      } else {
        updTip('该版本没有提供「' + VARIANT_LABEL + '」的安装包（不会给你装错变体），请到发布页手动下载对应版本。', 'err');
        updBtn(false, true);
      }
    } catch (e) {
      updTitle('检查更新失败');
      updMeta(String(e && e.message || e));
      updTip('也可以直接打开发布页手动下载。', 'err');
      updBtn(false, true);
    } finally {
      UPD.busy = false;
    }
  }

  /* 打开 GitHub 发布页。
     WebView 里 window.open 会被拦（Windows WebView2 未处理 NewWindowRequested、
     安卓 WebView 未实现 onCreateWindow），点了就是没反应，所以统一走宿主 openExternal
     交给系统浏览器；实在打不开才把地址显示出来让用户手动复制，不做页面内跳转
     （安卓宿主对 http(s) 是站内导航，跳过去会把播放器变成浏览器）。 */
  function openReleasePage() {
    const fail = function (why) {
      if ($('updPageUrl')) {
        $('updPageUrl').textContent = '手动下载地址：' + REL_PAGE;
        $('updPageUrl').classList.remove('hidden');
      }
      toast('未能自动打开浏览器，地址已显示在弹窗里' + (why ? '（' + why + '）' : ''), 'err');
    };
    if (window.TVBridge && TVBridge.isHostPresent && TVBridge.isHostPresent()) {
      TVBridge.call('openExternal', { url: REL_PAGE }, 8000)
        .then(function (r) {
          if (r && r.ok !== false) toast('已在系统浏览器中打开发布页', 'ok');
          else fail(r && r.message);
        })
        .catch(function (e) { fail(String(e && e.message || e).slice(0, 40)); });
      return;
    }
    try {
      const w = window.open(REL_PAGE, '_blank');
      if (w) toast('已打开发布页', 'ok'); else fail('浏览器拦截了新窗口');
    } catch (e) { fail('调用失败'); }
  }

  async function downloadUpdate() {
    const a = UPD.asset;
    if (!a) { toast('没有可下载的安装包', 'err'); return; }
    const plat = updPlatform();
    if (plat === 'web') { openReleasePage(); return; }
    if ($('btnUpdGo')) $('btnUpdGo').disabled = true;
    updTip(plat === 'windows'
      ? '正在下载新版本，完成后程序会自动重启并替换…'
      : '正在下载安装包，完成后会拉起系统安装界面…');
    updBar(0);
    try {
      const r = await TVBridge.call('downloadUpdate', {
        url: a.url, name: a.name, version: (UPD.latest && UPD.latest.tag) || ''
      }, 900000);
      if (r && r.ok) {
        updBar(100);
        updTip(r.message || (plat === 'windows' ? '下载完成，正在重启…' : '下载完成，正在打开安装界面…'), 'ok');
        if (plat === 'windows') updMeta('程序会退出并替换为新版本；若几秒后没有自动打开，手动双击一次即可。');
      } else {
        updBar(null);
        updTip((r && r.message) || '下载失败', 'err');
      }
    } catch (e) {
      updBar(null);
      updTip('下载失败：' + String(e && e.message || e), 'err');
    } finally {
      if ($('btnUpdGo')) $('btnUpdGo').disabled = false;
    }
  }

  /* Windows 宿主下载时推百分比：PostWebMessageAsJson {type:'updprog', pct:12.3} */
  function bindUpdateProgress() {
    try {
      if (window.chrome && window.chrome.webview && window.chrome.webview.addEventListener) {
        window.chrome.webview.addEventListener('message', function (ev) {
          const d = ev && ev.data;
          if (!d || typeof d !== 'object' || d.type !== 'updprog') return;
          if (typeof d.pct === 'number') {
            updBar(d.pct);
            var mb = function (n) { return (n / 1048576).toFixed(1); };
            var detail = (d.got && d.total)
              ? mb(d.got) + ' / ' + mb(d.total) + ' MB，' + d.pct.toFixed(0) + '%'
              : (d.got ? mb(d.got) + ' MB，' : '') + d.pct.toFixed(0) + '%';
            updTip('正在下载新版本… ' + detail);
          }
        });
      }
    } catch (e) { }
  }

  /* ---------- 绑定 ---------- */
  function bind() {
    $('btnImport').onclick = () => openImport();
    $('btnImport2').onclick = () => openImport();
    if ($('btnIdleClose')) $('btnIdleClose').onclick = dismissIdle;
    $('btnCloseImport').onclick = closeImport;
    if ($('btnCheckUpd')) $('btnCheckUpd').onclick = function () { checkUpdate(); };
    if ($('btnUpdClose')) $('btnUpdClose').onclick = updHide;
    if ($('btnUpdAgain')) $('btnUpdAgain').onclick = function () { checkUpdate(); };
    if ($('btnUpdGo')) $('btnUpdGo').onclick = downloadUpdate;
    if ($('btnUpdPage')) $('btnUpdPage').onclick = openReleasePage;
    if ($('updModal')) $('updModal').onclick = e => { if (e.target === $('updModal')) updHide(); };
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
        const txt = await TVBridge.fetchPlaylist(u, { timeoutMs: 25000 });
        const label = u.replace(/^https?:\/\//, '').slice(0, 30);
        if (applyImport(txt, $('urlReplace').checked, label,
              { kind: 'url', urls: [{ url: u, name: label }], names: [label] })) closeImport();
      } catch (e) {
        toast('拉取失败：' + String(e.message || e).slice(0, 70) + '（浏览器同源限制，建议在 exe/宿主内使用）', 'err');
      }
    };

    /* ---------- 在线源（开源）页签 ---------- */
    const bOnFetch = $('btnOnFetch');
    if (bOnFetch) bOnFetch.onclick = () => fetchOnline(false);
    const bOnAll = $('btnOnSelectAll');
    if (bOnAll) bOnAll.onclick = () => { onlineEntries().forEach(e => { onlineSel[e.key] = true; }); renderOnline(); };
    const bOnNone = $('btnOnSelectNone');
    if (bOnNone) bOnNone.onclick = () => { Object.keys(onlineSel).forEach(k => { onlineSel[k] = false; }); renderOnline(); };
    const bOnCheck = $('btnOnCheckAll');
    if (bOnCheck) bOnCheck.onclick = async () => {
      const keys = Object.keys(onlineSel).filter(k => onlineSel[k]);
      if (!keys.length) { toast('请先勾选要检测的在线源', 'err'); return; }
      const log = $('onLog'); if (log) { log.classList.remove('hidden'); log.textContent = ''; }
      for (const k of keys) {
        const e = TVOnline.find(k); if (!e) continue;
        const urls = TVOnline.urlsFor(e);
        const r = await TVHealth.checkPlaylistUrl(urls[0] && urls[0].u, 18000);
        const line = (r.status === 'ok' ? '✓ ' : '✗ ') + e.name + ' → ' +
          (r.status === 'ok' ? (r.count + ' 频道 / ' + (r.groups || 0) + ' 分组') : (r.status + '：' + (r.why || '')));
        if (log) log.textContent += line + '\n';
        e._lastResult = r.status === 'ok' ? ('上次检测：' + r.count + ' 频道可用') : ('上次检测：' + (r.why || r.status));
      }
      renderOnline();
      toast('勾选源检测完成，结果见日志区', 'ok');
    };
    const bCusAdd = $('btnCusAdd');
    if (bCusAdd) bCusAdd.onclick = addCustomSource;

    /* 地址编辑器 */
    const bEditClose = $('btnEditClose'); if (bEditClose) bEditClose.onclick = closeEditor;
    const bEditSave = $('btnEditSave'); if (bEditSave) bEditSave.onclick = saveEditorUrl;
    const bEditReset = $('btnEditReset');
    if (bEditReset) bEditReset.onclick = () => { $('editUrl').value = ''; $('editNote').value = ''; saveEditorUrl(); };
    const bEditProbe = $('btnEditProbe'); if (bEditProbe) bEditProbe.onclick = probeEditorUrl;
    const editModal = $('editModal');
    if (editModal) editModal.onclick = e => { if (e.target === editModal) closeEditor(); };

    /* 已导入源：批量检测 / 清理失效 / 清除标注 */
    const bCheckAll = $('btnCheckAllSrc'); if (bCheckAll) bCheckAll.onclick = detectAllSources;
    const bClean = $('btnCleanDead'); if (bClean) bClean.onclick = cleanDead;
    const bCleanFail = $('btnCleanFail'); if (bCleanFail) bCleanFail.onclick = cleanFail;
    const bMarks = $('btnClearMarks'); if (bMarks) bMarks.onclick = clearAllMarks;

    /* 频道类别（弹窗）：状态 chips 单选 + 隐藏失效/异常两个开关 + 类别清单 */
    if ($('btnCats')) $('btnCats').onclick = openCats;
    if ($('btnCatClose')) $('btnCatClose').onclick = () => closeCats();
    const stRow = $('catStatus');
    if (stRow) {
      stRow.onclick = e => {
        const b = e.target.closest ? e.target.closest('[data-hf],[data-tog]') : null;
        if (!b) return;
        if (b.dataset.hf) {
          state.healthFilter = b.dataset.hf;
          // 下拉精确指定了某一类状态时，两个隐藏开关就没意义了，统一放开避免"选了没结果"
          if (b.dataset.hf !== 'all') { state.hideDead = false; state.hideFail = false; }
        } else if (b.dataset.tog === 'dead') {
          state.hideDead = !state.hideDead;
          if (state.hideDead) state.healthFilter = 'all';
        } else if (b.dataset.tog === 'fail') {
          state.hideFail = !state.hideFail;
          if (state.hideFail) state.healthFilter = 'all';
        }
        renderGroups(); renderList();
        mark(b);
      };
    }
    if ($('catModal')) $('catModal').onclick = e => { if (e.target === $('catModal')) closeCats(); };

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
    /* 画面区鼠标/触摸交互：单击播放暂停，双击全屏（鼠标用户的自然预期） */
    let lastScreenClick = 0;
    $('screen').addEventListener('click', e => {
      // 覆盖层内的按钮不触发画面切换
      if (e.target.closest('.overlay .box') || e.target.closest('.osd')) return;
      // 点画面就把遥控器焦点放到画面上：此后左右键快退快进、上下键跳顶栏/播控栏
      mark($('screen'));
      if (!state.currentId) return;
      const now = Date.now();
      if (now - lastScreenClick < 320) {        // 双击 → 全屏切换
        lastScreenClick = 0;
        toggleFullscreen();
        return;
      }
      lastScreenClick = now;
      setTimeout(() => {
        if (lastScreenClick && Date.now() - lastScreenClick >= 320) { TVPlayer.toggle(); flashOsd(); }
      }, 330);
    });
    $('screen').style.cursor = 'pointer';

    function cssFs(on) {
      document.body.classList.toggle('fs', !!on);
    }
    function toggleFullscreen() {
      const doc = document, scr = $('screen'); // 只对视频画面元素全屏
      const inFs = !!(doc.fullscreenElement || doc.webkitFullscreenElement || doc.body.classList.contains('fs'));
      if (!inFs) {
        // HTML5 全屏照常请求（Windows WebView2 走此路真全屏）。
        // 关键：安卓 WebView 对非 video 元素的 requestFullscreen 只"受理不执行"——promise 不 reject、
        // 界面无任何变化（用户看到的"全屏(F11退出)"toast 即此情形）。所以无论请求是否被受理，
        // 都无条件叠加 CSS 兜底全屏：position:fixed 在任何 WebView 都必然生效。
        const rq = scr.requestFullscreen || scr.webkitRequestFullscreen;
        if (rq) {
          try { const p = rq.call(scr); if (p && p.catch) p.catch(() => {}); } catch (err) {}
        }
        cssFs(true);
        toast('全屏（返回键 / Esc / 再双击退出）');
      } else {
        if (doc.fullscreenElement || doc.webkitFullscreenElement) {
          const ex = doc.exitFullscreen || doc.webkitExitFullscreen;
          if (ex) { try { const p = ex.call(doc); if (p && p.catch) p.catch(() => {}); } catch (err) {} }
        }
        cssFs(false);
      }
    }
    // 标准全屏被系统方式退出（Esc / F11 / 系统手势）时，同步清掉 CSS 兜底类，避免状态错位
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => {
      document.addEventListener(ev, () => {
        if (!(document.fullscreenElement || document.webkitFullscreenElement)) document.body.classList.remove('fs');
      });
    });
    // OSD 短暂显示后自动隐藏，避免遮挡画面
    let osdTimer = null;
    function flashOsd() {
      const o = $('osd');
      o.classList.remove('hidden'); o.style.opacity = '1';
      clearTimeout(osdTimer);
      osdTimer = setTimeout(() => { o.style.opacity = '0'; }, 2600);
    }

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

    /* ---------- 快进快退 / 时移 ---------- */
    function fmtT(sec) {
      sec = Math.max(0, Math.round(sec));
      const m = Math.floor(sec / 60), s = sec % 60;
      return m + ':' + (s < 10 ? '0' : '') + s;
    }
    function doSeek(sec) {
      const t = TVPlayer.seekBy(sec);
      if (t === null || t === undefined) {
        toast(sec < 0 ? '该直播源未提供时移窗口，无法回退' : '已到可快进的边缘', 'err');
        return false;                  // 没时移窗口时返回 false：画面里的 ←→ 改去列表/别的去处，不再把遥控器卡死在画面上
      }
      flashOsd();
      return true;
    }
    _doSeek = doSeek; /* 供 onKey 的遥控器 ←→ 时移使用 */
    $('btnBack15').onclick = () => doSeek(-15);
    $('btnBack30').onclick = () => doSeek(-30);
    $('btnBack60').onclick = () => doSeek(-60);
    $('btnFwd30').onclick = () => doSeek(30);
    $('btnLive').onclick = () => { if (TVPlayer.toLive() !== null) toast('已回到直播', 'ok'); };
    const seekBar = $('seekBar'), seekBox = $('seekBox'), seekLbl = $('seekLbl');
    let seekDrag = false;
    seekBar.addEventListener('pointerdown', () => { seekDrag = true; });
    ['pointerup', 'change'].forEach(ev => seekBar.addEventListener(ev, () => { seekDrag = false; }));
    seekBar.addEventListener('input', () => {
      const i = TVPlayer.seekInfo();
      if (!i || !i.end) return;
      const t = i.start + (i.end - i.start) * (seekBar.value / 1000);
      if (TVPlayer.seekTo(t) !== null) {
        seekLbl.textContent = i.mode === 'vod'
          ? fmtT(t) + ' / ' + fmtT(i.end)
          : '直播 -' + fmtT(i.end - t);
      }
    });
    // 500ms 轮询：刷新进度条 / 时移标签 / 回直播按钮可见性
    setInterval(() => {
      const i = TVPlayer.seekInfo();
      const has = i && i.end && (i.end - i.start) > 5;
      seekBox.style.display = has ? '' : 'none';
      if (!has) { $('btnLive').style.display = 'none'; return; }
      if (!seekDrag) seekBar.value = String(Math.round(1000 * (i.pos - i.start) / (i.end - i.start)));
      seekLbl.textContent = i.mode === 'vod'
        ? fmtT(i.pos) + ' / ' + fmtT(i.end)
        : '直播 -' + fmtT(i.behind);
      $('btnLive').style.display = (i.mode === 'live' && i.behind > 8) ? '' : 'none';
    }, 500);
    // 键盘快捷键：[ / , 回退15s；] / . 快进30s；L 回直播（不占用上下左右焦点导航）
    document.addEventListener('keydown', e => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === '[' || e.key === ',') doSeek(-15);
      else if (e.key === ']' || e.key === '.') doSeek(30);
      else if (e.key === 'l' || e.key === 'L') { if (TVPlayer.toLive() !== null) toast('已回到直播', 'ok'); }
    });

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

    // Windows 端 .ts 等内置无法解码的格式，可配置外部播放器(VLC/MPV/PotPlayer)兜底
    if (TVBridge.platform() === 'windows') {
      const extBtn = $('btnExtPlayer'), extBox = $('extBox'), extPath = $('extPath');
      if (extBtn && extBox && extPath) {
        extBtn.style.display = '';
        extPath.value = (TVBridge.getExternalPlayer ? TVBridge.getExternalPlayer() : '');
        extBtn.onclick = () => { extBox.style.display = (extBox.style.display === 'none' ? '' : 'none'); };
        $('btnExtSave').onclick = () => {
          if (TVBridge.setExternalPlayer) TVBridge.setExternalPlayer(extPath.value.trim());
          toast(extPath.value.trim() ? '已保存外部播放器路径' : '已恢复自动探测', 'ok');
          extBox.style.display = 'none';
        };
      }
    }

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
      toast(state.tvMode ? '电视模式：字号放大，方向键移动焦点（频道行上↑↓即换台），画面里←→快退快进' : '已切回桌面模式', 'ok');
      Focus.refocus();
    };

    document.addEventListener('keydown', onKey);
    // 供宿主转发遥控器按键
    TVBridge.onKey(code => {
      if (code === 'oklong') { toggleFullscreen(); return; } // 遥控器 OK 长按 = 全屏切换
      const map = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter', back: 'Escape', menu: 'ContextMenu', next: 'MediaTrackNext', prev: 'MediaTrackPrevious' };
      // 遥控器媒体专用键：无视焦点直接生效（playpause/play/pause/ff/rw/mute）
      if (code === 'playpause' || code === 'play' || code === 'pause') {
        const v = TVPlayer.videoEl();
        if (code === 'play' && v && !v.paused) return;
        if (code === 'pause' && v && v.paused) return;
        TVPlayer.toggle(); flashOsd(); return;
      }
      if (code === 'ff') { if (_doSeek) _doSeek(30); return; }
      if (code === 'rw') { if (_doSeek) _doSeek(-15); return; }
      if (code === 'mute') {
        const v = TVPlayer.videoEl();
        if (v) { v.muted = !v.muted; $('btnMute').textContent = v.muted ? '🔇' : '🔊'; toast(v.muted ? '已静音' : '取消静音'); }
        return;
      }
      const k = map[code];
      if (k) onKey({ key: k, code: k, target: document.body, preventDefault() { } });
    });

    // 播放中保持屏幕常亮
    TVPlayer.on(st => { TVBridge.wakeLock(st === 'playing'); });
  }

  function updatePlatform() {
    const p = TVBridge.probe();
    const plat = TVBridge.platform();
    const labelMap = { windows: 'Windows 桌面宿主', 'android-tv': '安卓电视宿主', android: '安卓宿主', 'browser-win': 'Windows 浏览器', browser: '浏览器直开' };
    // 宿主的 platform() 可能给出 windows-webview2 / android-webview 这类细分名，这里归一成一句中文，避免顶栏出现两遍同样的词
    const label = labelMap[plat] || (plat.indexOf('windows') === 0 ? 'Windows 桌面宿主' : plat.indexOf('android') === 0 ? (plat.indexOf('tv') >= 0 ? '安卓电视宿主' : '安卓宿主') : plat);
    const hostTxt = (p.host && p.host !== plat && p.host !== label) ? ' · ' + p.host : '';
    $('platBadge').textContent = label + hostTxt + ' · 视口' + window.innerWidth + '×' + window.innerHeight;
    $('platBadge').className = 'badge' + (p.present ? ' native' : '');
    $('engineBadge').textContent = '播放引擎 ' + (p.hlsJs ? (p.mse ? 'hls.js 就绪' : 'hls.js（无 MSE）') : '系统播放器') + (p.nativeVideo ? ' + 原生' : '');
  }

  // 窗口尺寸变化时刷新顶栏的"视口 W×H"，否则拖大窗口后徽章还写着旧尺寸
  var _vpTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(_vpTimer);
    _vpTimer = setTimeout(updatePlatform, 250);
    // 横竖屏切换后重写一次 object-fit：部分安卓 WebView 旋转时不重算替换元素的适配，
    // 画面会被拉变形或只显示一部分；重写样式即可让内核重新算一遍。
    const v = $('video');
    if (v) v.style.objectFit = state.ratio || 'contain';
  });

  /* ---------- 启动 ---------- */
  function boot() {
    // 标题后的版本号 + 宿主下载进度通道
    const verEl = $('appVer'); if (verEl) { verEl.textContent = 'v' + APP_VERSION + ' ' + VARIANT_LABEL; verEl.title = '当前程序版本 v' + APP_VERSION + '（' + VARIANT_LABEL + '）'; }
    bindUpdateProgress();
    // 只有本机从未存过频道数据（首次运行）才放示例流；已管理过则尊重用户的选择，包括清空
    if (!load()) seedSample();
    // 已经导入过源（或用户关过一次欢迎页）就别再弹欢迎卡：HTML 里它默认是可见的
    if (allChannels().length || idleSeen()) $('ovIdle').classList.add('hidden');
    document.body.classList.toggle('tv', state.tvMode);
    if (state.tvMode) $('btnTv').textContent = '退出电视模式';
    bind();
    renderGroups(); renderList(); updatePlatform();
    TVBridge.onReady(() => { updatePlatform(); toast('宿主已接管，原生能力可用', 'ok'); });
    // 启动恢复：记住的上次频道自动续播（两端一致）；已删/已清空则回落到首行聚焦
    setTimeout(() => {
      const last = currentChannel();
      if (last) {
        // ① 先把左侧定位到上次频道所在分组，并清掉会把它滤掉的搜索/失效过滤
        state.activeGroup = last.group || '全部';
        state.query = ''; $('searchBox').value = '';
        state.healthFilter = 'all'; state.hideDead = false; state.hideFail = false;
        renderGroups(); renderList();
        // ② 计算可见列表并起播（playAt 内部会重建列表 DOM）
        const list = visibleChannels();
        const idx = list.indexOf(last);
        playAt(list.length ? list : [last], last);
        // ③ playAt 之后重新取行，才能标记到真实存在的节点并滚动定位
        const rows = document.querySelectorAll('.list .ch');
        const idxFocus = (idx >= 0 && rows[idx]) ? rows[idx] : document.querySelector('.list .ch');
        if (idxFocus) mark(idxFocus);
        toast('已恢复上次频道：' + last.name, 'ok');
      }
      // 启动后的默认焦点：欢迎层还开着就落它第一个按钮，否则直接落画面
      // （画面是遥控器的主状态：左右快退快进、上下跳顶栏/播控栏，OK 播放暂停）
      const idle = $('ovIdle');
      let startFocus = null;
      if (idle && !idle.classList.contains('hidden')) {
        const b = visibleOf(idle.querySelectorAll('.focusable')); startFocus = b[0] || null;
      }
      if (!startFocus) startFocus = $('screen') || document.querySelector('.list .ch');
      if (startFocus) mark(startFocus);
    }, 100);
    const p = TVBridge.probe();
    if (!p.present && location.protocol === 'file:') {
      toast('浏览器直接双击打开：部分频道可能因跨域受限，建议用 Windows exe 或安卓 apk 运行', 'err');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
