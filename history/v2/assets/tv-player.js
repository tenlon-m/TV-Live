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

  /* 走 hls.js */
  function playWithHlsJs(url) {
    destroyHls();
    S.hls = new window.Hls({
      lowLatencyMode: true,
      enableWorker: true,
      backBufferLength: 30,
      manifestLoadingTimeOut: 12000,
      manifestLoadingMaxRetry: 2,
      fragLoadingMaxRetry: 4,
      // 卫星/IPTV 转出的 TS 流常见音视频不同步，放宽缓冲
      maxBufferHole: 0.6,
      liveSyncDurationCount: 3
    });
    S.hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      emit('playing', { levels: S.hls.levels.length, engine: 'hls.js' });
      video.play().catch(() => emit('paused', {}));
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
    video.play().then(() => emit('playing', { engine: '原生 HLS/直连' }))
      .catch(e => {
        // 常见：自动播放策略拦截，或有 mixed content
        const loc = String(location.href);
        if (loc.startsWith('https') && /^http:\/\//i.test(url)) {
          emit('error', { err: '页面为 https 而频道地址是 http（混合内容被拦截）。请在 Windows exe 或安卓宿主内播放，或改用 https 源。' });
        } else {
          emit('error', { err: '原生播放失败：' + e.message });
        }
      });
    video.onerror = () => emit('error', { err: '该地址无法由系统播放器解码，请尝试切换引擎或改用 HLS 地址。' });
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
    if (video.paused) { video.play().catch(() => { }); emit('playing', {}); }
    else { video.pause(); emit('paused', {}); }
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
    setEngine(e) { S.engine = e; }, getEngine() { return S.engine; },
    videoEl() { return video; }, selfTest: selfTest
  };
})();
