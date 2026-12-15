/* SECTION: player
 * 播放控制层：把频道地址交给合适的引擎。
 *   引擎1 hls.js（MSE，网页与 Windows 通用，支持自适应码率）
 *   引擎2 原生 HLS（浏览器/系统直接播 .m3u8）
 *   引擎3 宿主原生播放器（安卓 Media3 / Windows 硬件解码，由 TVBridge 接管）
 * 对外只暴露 TVPlayer.play(channel) / stop() / 状态回调。
 */
window.TVPlayer = (function () {
  'use strict';

  const S = { engine: 'auto', hls: null, current: null, state: 'idle', err: '', retry: 0 };
  let video = null;
  const listeners = [];

  function emit(state, detail) {
    S.state = state;
    if (detail && detail.err !== undefined) S.err = detail.err;
    listeners.forEach(fn => { try { fn(state, detail || {}, S); } catch (e) { console.warn(e); } });
  }
  function on(fn) { listeners.push(fn); }

  function supportedHls() { return typeof window.Hls === 'function' && window.Hls.isSupported(); }

  function destroyHls() {
    if (S.hls) { try { S.hls.destroy(); } catch (e) { } S.hls = null; }
    if (video) { try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) { } }
  }

  function pickEngine(channel, route) {
    // 宿主已接管 → 原生
    if (route.mode === 'native') return 'native';
    // 用户显式要求原生（安卓盒子硬件解码更稳）
    if (S.engine === 'native') return TVBridge.canNative() ? 'native' : (supportedHls() ? 'hlsjs' : 'video');
    if (S.engine === 'hlsjs') return supportedHls() ? 'hlsjs' : 'video';
    if (S.engine === 'video') return 'video';
    // auto：优先 hls.js（能给出准确的失败原因），系统能直接播 HLS 时也可
    if (route.mode === 'hls' && supportedHls()) return 'hlsjs';
    return 'video';
  }

  /* 自动起播：自动播放策略拦截（NotAllowedError）时降级为静音起播、成功后立即恢复声音；
   * 偶发的中断（AbortError 等）延迟重试一次；仍失败则回调/进入已暂停态，等用户按键续播 */
  function autostart(onFail, onOk) {
    const tryOnce = (left) => video.play().then(() => { if (onOk) onOk(); }).catch(err => {
      const name = err && err.name ? String(err.name) : '';
      if (name === 'NotAllowedError') {
        video.muted = true;
        video.play().then(() => { video.muted = false; if (onOk) onOk(); }).catch(() => emit('paused', {}));
      } else if (left > 0) {
        setTimeout(() => { if (S.current) tryOnce(left - 1); }, 450);
      } else if (onFail) { onFail(err); }
      else { emit('paused', {}); }
    });
    tryOnce(1);
  }

  /* 走 hls.js */
  function playWithHlsJs(url) {
    destroyHls();
    S.hls = new window.Hls({
      lowLatencyMode: true,
      enableWorker: true,
      backBufferLength: 90, /* 允许时移回退最多约 90 秒 */
      manifestLoadingTimeOut: 12000,
      manifestLoadingMaxRetry: 2,
      fragLoadingMaxRetry: 4,
      // 卫星/IPTV 转出的 TS 流常见音视频不同步，放宽缓冲
      maxBufferHole: 0.6,
      liveSyncDurationCount: 3
    });
    S.hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      emit('playing', { levels: S.hls.levels.length, engine: 'hls.js' });
      autostart();
    });
    S.hls.on(window.Hls.Events.ERROR, (ev, data) => {
      if (!data.fatal) return;
      if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR && S.retry < 2) {
        S.retry++; emit('retrying', { err: '网络中断，第 ' + S.retry + ' 次重连' });
        setTimeout(() => { try { S.hls.startLoad(); } catch (e) { } }, 1200);
        return;
      }
      if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && S.retry < 2) {
        S.retry++; emit('retrying', { err: '解码异常，尝试恢复' });
        try { S.hls.recoverMediaError(); } catch (e) { }
        return;
      }
      S.retry = 0;
      emit('error', { err: describeHlsError(data) });
    });
    S.hls.loadSource(url);
    S.hls.attachMedia(video);
    return 'hls.js';
  }

  function describeHlsError(data) {
    const map = {
      network: '清单或分片请求失败（地址不可达 / 跨域被拒 / 需要登录）',
      media: '解码失败（该流的封装或编码不受支持）',
      other: '播放器内部错误'
    };
    const t = data && data.type ? String(data.type).toLowerCase().split('_')[0] : 'other';
    return (map[t] || map.other) + '｜' + (data && data.details ? data.details : '未知细节');
  }

  /* 走 video 元素原生 HLS/直连 */
  function playWithVideoEl(url) {
    destroyHls();
    video.src = url;
    autostart(err => {
      // 常见：自动播放策略拦截，或有 mixed content
      const loc = String(location.href);
      if (loc.startsWith('https') && /^http:\/\//i.test(url)) {
        emit('error', { err: '页面为 https 而频道地址是 http（混合内容被拦截）。请在 Windows exe 或安卓宿主内播放，或改用 https 源。' });
      } else {
        emit('error', { err: '原生播放失败：' + ((err && err.message) || err || '未知原因') });
      }
    }, () => emit('playing', { engine: '原生 HLS/直连' }));
    video.onerror = () => emit('error', { err: '该地址无法由系统播放器解码（多为 .ts/.flv/.mkv 等内置播放器不支持的格式）。安卓端可用原生 Media3 播放，Windows 端请在「设置」里配置外部播放器（VLC/MPV/PotPlayer）。' });
    return 'video';
  }

  /* 走宿主原生播放器 */
  async function playWithNative(url, route) {
    destroyHls();
    const r = route.info || await TVBridge.attachNativePlayer(url);
    document.body.classList.add('native-video');
    emit('playing', { engine: '原生播放器', native: r });
    return 'native';
  }

  /* 走外部播放器（Windows 无原生接管时的兜底）：VLC / MPV / PotPlayer */
  async function playWithExternal(url) {
    destroyHls();
    const customPath = (TVBridge.getExternalPlayer && TVBridge.getExternalPlayer()) ? TVBridge.getExternalPlayer() : '';
    let r;
    try {
      r = await TVBridge.call('openExternalPlayer', { url: url, playerPath: customPath });
    } catch (e) {
      r = { ok: false, message: String((e && e.message) || e) };
    }
    if (r && r.ok) {
      document.body.classList.add('native-video');
      emit('playing', { engine: '外部播放器' });
      return 'external';
    }
    throw new Error((r && r.message) || '未找到可用的外部播放器（VLC / MPV / PotPlayer）。请在「设置」里指定，或改用安卓端原生播放器。');
  }

  async function play(channel) {
    if (!video) video = document.getElementById('video');
    if (!channel) { emit('idle', {}); return; }
    S.current = channel; S.retry = 0;
    document.body.classList.remove('native-video');
    emit('loading', { channel: channel, err: '' });

    let route;
    try {
      route = await TVBridge.routeUrl(channel.url);
    } catch (e) {
      emit('error', { err: e.message, channel: channel });
      return;
    }

    try {
    if (route.mode === 'native') { await playWithNative(route.url, route); return; }
    if (route.mode === 'external') { await playWithExternal(route.url); return; }
    const engine = pickEngine(channel, route);
      if (engine === 'native') {
        const r = await TVBridge.attachNativePlayer(route.url);
        document.body.classList.add('native-video');
        emit('playing', { engine: '原生 Media3', native: r });
        return;
      }
      if (engine === 'hlsjs') playWithHlsJs(route.url);
      else playWithVideoEl(route.url);
      S.usedEngine = engine;
    } catch (e) {
      emit('error', { err: '启动播放失败：' + e.message });
    }
  }

  function stop() {
    destroyHls();
    document.body.classList.remove('native-video');
    TVBridge.detachNativePlayer();
    S.current = null;
    emit('idle', {});
  }

  function toggle() {
    if (!video) return;
    if (video.paused) { video.play().then(() => emit('playing', {})).catch(() => emit('paused', {})); }
    else { video.pause(); emit('paused', {}); }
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
    let start = 0, end = 0;
    const sk = video.seekable;
    if (sk && sk.length) { try { start = sk.start(0); end = sk.end(sk.length - 1); } catch (e) { } }
    const pos = video.currentTime || 0;
    const dur = isFinite(video.duration) ? video.duration : 0;
    const vod = dur > 0 && Math.abs(end - dur) < 2 && (end - start) > 5;
    return {
      mode: vod ? 'vod' : 'live',
      start: start, end: end, pos: pos, duration: dur,
      behind: Math.max(0, end - pos),
      canRewind: (end - start) > 5 && (pos - start) > 3,
      canForward: (end - pos) > 3
    };
  }
  function seekBy(sec) {
    if (!video) return null;
    const i = seekInfo();
    if (!i || !i.end) return null;
    if (sec < 0 && !i.canRewind) return null;
    if (sec > 0 && !i.canForward) return null;
    const t = Math.max(i.start, Math.min(i.end, video.currentTime + sec));
    try { video.currentTime = t; return t; } catch (e) { return null; }
  }
  function seekTo(t) {
    if (!video) return null;
    const i = seekInfo();
    if (!i || !i.end) return null;
    t = Math.max(i.start, Math.min(i.end, t));
    try { video.currentTime = t; return t; } catch (e) { return null; }
  }
  function toLive() {
    if (!video) return null;
    const i = seekInfo();
    if (!i || i.mode !== 'live' || !i.end) return null;
    try { video.currentTime = i.end; video.play().catch(() => { }); return i.end; } catch (e) { return null; }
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
    const p = TVBridge.probe();
    const rows = [
      ['宿主环境', p.host || '无（浏览器直开）', p.present ? 'ok' : 'stub'],
      ['播放平台', TVBridge.platform(), 'info'],
      ['MSE（hls.js 依赖）', p.mse ? '可用' : '不可用', p.mse ? 'ok' : 'err'],
      ['hls.js 已加载', p.hlsJs ? '是' : '否', p.hlsJs ? 'ok' : 'err'],
      ['原生播放器接管', p.nativeVideo ? '宿主已实现' : '未实现（降级 hls.js）', p.nativeVideo ? 'ok' : 'stub'],
      ['Wake Lock', ('wakeLock' in navigator) ? '支持' : '不支持', 'info']
    ];
    return rows;
  }

  return {
    play: play, stop: stop, toggle: toggle, setVolume: setVolume,
    on: on, state: () => S, engineLabel: engineLabel,
    seekInfo: seekInfo, seekBy: seekBy, seekTo: seekTo, toLive: toLive,
    setEngine(e) { S.engine = e; }, getEngine() { return S.engine; },
    videoEl() { return video; }, selfTest: selfTest
  };
})();
