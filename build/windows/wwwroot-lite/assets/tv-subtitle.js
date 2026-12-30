function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
/* SECTION: AI 实时字幕（识别 + 翻译）
 * 链路：<video> → captureStream/createMediaElementSource → 16k 单声道 → 每 N 秒切一段 WAV
 *      → POST 语音识别（不传 language 即自动判语种）→ 语种≠目标语言则翻译 → 画面底部大字幕
 *
 * 为什么请求都走宿主：网页里调第三方接口会被 CORS 卡住；http 接口在 https 页面还会被混合内容拦。
 * 宿主（WebView2 / Media3）直发请求没有这两个限制，所以优先 TVBridge.call('subtitleAsr'|'subtitleTranslate')，
 * 只有纯浏览器打开单文件版时才退回 fetch。
 *
 * 语音识别不是"聊天模型"能替代的：Ollama 只做对话，识别必须另跑 faster-whisper 一类服务（默认 :8000）。
 * 翻译可以用 Ollama（:11434），但 qwen3 系列是思考型模型，必须走原生 /api/chat 且 think:false，否则要两分钟。
 */
window.TVSubtitle = function () {
  'use strict';

  var CFG_KEY = 'tv_sub_cfg_v1';
  var PRESETS = {
    local: {
      label: '本机（识别 :8000 + Ollama :11434）',
      baseUrl: 'http://127.0.0.1:8000/v1',
      mtBase: 'http://127.0.0.1:11434/v1',
      asrModel: '',
      mtModel: '',
      asrPath: '/audio/transcriptions',
      mtPath: '/chat/completions'
    },
    lan: {
      // 电视/平板自己跑不动模型时用这个：借同一屋檐下电脑的算力，把 127.0.0.1 换成电脑的 IPv4
      label: '局域网借电脑算力（电视/平板用）',
      baseUrl: 'http://192.168.1.10:8000/v1',
      mtBase: 'http://192.168.1.10:11434/v1',
      asrModel: '',
      mtModel: '',
      asrPath: '/audio/transcriptions',
      mtPath: '/chat/completions'
    },
    siliconflow: {
      label: '硅基流动（有免费模型，需注册 Key）',
      baseUrl: 'https://api.siliconflow.cn/v1',
      mtBase: '',
      asrModel: 'FunAudioLLM/SenseVoiceSmall',
      mtModel: 'Qwen/Qwen2.5-7B-Instruct',
      asrPath: '/audio/transcriptions',
      mtPath: '/chat/completions'
    },
    openai: {
      label: 'OpenAI',
      baseUrl: 'https://api.openai.com/v1',
      mtBase: '',
      asrModel: 'whisper-1',
      mtModel: 'gpt-4o-mini',
      asrPath: '/audio/transcriptions',
      mtPath: '/chat/completions'
    },
    custom: {
      label: '自定义',
      baseUrl: '',
      mtBase: '',
      asrModel: '',
      mtModel: '',
      asrPath: '/audio/transcriptions',
      mtPath: '/chat/completions'
    }
  };
  var LANGS = [{
    v: 'zh',
    n: '中文'
  }, {
    v: 'zh-TW',
    n: '繁体中文'
  }, {
    v: 'en',
    n: '英语'
  }, {
    v: 'ja',
    n: '日语'
  }, {
    v: 'ko',
    n: '韩语'
  }, {
    v: 'fr',
    n: '法语'
  }, {
    v: 'de',
    n: '德语'
  }, {
    v: 'es',
    n: '西班牙语'
  }, {
    v: 'ru',
    n: '俄语'
  }, {
    v: 'pt',
    n: '葡萄牙语'
  }, {
    v: 'it',
    n: '意大利语'
  }, {
    v: 'ar',
    n: '阿拉伯语'
  }, {
    v: 'hi',
    n: '印地语'
  }, {
    v: 'th',
    n: '泰语'
  }, {
    v: 'vi',
    n: '越南语'
  }, {
    v: 'tr',
    n: '土耳其语'
  }, {
    v: 'id',
    n: '印尼语'
  }, {
    v: 'ms',
    n: '马来语'
  }, {
    v: 'nl',
    n: '荷兰语'
  }, {
    v: 'pl',
    n: '波兰语'
  }, {
    v: 'uk',
    n: '乌克兰语'
  }, {
    v: 'fa',
    n: '波斯语'
  }, {
    v: 'he',
    n: '希伯来语'
  }, {
    v: 'el',
    n: '希腊语'
  }];
  var SRC_LANGS = [{
    v: '',
    n: '自动识别'
  }].concat(LANGS);
  function $(id) {
    return document.getElementById(id);
  }
  function defaultFont() {
    return 60;
  }
  function defaultCfg() {
    return {
      on: false,
      preset: 'local',
      baseUrl: 'http://127.0.0.1:8000/v1',
      mtBase: 'http://127.0.0.1:11434/v1',
      apiKey: '',
      asrPath: '/audio/transcriptions',
      mtPath: '/chat/completions',
      asrModel: '',
      mtModel: '',
      srcLang: '',
      target: 'zh',
      chunk: 4,
      showOriginal: true,
      fontSize: defaultFont()
    };
  }
  var cfg = defaultCfg();
  function loadCfg() {
    try {
      var raw = localStorage.getItem(CFG_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (!d || _typeof(d) !== 'object') return;
      Object.keys(defaultCfg()).forEach(function (k) {
        if (d[k] !== undefined && d[k] !== null) cfg[k] = d[k];
      });
      cfg.on = false; // 每次启动不自动开，避免无网络时后台不停发请求
    } catch (e) {}
  }
  function saveCfg() {
    try {
      var out = {};
      Object.keys(defaultCfg()).forEach(function (k) {
        out[k] = cfg[k];
      });
      localStorage.setItem(CFG_KEY, JSON.stringify(out));
    } catch (e) {}
  }

  /* ---------------- 状态提示 ---------------- */
  var statusHandlers = [];
  var lastStatus = '';
  var stateTimer = null;

  /* 状态条只放"一句话"，长报错一律截断——否则它会横占半个画面，看起来像字幕跑错位置 */
  function shortText(t) {
    var s = String(t || '').replace(/\s+/g, ' ').trim();
    return s.length > 42 ? s.slice(0, 41) + '…' : s;
  }
  function emitStatus(state, text, extra) {
    var st = {
      state: state,
      text: text || ''
    };
    if (extra) Object.keys(extra).forEach(function (k) {
      st[k] = extra[k];
    });
    var sig = state + '|' + st.text;
    if (sig !== lastStatus) {
      lastStatus = sig;
      var badge = $('subState');
      if (badge) {
        badge.textContent = shortText(text);
        badge.className = 'substate' + (state === 'error' ? ' err' : state === 'live' ? ' live' : '') + (text ? '' : ' hidden');
        if (stateTimer) {
          clearTimeout(stateTimer);
          stateTimer = null;
        }
        if (text) {
          var keep = state === 'error' ? 12000 : 4000;
          stateTimer = setTimeout(function () {
            if (badge && badge.textContent === shortText(text)) badge.classList.add('hidden');
          }, keep);
        }
      }
    }
    statusHandlers.forEach(function (fn) {
      try {
        fn(st);
      } catch (e) {}
    });
  }
  function onStatus(fn) {
    statusHandlers.push(fn);
  }

  /* ---------------- 音频采集 ---------------- */
  var A = {
    ctx: null,
    srcNode: null,
    stream: null,
    streamSrc: null,
    proc: null,
    sink: null,
    video: null,
    buf: [],
    samples: 0,
    running: false,
    keepAlive: false,
    lastCapErr: '',
    outGain: null,
    onVol: null,
    wasMuted: false,
    // 断句状态：靠能量判断“这句话说完了”，说完立刻切，不再死等固定秒数
    voiced: false,
    ms: 0,
    silenceMs: 0,
    flush: false
  };
  function newCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      return new AC();
    } catch (e) {
      return null;
    }
  }

  /* 音频上下文必须是 running，否则一旦走 createMediaElementSource 接管，元素的声音就
     全进了一个挂起的上下文 —— 表现就是“有音频解码、进度在走，但一点声音都没有”，
     而且关掉字幕也恢复不了（接管是永久的）。Chromium 的自动播放策略会让非手势内
     创建的 AudioContext 直接 suspended，所以这里必须主动唤醒 + 挂手势兜底。 */
  function resumeCtx() {
    var c = A.ctx;
    if (!c) return false;
    if (c.state === 'running') return true;
    try {
      c.resume();
    } catch (e) {}
    return c.state === 'running';
  }
  var gestureBound = false;
  function bindGestureResume() {
    if (gestureBound) return;
    gestureBound = true;
    var h = function h() {
      if (A.ctx && A.ctx.state !== 'running') {
        try {
          A.ctx.resume();
        } catch (e) {}
      }
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      try {
        document.addEventListener(ev, h, true);
      } catch (e) {}
    });
  }
  var CAP_ERR = '';
  function buildPipeline(video) {
    if (!video) return '没找到视频元素';
    if (!A.ctx) A.ctx = newCtx();
    if (!A.ctx) return '当前设备不支持 Web Audio，无法采集声音';
    bindGestureResume();
    resumeCtx();
    var ctx = A.ctx;

    // 1) 优先 captureStream：元素自身照常出声，我们旁路拿一份音频
    var got = false;
    try {
      var cs = video.captureStream || video.mozCaptureStream;
      if (typeof cs === 'function') {
        A.stream = video.captureStream();
        if (A.stream && A.stream.getAudioTracks && A.stream.getAudioTracks().length) got = true;
      }
    } catch (e) {
      got = false;
    }
    var src = null;
    if (got) {
      try {
        src = ctx.createMediaStreamSource(A.stream);
        A.streamSrc = src;
      } catch (e) {
        got = false;
      }
    }

    // 2) 绝不回落 createMediaElementSource。
    //    实测（WebView2 / Windows）：一旦用 createMediaElementSource 接管 <video>，
    //    元素原本的音频输出被摘走，而这条新通路拿到的却是全零缓冲
    //    （Analyser 在视频稳定播放 t=11→32s 期间 rms/peak 恒为 0），
    //    结果就是“画面在动、进度在走、一点声音都没有”，且接管不可逆、换台也救不回来。
    //    所以宁可不给字幕，也不能把声音弄没。
    if (!got) {
      // 还没起播（源在缓冲/已失效）和真正跨域要分开说，不然用户会以为功能坏了
      var live = video.readyState >= 2 && !video.paused;
      A.lastCapErr = live ? 'cross-origin' : 'not-ready';
      return live ? '这个源不允许旁路取音（跨域限制），为保证声音正常，本频道不启用字幕' : '频道还没起播：等画面出来后字幕会自动接上';
    }

    // 3) 采集节点：ScriptProcessor 兼容性最好（老 Android WebView 没有 AudioWorklet 也认它）
    var proc = ctx.createScriptProcessor(4096, 1, 1);
    var sink = ctx.createGain();
    sink.gain.value = 0; // 必须有出口且静音，否则某些实现不回调
    proc.onaudioprocess = function (ev) {
      if (!A.running) return;
      var ch = ev.inputBuffer.getChannelData(0);
      var copy = new Float32Array(ch.length);
      copy.set(ch);
      A.buf.push(copy);
      A.samples += copy.length;

      // 能量断句：说话→静音 400ms 就认为一句结束，立刻送去识别（字幕跟着人声走）
      var rate = A.ctx ? A.ctx.sampleRate : 48000;
      var blockMs = ch.length * 1000 / rate;
      A.ms += blockMs;
      var sum = 0;
      for (var i = 0; i < ch.length; i += 8) sum += ch[i] * ch[i]; // 抽样算 RMS 足够
      var rms = Math.sqrt(sum / Math.ceil(ch.length / 8));
      if (rms > 0.010) {
        A.voiced = true;
        A.silenceMs = 0;
      } else if (A.voiced) {
        A.silenceMs += blockMs;
      }
      // 声音自检：采集了 6 秒还是没有一点能量，说明进到播放器的音频本来就是静音
      A.lastRms = rms;
      A.lastPeak = Math.max(A.lastPeak || 0, rms);
      if (rms > 0.008) A.loud = (A.loud || 0) + 1;
      if (!A.loud && A.ms > 6000 && !A.loudWarned) {
        A.loudWarned = true;
        emitStatus('warn', '采集到的是静音：检查系统音量与 Windows 音量合成器');
      }
      var cap = (Number(cfg.chunk) || 4) * 1000;
      // 静音断句：段还短（<3 秒）时要求停顿 1.2 秒，否则“The Prime Minister / said the budget…”
      // 这种句中换气会把一句切成两半，译文碎成“首相”“下周”；段够长了 0.7 秒就切，别让画面干等。
      var needSil = A.ms < 3000 ? 1200 : 700;
      if (A.voiced && A.silenceMs >= needSil && A.ms >= 2000) {
        A.flush = true;
        A.flushSil = A.silenceMs;
      } else if (A.ms >= cap + 2000) {
        A.flush = true;
        A.flushSil = A.silenceMs;
      } // 一直在说话，硬切
    };
    try {
      src.connect(proc);
      proc.connect(sink);
      sink.connect(ctx.destination);
      // 4) 回放兜底：WebView2 里 captureStream() 有可能把元素音频“截获走”而不送到扬声器
      //    （现象正是：点了字幕按钮就没声，关掉也不回来）。所以这里主动把采集到的流
      //    接回扬声器，并把元素自身静音，保证任何情况下都只有一份声音、且一定有声音。
      var outGain = ctx.createGain();
      outGain.gain.value = video.muted ? 0 : typeof video.volume === 'number' ? video.volume : 1;
      src.connect(outGain);
      outGain.connect(ctx.destination);
      A.outGain = outGain;
      A.wasMuted = !!video.muted;
      video.muted = true;
      A.onVol = function () {
        if (!A.outGain) return;
        A.outGain.gain.value = A.wasMuted ? 0 : typeof video.volume === 'number' ? video.volume : 1;
      };
      video.addEventListener('volumechange', A.onVol);
    } catch (e3) {
      // 建不起来就别静音，宁可没字幕也要有声音
      try {
        video.muted = !!A.wasMuted;
      } catch (e) {}
      try {
        if (A.outGain) A.outGain.disconnect();
      } catch (e) {}
      A.outGain = null;
      return '音频节点连接失败：' + (e3 && e3.message || e3);
    }
    A.proc = proc;
    A.sink = sink;
    A.video = video;
    // 兜底自检：现在声音由 Web Audio 回放，上下文一挂起就等于没声，必须让用户知道怎么救
    setTimeout(function () {
      if (A.ctx && A.ctx.state !== 'running' && (A.outGain || A.keepAlive)) {
        emitStatus('warn', '声音被浏览器挂起了：点一下画面即可恢复');
        if (window.TVToast) window.TVToast('音频上下文处于挂起状态，播放会没有声音。点一下画面或按任意键即可恢复', 'err');
      }
    }, 1500);
    return '';
  }
  function teardown() {
    try {
      if (A.proc) {
        A.proc.onaudioprocess = null;
        A.proc.disconnect();
      }
    } catch (e) {}
    try {
      if (A.streamSrc) A.streamSrc.disconnect();
    } catch (e) {}
    try {
      if (A.sink) A.sink.disconnect();
    } catch (e) {}
    try {
      if (A.outGain) A.outGain.disconnect();
    } catch (e) {}
    // 注意：A.srcNode 只断开 proc 侧，srcNode→destination 保留，保证换台后仍有声音
    try {
      if (A.srcNode && A.proc) A.srcNode.disconnect(A.proc);
    } catch (e) {}
    // 关键：把捕获流停掉、把元素静音状态还原，否则关字幕后声音回不来
    try {
      if (A.stream) A.stream.getTracks().forEach(function (t) {
        try {
          t.stop();
        } catch (e) {}
      });
    } catch (e) {}
    if (A.video) {
      try {
        if (A.onVol) A.video.removeEventListener('volumechange', A.onVol);
      } catch (e) {}
      try {
        A.video.muted = !!A.wasMuted;
      } catch (e) {}
    }
    A.proc = null;
    A.sink = null;
    A.streamSrc = null;
    A.stream = null;
    A.outGain = null;
    A.onVol = null;
    A.wasMuted = false;
    A.buf = [];
    A.samples = 0;
    A.voiced = false;
    A.ms = 0;
    A.silenceMs = 0;
    A.flush = false;
    openSrc = '';
    openCount = 0; // 半句缓冲跟着一起清，换台后不要把上一台的话拼进来
    resumeCtx(); // 元素音频可能被接管着，上下文一挂起就是全静音
  }

  /* ---------------- WAV 编码（16k 单声道 16bit） ---------------- */
  function resample(input, fromRate, toRate) {
    if (fromRate === toRate) return input;
    var ratio = fromRate / toRate;
    var len = Math.round(input.length / ratio);
    var out = new Float32Array(len);
    for (var i = 0; i < len; i++) {
      var pos = i * ratio;
      var i0 = Math.floor(pos),
        i1 = Math.min(i0 + 1, input.length - 1);
      var frac = pos - i0;
      out[i] = input[i0] * (1 - frac) + input[i1] * frac;
    }
    return out;
  }
  function encodeWav(pcm, rate) {
    var buf = new ArrayBuffer(44 + pcm.length * 2);
    var dv = new DataView(buf);
    function str(off, s) {
      for (var i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i));
    }
    str(0, 'RIFF');
    dv.setUint32(4, 36 + pcm.length * 2, true);
    str(8, 'WAVE');
    str(12, 'fmt ');
    dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true);
    dv.setUint16(22, 1, true);
    dv.setUint32(24, rate, true);
    dv.setUint32(28, rate * 2, true);
    dv.setUint16(32, 2, true);
    dv.setUint16(34, 16, true);
    str(36, 'data');
    dv.setUint32(40, pcm.length * 2, true);
    var off = 44;
    for (var i = 0; i < pcm.length; i++, off += 2) {
      var s = Math.max(-1, Math.min(1, pcm[i]));
      dv.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return new Blob([buf], {
      type: 'audio/wav'
    });
  }
  function takeChunk() {
    if (!A.samples) return null;
    var all = new Float32Array(A.samples),
      off = 0;
    for (var i = 0; i < A.buf.length; i++) {
      all.set(A.buf[i], off);
      off += A.buf[i].length;
    }
    A.buf = [];
    A.samples = 0;
    var rate = A.ctx ? A.ctx.sampleRate : 48000;
    var pcm = resample(all, rate, 16000);
    // 这一刀切在句末还是句中？段尾静音长短是最可靠的信号：
    // 合成语音、播音员的句子常常不带句号，光看标点会把两句拼成一句。
    lastCutSilence = A.flushSil || 0;
    A.flushSil = 0;
    A.voiced = false;
    A.ms = 0;
    A.silenceMs = 0;
    A.flush = false; // 断句状态跟着音频一起清空
    if (pcm.length < 1600) return null; // 不足 0.1 秒没必要发
    return encodeWav(pcm, 16000);
  }
  function blobToB64(blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var s = String(fr.result || '');
        res(s.slice(s.indexOf(',') + 1));
      };
      fr.onerror = function () {
        rej(new Error('音频读取失败'));
      };
      fr.readAsDataURL(blob);
    });
  }

  /* ---------------- 宿主调用 ---------------- */
  function hostPresent() {
    return !!(window.TVBridge && TVBridge.isHostPresent && TVBridge.isHostPresent());
  }

  /* 超时按调用传下去：识别/翻译都是本地大模型，30 秒必然不够 */
  function hostCall(name, payload, timeoutMs) {
    if (hostPresent()) return TVBridge.call(name, payload, timeoutMs);
    return Promise.reject(new Error('NO_HOST'));
  }
  function joinUrl(base, path) {
    var b = String(base || '').replace(/\/+$/, '');
    var p = String(path || '');
    if (!p) return b;
    if (p.charAt(0) !== '/') p = '/' + p;
    return b + p;
  }
  function mtBaseUrl() {
    return cfg.mtBase || cfg.baseUrl || '';
  }
  function mtUrl() {
    return joinUrl(mtBaseUrl(), cfg.mtPath);
  }
  function asrUrl() {
    return joinUrl(cfg.baseUrl, cfg.asrPath);
  }
  function isPrivateHost(u) {
    return /127\.0\.0\.1|localhost|192\.168\.|10\.\d+\.|172\.(1[6-9]|2\d|3[01])\.|\.local/i.test(String(u || ''));
  }
  function portOf(u) {
    var m = String(u || '').match(/:(\d{2,5})(\/|$)/);
    return m ? ':' + m[1] : '';
  }
  function isOllamaLike() {
    return /:11434|ollama/i.test(mtUrl());
  }
  function browserPost(url, body, headers, timeoutMs) {
    var ac = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ac ? setTimeout(function () {
      try {
        ac.abort();
      } catch (e) {}
    }, timeoutMs || 60000) : null;
    return fetch(url, {
      method: 'POST',
      headers: headers || {},
      body: body,
      signal: ac ? ac.signal : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        return {
          ok: r.ok,
          status: r.status,
          body: t
        };
      });
    }).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  /* ---------------- 识别 ---------------- */
  function asr(b64) {
    var payload = {
      url: asrUrl(),
      key: cfg.apiKey,
      model: cfg.asrModel,
      language: cfg.srcLang || '',
      // 空 = 让模型自己判语种
      responseFormat: 'json',
      filename: 'chunk.wav',
      audioB64: b64,
      timeoutSec: 130,
      prompt: (lastSrcText || '').slice(-200) // 上一句当上下文，短段不容易编词
    };
    return hostCall('subtitleAsr', payload, 140000).catch(function (e) {
      if (String(e && e.message || e).indexOf('NO_HOST') !== 0) throw e;
      // 纯浏览器：自己组 multipart
      var bin = atob(b64),
        arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var fd = new FormData();
      fd.append('file', new Blob([arr], {
        type: 'audio/wav'
      }), 'chunk.wav');
      fd.append('model', cfg.asrModel);
      if (cfg.srcLang) fd.append('language', cfg.srcLang);
      if (payload.prompt) fd.append('prompt', payload.prompt);
      fd.append('response_format', 'json');
      var h = {};
      if (cfg.apiKey) h['Authorization'] = 'Bearer ' + cfg.apiKey;
      return browserPost(asrUrl(), fd, h, 140000);
    });
  }
  function parseAsr(body) {
    var d = null;
    try {
      d = typeof body === 'string' ? JSON.parse(body) : body;
    } catch (e) {
      d = null;
    }
    if (!d) return {
      text: String(body || ''),
      lang: ''
    };
    var text = d.text || d.transcript || d.result || d.data && d.data.text || '';
    var lang = d.language || d.lang || d.data && d.data.language || '';
    if (!text && d.segments && d.segments.length) {
      text = d.segments.map(function (s) {
        return s.text || '';
      }).join(' ').trim();
    }
    return {
      text: String(text || ''),
      lang: String(lang || '')
    };
  }

  /* ---------------- 翻译 ---------------- */
  function targetName(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].v === code) return LANGS[i].n;
    return '中文';
  }
  function translateOnce(text) {
    var sys = '你是直播字幕翻译引擎。把用户给出的一句话翻译成' + targetName(cfg.target) + '。只输出译文本身：不要解释、不要原文、不要引号、不要多余标点。' + (cfg.target === 'zh-TW' ? '必须使用繁体字和台湾用语。' : '') + '原文不完整就照原样短译，绝对不要补充原文里没有的信息。';
    var payload = {
      url: mtUrl(),
      key: cfg.apiKey,
      model: cfg.mtModel,
      system: sys,
      text: text,
      timeoutSec: 150,
      // Ollama 的 qwen3 等思考型模型必须走原生接口并关掉思考，否则内容全进 reasoning，content 为空
      native: isOllamaLike()
    };
    return hostCall('subtitleTranslate', payload, 160000).catch(function (e) {
      if (String(e && e.message || e).indexOf('NO_HOST') !== 0) throw e;
      var body = JSON.stringify({
        model: cfg.mtModel,
        stream: false,
        temperature: 0,
        max_tokens: 200,
        messages: [{
          role: 'system',
          content: sys
        }, {
          role: 'user',
          content: text
        }]
      });
      var h = {
        'Content-Type': 'application/json'
      };
      if (cfg.apiKey) h['Authorization'] = 'Bearer ' + cfg.apiKey;
      return browserPost(mtUrl(), body, h, 160000);
    });
  }
  function stripThink(s) {
    return String(s || '').replace(/<think[\s\S]*?<\/think>/gi, '').replace(/^[\s\S]*?<\/think>/i, '').trim();
  }
  function parseMt(body) {
    var d = null;
    try {
      d = typeof body === 'string' ? JSON.parse(body) : body;
    } catch (e) {
      return '';
    }
    if (!d) return '';
    // Ollama 原生 /api/chat
    if (d.message && typeof d.message.content === 'string') return stripThink(d.message.content);
    // Ollama /api/generate
    if (typeof d.response === 'string') return stripThink(d.response);
    // OpenAI 兼容
    if (d.choices && d.choices.length) {
      var c0 = d.choices[0];
      if (c0.message && typeof c0.message.content === 'string') return stripThink(c0.message.content);
      if (typeof c0.text === 'string') return stripThink(c0.text);
    }
    if (typeof d.translation === 'string') return stripThink(d.translation);
    return '';
  }

  /* 本地模型思考链很长，偶发一次超时就重试一次，别让整句字幕丢掉 */
  function translate(text) {
    return translateOnce(text).then(function (r) {
      if (r && r.ok !== false) return r;
      var msg = String(r && r.body || '');
      if (/超时|timeout|timed out/i.test(msg)) return translateOnce(text);
      return r;
    });
  }

  /* ---------------- 模型检测 ---------------- */
  function shortErr(status, body) {
    var b = String(body || '').replace(/\s+/g, ' ').trim();
    if (b.length > 70) b = b.slice(0, 70) + '…';
    return (status ? 'HTTP ' + status + ' ' : '') + b;
  }
  var ASR_RE = /whisper|asr|sensevoice|sense|funasr|paraformer|transcrib|speech|audiotrans/i;
  var MT_RE = /qwen|llama|glm|deepseek|gpt|chat|instruct|mistral|gemma|yi-|moonshot|doubao/i;
  function listModels(url, key) {
    var timeoutSec = 20;
    function pick(body) {
      var d = null;
      try {
        d = typeof body === 'string' ? JSON.parse(body) : body;
      } catch (e) {
        d = null;
      }
      var arr = d && (d.data || d.models) || [];
      var ids = [];
      for (var i = 0; i < arr.length; i++) {
        var it = arr[i];
        var id = typeof it === 'string' ? it : it.id || it.name || it.model;
        if (id) ids.push(String(id));
      }
      return ids;
    }
    return hostCall('subtitleModels', {
      url: joinUrl(url, '/models'),
      key: key || '',
      timeoutSec: timeoutSec
    }, 25000).then(function (r) {
      if (r && r.ok === false) return {
        ok: false,
        err: shortErr(r.status, r.body || r.message)
      };
      return {
        ok: true,
        ids: pick(r && r.body)
      };
    }).catch(function (e) {
      if (String(e && e.message || e).indexOf('NO_HOST') !== 0) return {
        ok: false,
        err: shortErr(0, e && e.message || e)
      };
      var h = {};
      if (key) h['Authorization'] = 'Bearer ' + key;
      var ac = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = ac ? setTimeout(function () {
        try {
          ac.abort();
        } catch (e2) {}
      }, 15000) : null;
      return fetch(joinUrl(url, '/models'), {
        headers: h,
        signal: ac ? ac.signal : undefined
      }).then(function (resp) {
        return resp.text().then(function (t) {
          return {
            ok: resp.ok,
            status: resp.status,
            ids: pick(t),
            err: resp.ok ? '' : shortErr(resp.status, t)
          };
        });
      }).catch(function (e3) {
        return {
          ok: false,
          err: shortErr(0, e3 && e3.message || e3)
        };
      }).finally(function () {
        if (timer) clearTimeout(timer);
      });
    });
  }
  function detectModels(silent) {
    var asrBase = cfg.baseUrl,
      mtB = mtBaseUrl();
    return listModels(asrBase, cfg.apiKey).then(function (ra) {
      return listModels(mtB, cfg.apiKey).then(function (rm) {
        var asrIds = ra.ok ? ra.ids.filter(function (id) {
          return ASR_RE.test(id);
        }) : [];
        var mtIds = rm.ok ? rm.ids.filter(function (id) {
          return !ASR_RE.test(id);
        }) : [];
        if (rm.ok && !mtIds.length && rm.ids.length) mtIds = rm.ids.slice();
        var chosenAsr = asrIds[0] || '';
        var chosenMt = '';
        for (var i = 0; i < mtIds.length; i++) {
          if (MT_RE.test(mtIds[i])) {
            chosenMt = mtIds[i];
            break;
          }
        }
        if (!chosenMt && mtIds.length) chosenMt = mtIds[0];
        var lines = [];
        if (!ra.ok) lines.push('识别服务连不上 ' + (portOf(asrBase) || asrBase) + '：' + ra.err);else if (!asrIds.length) {
          lines.push('识别服务通了，但没有识别类模型（Ollama 只做对话，识别要 faster-whisper）');
          if (isPrivateHost(asrBase) && /:11434/.test(asrBase)) lines.push('提示：识别地址不要填 11434，那是聊天用的');
        } else lines.push('识别服务 ' + asrIds.length + ' 个，已选 ' + chosenAsr);
        if (!rm.ok) lines.push('翻译服务连不上 ' + (portOf(mtB) || mtB) + '：' + rm.err);else if (!mtIds.length) lines.push('翻译服务没返回可用对话模型');else lines.push('翻译服务 ' + mtIds.length + ' 个，已选 ' + chosenMt);
        if (chosenAsr) {
          cfg.asrModel = chosenAsr;
          if ($('subAsrModel')) $('subAsrModel').value = chosenAsr;
        }
        if (chosenMt) {
          cfg.mtModel = chosenMt;
          if ($('subMtModel')) $('subMtModel').value = chosenMt;
        }
        var out = $('subDetectOut');
        if (out) {
          out.textContent = lines.join('\n');
          out.classList.remove('hidden');
        }
        if (!silent) emitStatus(chosenAsr ? 'live' : 'error', chosenAsr ? '模型已自动匹配' : '缺少识别服务');
        return {
          asr: chosenAsr,
          mt: chosenMt,
          asrErr: ra.ok ? '' : ra.err,
          mtErr: rm.ok ? '' : rm.err,
          asrIds: asrIds,
          mtIds: mtIds
        };
      });
    });
  }

  /* 本地识别服务没起来时替用户拉一次：脚本会后台静默启动，首次加载模型要几十秒 */
  var launchTries = 0;
  function autoLaunchAsr() {
    if (!hostPresent()) return null;
    if (launchTries >= 3) return null;
    launchTries++;
    emitStatus('work', '正在启动本地识别服务（第 ' + launchTries + ' 次）…');
    return hostCall('subtitleStartAsr', {}, 20000).catch(function () {
      return null;
    });
  }

  /* ---------------- 文本处理 ---------------- */
  /* whisper 在片头音乐、歌声、人声叠音乐、极短碎片上会退化成
     「四, n, +, n, j, u, u, u…」这种拼音字母 + 单字 + 逗号的输出。
     这类文本还常带着不低的置信度，光靠服务端阈值拦不住；这里按形态再判一次，
     宁可这一段不出字幕，也不要糊一屏乱码。 */
  function looksDegenerate(t) {
    var s = String(t || '').trim();
    if (!s) return true;
    var core = s.replace(/[\s,，。、；;：:!！?？\-—…]/g, '');
    if (!core) return true;
    var cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
    var latin = (s.match(/[A-Za-z]/g) || []).length;
    if (latin >= 6 && cjk <= 1) return true; // 基本全是拉丁碎片
    var toks = s.split(/[\s,，。、；;：:]+/).filter(function (x) {
      return x;
    });
    if (toks.length >= 6) {
      var single = 0;
      for (var i = 0; i < toks.length; i++) if (toks[i].length <= 1) single++;
      if (single / toks.length > 0.7) return true; // 逗号隔开的多是单字
    }
    if (/(.)\1{4,}/.test(s)) return true; // 同一个字刷屏
    if (s.length >= 8) {
      var re = /[\u4e00-\u9fff]{2,4}/g,
        m,
        guard = 0;
      while ((m = re.exec(s)) && guard++ < 40) {
        var w = m[0],
          c = s.split(w).length - 1;
        if (c >= 3 && c * w.length / s.length > 0.5) return true; // 同一片段反复占满
      }
    }
    return false;
  }
  function cleanText(t) {
    var s = String(t || '').replace(/\s+/g, ' ').trim();
    s = s.replace(/^[\s,，。.、；;：:]+|[\s,，。.、；;：:]+$/g, '');
    // 识别模型的常见幻觉尾巴/幻听句子（静音段最容易被编出这些）
    if (/^(字幕由|请不吝|感谢观看|感谢收看|谢谢观看|明镜与点点|amara\.org|字幕提供)/i.test(s)) return '';
    if (/^(点个关注|点赞订阅|关注一下|点赞关注|订阅频道|欢迎订阅)/.test(s)) return '';
    if (/^(thank you for watching|thanks for watching|subtitles? by|subscribe (to|now)|please subscribe)/i.test(s)) return '';
    if (looksDegenerate(s)) {
      lastWasDegen = true;
      return '';
    }
    return s;
  }
  function langCode(raw) {
    var s = String(raw || '').toLowerCase();
    if (!s) return '';
    if (/^(zh[-_]?(tw|hant|hk)|traditional)/.test(s)) return 'zh-TW'; // 繁体要先判，别被下面的 zh 吃掉
    if (s.indexOf('zh') === 0 || /chinese|mandarin|中文/.test(s)) return 'zh';
    if (s.indexOf('en') === 0 || /english/.test(s)) return 'en';
    if (s.indexOf('ja') === 0 || /japanese/.test(s)) return 'ja';
    if (s.indexOf('ko') === 0 || /korean/.test(s)) return 'ko';
    if (s.indexOf('fr') === 0 || /french/.test(s)) return 'fr';
    if (s.indexOf('de') === 0 || /german/.test(s)) return 'de';
    if (s.indexOf('es') === 0 || /spanish/.test(s)) return 'es';
    if (s.indexOf('ru') === 0 || /russian/.test(s)) return 'ru';
    if (s.indexOf('pt') === 0 || /portuguese/.test(s)) return 'pt';
    if (s.indexOf('it') === 0 || /italian/.test(s)) return 'it';
    if (s.indexOf('ar') === 0 || /arabic/.test(s)) return 'ar';
    if (s.indexOf('hi') === 0 || /hindi/.test(s)) return 'hi';
    if (s.indexOf('th') === 0 || /thai/.test(s)) return 'th';
    if (s.indexOf('vi') === 0 || /vietnam/.test(s)) return 'vi';
    if (s.indexOf('tr') === 0 || /turkish/.test(s)) return 'tr';
    if (s.indexOf('id') === 0 || /indonesian/.test(s)) return 'id';
    return s.slice(0, 8);
  }
  function guessLang(text) {
    if (!text) return '';
    if (/[\u4e00-\u9fff]/.test(text)) return 'zh';
    if (/[\u3040-\u30ff]/.test(text)) return 'ja';
    if (/[\uac00-\ud7af]/.test(text)) return 'ko';
    if (/[\u0400-\u04ff]/.test(text)) return 'ru';
    if (/[\u0600-\u06ff]/.test(text)) return 'ar';
    if (/[\u0e00-\u0e7f]/.test(text)) return 'th';
    return 'en';
  }
  function langLabel(code) {
    var c = langCode(code);
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].v === c) return LANGS[i].n;
    return c ? c.toUpperCase() : '未知';
  }

  /* 上一句和这一句高度重合时只保留新增部分，避免整段重复刷屏 */
  function dedupe(prev, cur) {
    var a = String(prev || ''),
      b = String(cur || '');
    if (!a) return b;
    if (a === b) return '';
    var i = 0,
      max = Math.min(a.length, b.length);
    while (i < max && a.charAt(i) === b.charAt(i)) i++;
    if (i >= Math.floor(max * 0.6)) {
      var rest = b.slice(i).trim();
      return rest.length >= 2 ? rest : '';
    }
    return b;
  }

  /* ---------------- 渲染 ---------------- */
  var lastSrcText = '',
    lastCue = '';
  var openSrc = '',
    openCount = 0; // 没说完的半句（等下一段拼成整句）
  var lastCutSilence = 0; // 这一刀切下去时，段尾静音有多长

  function effFont() {
    var sc = $('screen');
    var h = sc && sc.clientHeight ? sc.clientHeight : window.innerHeight || 720;
    var want = cfg.fontSize || defaultFont();
    // 按画面高度取比例：1080p 约 6% 屏高（≈65px，用户设 60 就 60），
    // 720p 自动降到 ≈43px，480p 降到 30px 左右，避免字幕在小屏上糊住半个画面。
    var byScreen = Math.round(h * 0.06);
    return Math.max(28, Math.min(want, byScreen));
  }
  function applyFont() {
    var box = $('subBox');
    if (box) box.style.setProperty('--sub-fs', effFont() + 'px');
    // 窗口很小（小窗预览、手机横屏）时略掉“上一条”，三行叠在一起会盖住画面
    var sc = $('screen'),
      prev = $('subLinePrev');
    if (prev && sc) prev.style.display = sc.clientHeight < 520 ? 'none' : '';
    layoutState();
  }

  /* 状态条跟着字幕框走：贴在字幕正上方一行，没有字幕时落到默认位置。
     左上角那块小字会把画面右上角糊住，电视上尤其碍眼。 */
  function layoutState() {
    var st = $('subState'),
      box = $('subBox'),
      sc = $('screen');
    if (!st) return;
    var base = 58;
    if (document.body.classList.contains('tv')) base = 78;
    if (!box || !sc) {
      st.style.bottom = base + 'px';
      return;
    }
    var br = box.getBoundingClientRect(),
      sr = sc.getBoundingClientRect();
    if (box.classList.contains('hidden') || br.height < 4) {
      st.style.bottom = base + 'px';
      return;
    }
    st.style.bottom = Math.round(sr.bottom - br.top + 8) + 'px';
  }
  function showCue(original, translated) {
    var box = $('subBox'),
      main = $('subLineMain'),
      prev = $('subLinePrev'),
      orig = $('subLineOrig');
    if (!box || !main) return;
    if (lastCue) {
      prev.textContent = lastCue;
      prev.classList.remove('hidden');
    } else {
      prev.textContent = '';
      prev.classList.add('hidden');
    }
    main.textContent = translated || '…';
    main.classList.remove('hidden'); // 关键：主字幕自己也要摘掉 hidden，否则只剩原文在显示
    orig.textContent = cfg.showOriginal ? original || '' : '';
    orig.classList.toggle('hidden', !cfg.showOriginal || !original);
    box.classList.remove('hidden');
    applyFont();
  }
  function clearCue() {
    lastCue = '';
    lastSrcText = '';
    ['subLineMain', 'subLinePrev', 'subLineOrig'].forEach(function (id) {
      var el = $(id);
      if (el) {
        el.textContent = '';
        el.classList.add('hidden');
      }
    });
    var box = $('subBox');
    if (box) box.classList.add('hidden');
  }

  /* ---------------- 主循环 ----------------
     识别和翻译拆成两条流水线：识别一出来就把这句话递给翻译线程，自己立刻去处理下一段，
     翻译开着的同时识别不停。原来是一段里“识别→翻译”串起来，两句就能叠出十秒延迟。 */
  var timer = null,
    asrBusy = false,
    mtBusy = false,
    queue = [],
    mtQueue = [],
    silentStreak = 0,
    emptyStreak = 0,
    lastErrStatus = 0,
    seq = 0,
    degenStreak = 0,
    lastWasDegen = false;
  var asrWatch = null,
    mtWatch = null; // 看门狗：卡住一次就永远停摆，必须有人踹一脚

  function armWatch(which) {
    clearWatch(which);
    if (which === 'asr') {
      asrWatch = setTimeout(function () {
        if (!asrBusy) return;
        asrBusy = false;
        asrWatch = null;
        emitStatus('warn', '识别超时，跳过这一段');
        pump();
      }, 25000);
    } else {
      mtWatch = setTimeout(function () {
        if (!mtBusy) return;
        mtBusy = false;
        mtWatch = null;
        pumpMt();
      }, 20000);
    }
  }
  function clearWatch(which) {
    if (which === 'asr') {
      if (asrWatch) clearTimeout(asrWatch);
      asrWatch = null;
    } else {
      if (mtWatch) clearTimeout(mtWatch);
      mtWatch = null;
    }
  }
  function tick() {
    if (!cfg.on || !A.running) return;
    var v = A.video;
    if (v && (v.paused || v.ended)) {
      emitStatus('idle', '已暂停 · 字幕待机');
      return;
    }
    var cap = (Number(cfg.chunk) || 4) * 1000;
    if (!A.flush && A.ms < cap) return; // 还没说完也没攒够，继续收
    var hadVoice = A.voiced;
    var blob = takeChunk();
    if (!blob) return;
    if (!hadVoice) return; // 整段没人声（广告静音/无音轨），省一次请求
    queue.push({
      blob: blob,
      sil: lastCutSilence || 0
    });
    lastCutSilence = 0;
    while (queue.length > 2) queue.shift();
    pump();
  }
  function pump() {
    if (asrBusy || !queue.length) return;
    if (!cfg.on || !A.running) {
      queue = [];
      return;
    }
    var item = queue.shift();
    var blob = item && item.blob ? item.blob : item;
    var endSil = (item && item.blob ? item.sil : 0) || 0;
    asrBusy = true;
    armWatch('asr');
    emitStatus('work', '识别中…');
    blobToB64(blob).then(function (b64) {
      return asr(b64);
    }).then(function (r) {
      clearWatch('asr');
      if (!r || r.ok === false) {
        lastErrStatus = r && r.status || 0;
        var e1 = new Error('HTTP ' + lastErrStatus + ' ' + String(r && r.body || '').slice(0, 120));
        e1.status = lastErrStatus;
        throw e1;
      }
      var got = parseAsr(r.body);
      var text = cleanText(got.text);
      var lang = langCode(got.lang) || (text ? guessLang(text) : '');
      if (!text) {
        emptyStreak++;
        if (lastWasDegen) degenStreak++;else degenStreak = 0;
        lastWasDegen = false;
        if (degenStreak >= 2) {
          emitStatus('warn', '这段听不清（片头音乐/歌声/人声重叠），乱码已跳过');
        } else if (emptyStreak >= 4) {
          emitStatus('warn', '连续没听到人声：该源可能压了音轨，试试切「引擎：hls.js」');
        }
        asrBusy = false;
        pump();
        return;
      }
      emptyStreak = 0;
      degenStreak = 0;
      // 不再跨段拼接：段与段之间本来就有重叠/重复识别，拼起来会滚成十几秒的长句，
      // 还会出现“下周明年”这种重复。真正该做的是让切段本身别切碎（见采集回调里的静音阈值）。
      var seg = dedupe(lastSrcText, text);
      if (!seg) {
        asrBusy = false;
        pump();
        return;
      }
      lastSrcText = text;

      // 原文先上屏（此时主行是省略号），译文到了再替换，用户能立刻看到“听到了什么”
      // 识别语言判错时也会把中文再丢给翻译模型，越翻越乱：
      // 目标就是中文、原文本身含成句汉字，直接当同语种显示原文。
      var sameLang = lang && lang === langCode(cfg.target) || langCode(cfg.target) === 'zh' && /[\u4e00-\u9fff]{2,}/.test(seg);
      var my = ++seq;
      showCue(seg, '…');
      asrBusy = false;
      pump(); // 识别线程马上处理下一段，不等翻译
      enqueueMt(my, seg, lang, sameLang);
    }).catch(function (e) {
      clearWatch('asr');
      asrBusy = false;
      var st = e && e.status || lastErrStatus || 0;
      var raw = String(e && e.message || e);
      var refused = /拒绝|refused|无法连接|未能连接|No connection|连不上|Failed to fetch|ECONN|actively refused/i.test(raw);

      // 404/400 多半是模型名对不上：读一次本机模型再重试这一段
      if ((st === 404 || st === 400) && isPrivateHost(cfg.baseUrl)) {
        emitStatus('work', '模型名对不上，正在读取本机已装模型…');
        detectModels(true).then(function (r2) {
          if (!r2.asr) {
            emitStatus('error', '本机没有可用的识别模型');
            asrBusy = false;
            pump();
            return;
          }
          queue.unshift(blob);
          emitStatus('live', '已切到 ' + r2.asr);
          asrBusy = false;
          pump();
        }).catch(function () {
          queue.unshift(blob);
          asrBusy = false;
          pump();
        });
        return;
      }

      // 本地识别服务没启动：自动拉起，等它就绪再继续（首次加载模型要几十秒）
      if (refused && isPrivateHost(cfg.baseUrl) && autoLaunchAsr()) {
        setTimeout(function () {
          if (!cfg.on) return;
          queue.unshift(blob);
          asrBusy = false;
          pump();
        }, 25000);
        return;
      }
      if (refused) emitStatus('error', '识别服务连不上 ' + (portOf(cfg.baseUrl) || '') + '（没启动）');else if (st === 402) emitStatus('error', '余额不足（402）：这个接口要充值，换免费接口或本机服务');else if (st === 401 || st === 403) emitStatus('error', 'Key 不对（' + st + '）：检查 API Key');else emitStatus('error', '识别出错：' + raw);
      setTimeout(function () {
        if (cfg.on) emitStatus('live', '重试中…');
      }, 5000);
      pump();
    });
  }

  /* 翻译流水线：只保最近两条，前面的旧句子直接丢，绝不让译文排长队 */
  function enqueueMt(my, text, lang, sameLang) {
    mtQueue.push({
      seq: my,
      text: text,
      lang: lang,
      sameLang: sameLang
    });
    while (mtQueue.length > 2) mtQueue.shift();
    pumpMt();
  }
  function pumpMt() {
    if (mtBusy || !mtQueue.length) return;
    if (!cfg.on) {
      mtQueue = [];
      return;
    }
    var job = mtQueue.shift();
    var head = 'AI 字幕 · ' + (job.lang ? langLabel(job.lang) : '自动') + ' → ' + langLabel(cfg.target);
    if (!cfg.mtModel || job.sameLang) {
      showCue(job.text, job.text);
      lastCue = job.text;
      emitStatus('live', head);
      pumpMt();
      return;
    }
    mtBusy = true;
    armWatch('mt');
    emitStatus('work', '翻译中…');
    translate(job.text).then(function (r) {
      clearWatch('mt');
      mtBusy = false;
      // 期间又识别出新句子了：落后超过一句就丢弃，落后一句仍然显示（别让画面一直停在“…”
      if (job.seq < seq - 1) {
        pumpMt();
        return;
      }
      if (!r || r.ok === false) {
        // 翻译失败也把原文显示出来，别让字幕整条消失
        showCue(job.text, job.text);
        lastCue = job.text;
        var body = String(r && r.body || '');
        var off = /拒绝|refused|无法连接|未能连接/i.test(body);
        emitStatus('live', head + (off ? '（翻译服务没启动，仅原文）' : '（翻译失败，仅原文）'));
        pumpMt();
        return;
      }
      // 译文本身是碎片（翻译模型把乱码原样复制/继续编）时，宁可退回原文，
      // 也不要让一整行“n, j, u, u, u…”盖在画面上。
      var out = cleanText(parseMt(r.body));
      if (!out) {
        if (!looksDegenerate(job.text)) out = job.text;else {
          emitStatus('live', head + '（这段听不清，已跳过）');
          pumpMt();
          return;
        }
      }
      showCue(job.text, out);
      lastCue = out;
      emitStatus('live', head);
      pumpMt();
    }).catch(function () {
      clearWatch('mt');
      mtBusy = false;
      if (job.seq >= seq) {
        showCue(job.text, job.text);
        lastCue = job.text;
      }
      emitStatus('live', head + '（翻译出错，仅原文）');
      pumpMt();
    });
  }

  /* 预热翻译模型：Ollama 首次调用要把几十 G 的模型装进显存（实测 13~20 秒），
     等第一句真字幕来了才加载，画面就会先空着十几秒。开字幕时先偷偷打一句过去。 */
  var warmed = false;
  function warmupMt() {
    if (warmed || !cfg.mtModel) return;
    warmed = true;
    translateOnce('OK').catch(function () {});
  }

  /* ---------------- 启停 ---------------- */
  var started = false;
  function start() {
    var v = $('video');
    if (!v) {
      emitStatus('error', '没找到播放器');
      return false;
    }
    if (!cfg.baseUrl) {
      emitStatus('error', '请先在设置里填识别接口地址');
      openSettings();
      return false;
    }
    if (!cfg.asrModel) {
      emitStatus('work', '还没选识别模型，正在检测…');
      detectModels(false).then(function (r) {
        if (!r.asr) {
          openSettings();
          return;
        }
        start();
      });
      return false;
    }
    var err = buildPipeline(v);
    if (err) {
      // 跨域取不到音是能力限制，不是故障：用提示而不是报错，别让用户以为播放器坏了
      if (A.lastCapErr === 'not-ready') {
        // 人先点开字幕、源还在缓冲：记成“已开启”，等起播后自动接上，不用再点一次
        emitStatus('work', err);
        cfg.on = true;
        saveCfg();
        syncButtons();
        A.running = false;
        A.retry = 1;
        setTimeout(function () {
          if (cfg.on) rebind();
        }, 2000);
        return false;
      }
      if (A.lastCapErr === 'cross-origin') {
        emitStatus('warn', err);
        if (window.TVToast) window.TVToast(err, 'err');
        syncButtons();
      } else emitStatus('error', err);
      return false;
    }
    A.lastCapErr = '';
    try {
      if (A.ctx.state === 'suspended') A.ctx.resume();
    } catch (e) {}
    A.running = true;
    cfg.on = true;
    saveCfg();
    started = true;
    if (!timer) timer = setInterval(tick, 250); // 250ms 看一眼“说完了没”，说完立刻切走
    emitStatus('live', '监听中 · 等待语音');
    syncButtons();
    setTimeout(tick, 600);
    setTimeout(warmupMt, 400);
    return true;
  }
  function stop() {
    cfg.on = false;
    saveCfg();
    A.running = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    queue = [];
    mtQueue = [];
    asrBusy = false;
    mtBusy = false;
    clearWatch('asr');
    clearWatch('mt');
    clearCue();
    // 关字幕必须把声音完整还原：停掉捕获流、断开回放、取消元素静音
    teardown();
    emitStatus('idle', '');
    syncButtons();
  }
  function toggle() {
    if (cfg.on) stop();else start();
  }

  /* 换台/换引擎后 video 元素可能被重建，需要重新挂采集（保持开启状态） */
  function rebind() {
    if (!cfg.on) {
      teardown();
      return;
    }
    teardown();
    // 换台第一件事是清屏：上一台的字幕和还没识别完的音频都不属于这一台
    clearCue();
    queue = [];
    mtQueue = [];
    lastSrcText = '';
    lastCue = '';
    emptyStreak = 0;
    degenStreak = 0;
    lastWasDegen = false;
    var v = $('video');
    if (!v) return;
    var err = buildPipeline(v);
    if (err) {
      if (A.lastCapErr === 'not-ready') {
        // 起播要几秒（尤其源站限速时），别就此放弃：隔 2 秒自己再接一次
        emitStatus('work', err);
        A.retry = (A.retry || 0) + 1;
        if (A.retry <= 6) setTimeout(function () {
          if (cfg.on) rebind();
        }, 2000);
        return;
      }
      A.retry = 0;
      if (A.lastCapErr === 'cross-origin') {
        emitStatus('warn', '本频道跨域，字幕不可用（声音正常）');
      } else emitStatus('error', err);
      return;
    }
    A.lastCapErr = '';
    A.retry = 0;
    emitStatus('live', '监听中 · 等待语音');
    resumeCtx();
    A.running = true;
  }
  function syncButtons() {
    var b = $('btnSub'),
      f = $('fsSubBtn');
    if (b) {
      b.classList.toggle('on', !!cfg.on);
      b.textContent = cfg.on ? '💬 字幕开' : '💬 AI字幕';
      b.title = cfg.on ? '点击关闭 AI 实时字幕' : '点击开启 AI 实时字幕（自动识别语种 + 翻译）';
    }
    if (f) {
      f.classList.toggle('on', !!cfg.on);
      f.textContent = cfg.on ? '💬 字幕开' : '💬 AI字幕';
    }
  }

  /* ---------------- 设置弹窗 ---------------- */

  function fillForm() {
    if ($('subPreset')) $('subPreset').value = cfg.preset || 'custom';
    if ($('subBase')) $('subBase').value = cfg.baseUrl || '';
    if ($('subMtBase')) $('subMtBase').value = cfg.mtBase || '';
    if ($('subKey')) $('subKey').value = cfg.apiKey || '';
    if ($('subAsrModel')) $('subAsrModel').value = cfg.asrModel || '';
    if ($('subMtModel')) $('subMtModel').value = cfg.mtModel || '';
    if ($('subAsrPath')) $('subAsrPath').value = cfg.asrPath || '/audio/transcriptions';
    if ($('subMtPath')) $('subMtPath').value = cfg.mtPath || '/chat/completions';
    if ($('subSrc')) $('subSrc').value = cfg.srcLang || '';
    if ($('subTarget')) $('subTarget').value = cfg.target || 'zh';
    if ($('subChunk')) $('subChunk').value = String(cfg.chunk || 4);
    if ($('subShowOrig')) $('subShowOrig').checked = !!cfg.showOriginal;
    if ($('subFont')) $('subFont').value = String(cfg.fontSize || defaultFont());
    if ($('subFontVal')) $('subFontVal').textContent = (cfg.fontSize || defaultFont()) + ' px';
  }
  function readForm() {
    // 弹窗没打开时表单是空的，读它只会把配置抹掉（曾经因此把识别地址清成空）
    var modal = $('subModal');
    if (modal && modal.classList.contains('hidden')) return;
    if ($('subBase')) cfg.baseUrl = $('subBase').value.trim();
    if ($('subMtBase')) cfg.mtBase = $('subMtBase').value.trim();
    if ($('subKey')) cfg.apiKey = $('subKey').value.trim();
    if ($('subAsrModel')) cfg.asrModel = $('subAsrModel').value.trim();
    if ($('subMtModel')) cfg.mtModel = $('subMtModel').value.trim();
    if ($('subAsrPath')) cfg.asrPath = $('subAsrPath').value.trim() || '/audio/transcriptions';
    if ($('subMtPath')) cfg.mtPath = $('subMtPath').value.trim() || '/chat/completions';
    if ($('subSrc')) cfg.srcLang = $('subSrc').value || '';
    if ($('subTarget')) cfg.target = $('subTarget').value || 'zh';
    if ($('subChunk')) cfg.chunk = Math.max(1, Math.min(10, Number($('subChunk').value) || 2));
    if ($('subShowOrig')) cfg.showOriginal = !!$('subShowOrig').checked;
    if ($('subFont')) cfg.fontSize = Math.max(28, Math.min(110, Number($('subFont').value) || defaultFont()));
  }
  function applyPreset(name) {
    var p = PRESETS[name];
    if (!p || name === 'custom') {
      cfg.preset = name || 'custom';
      return;
    }
    cfg.preset = name;
    cfg.baseUrl = p.baseUrl;
    cfg.mtBase = p.mtBase || '';
    cfg.asrModel = p.asrModel || cfg.asrModel;
    cfg.mtModel = p.mtModel || cfg.mtModel;
    cfg.asrPath = p.asrPath;
    cfg.mtPath = p.mtPath;
    fillForm();
    var warn = $('subWarn');
    if (warn) {
      var tip = '';
      if (name === 'local') tip = '本机模式：识别要另开 faster-whisper 服务（:8000），翻译用 Ollama（:11434）。点「检测可用模型」会自动填模型名。';
      if (name === 'lan') tip = '电视/平板自己没有模型时用这个：把地址里的 IP 换成开着本程序那台电脑的局域网 IP（程序会自动填好，电视和电脑要在同一个 WiFi 下）。';
      if (name === 'siliconflow') tip = '硅基流动需要账户有余额，欠费会返回 402 并且免费模型也无法调用。';
      warn.textContent = tip;
      warn.classList.toggle('hidden', !tip);
    }
    // 局域网模式：自动取本机 IPv4 填进去，省得用户自己敲 ipconfig
    if (name === 'lan') {
      hostCall('subtitleLanIp', {}, 6000).then(function (r) {
        var ip = r && r.ips && r.ips[0];
        if (!ip) {
          try {
            var d = JSON.parse(String(r && r.body || ''));
            ip = d && d.ips && d.ips[0];
          } catch (e) {}
        }
        if (!ip) return;
        cfg.baseUrl = 'http://' + ip + ':8000/v1';
        cfg.mtBase = 'http://' + ip + ':11434/v1';
        if ($('subBase')) $('subBase').value = cfg.baseUrl;
        if ($('subMtBase')) $('subMtBase').value = cfg.mtBase;
        if (warn) warn.textContent = '已填入本机局域网地址 ' + ip + '：在电视/平板上把这个地址照抄过去即可（两端同一个 WiFi）。';
      }).catch(function () {});
    }
  }
  function openSettings() {
    fillForm();
    var m = $('subModal');
    if (m) m.classList.remove('hidden');
    // 焦点搬进弹窗，否则遥控器方向键还在背后的列表里跳（与导入弹窗同一个坑）
    if (window.TVUiFocus) window.TVUiFocus.enter(m);
  }
  function closeSettings() {
    var m = $('subModal');
    if (m) m.classList.add('hidden');
  }
  function runDetect() {
    readForm();
    saveCfg();
    var out = $('subDetectOut');
    if (out) {
      out.textContent = '检测中…';
      out.classList.remove('hidden');
    }
    detectModels(false).then(function (r) {
      if (cfg.on) rebind();
      if (r.asr && r.mt) emitStatus('live', '模型已就绪');
    });
  }
  function runTest() {
    readForm();
    saveCfg();
    var out = $('subTestOut');
    var t0 = Date.now();
    if (out) {
      out.textContent = '测试中…';
      out.classList.remove('hidden');
    }
    var lines = [];
    function done() {
      if (out) out.textContent = lines.join('\n');
    }

    // 用 0.4 秒静音 WAV 探识别接口是否可用（能返回 200 就说明服务通了）
    var silence = function () {
      var n = 6400,
        buf = new ArrayBuffer(44 + n * 2),
        dv = new DataView(buf);
      function s(off, str) {
        for (var i = 0; i < str.length; i++) dv.setUint8(off + i, str.charCodeAt(i));
      }
      s(0, 'RIFF');
      dv.setUint32(4, 36 + n * 2, true);
      s(8, 'WAVE');
      s(12, 'fmt ');
      dv.setUint32(16, 16, true);
      dv.setUint16(20, 1, true);
      dv.setUint16(22, 1, true);
      dv.setUint32(24, 16000, true);
      dv.setUint32(28, 32000, true);
      dv.setUint16(32, 2, true);
      dv.setUint16(34, 16, true);
      s(36, 'data');
      dv.setUint32(40, n * 2, true);
      var bytes = new Uint8Array(buf),
        bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    }();
    asr(silence).then(function (r) {
      if (r && r.ok !== false) lines.push('✓ 识别接口 OK（' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒）');else lines.push('✗ 识别接口 ' + shortErr(r && r.status, r && r.body));
      done();
      var tm = Date.now();
      return translate('Breaking news. The budget will be approved next week.').then(function (rr) {
        return {
          r: rr,
          sec: (Date.now() - tm) / 1000
        };
      });
    }).then(function (wrap) {
      var r2 = wrap && wrap.r;
      if (!r2) return;
      if (r2 && r2.ok !== false) {
        var txt = cleanText(parseMt(r2.body));
        lines.push(txt ? '✓ 翻译接口 OK（' + wrap.sec.toFixed(1) + ' 秒）' + (wrap.sec > 1.5 ? ' ← 偏慢，字幕会拖后腿，换个更小的对话模型' : '') : '✗ 翻译接口有返回但取不到译文（可能是思考型模型，检查是否走了原生接口）');
      } else lines.push('✗ 翻译接口 ' + shortErr(r2.status, r2.body));
      done();
    }).catch(function (e) {
      lines.push('✗ ' + (e && e.message || e));
      done();
    });
  }

  /* 挑最快翻译模型：逐个用同一句话试翻两次（第二次是热态，能看出真实字幕延迟），
     选最快的那个写回设置。首次要把模型加载进显存，所以整轮可能要几分钟。 */
  function pickFastestMt() {
    readForm();
    saveCfg();
    var out = $('subTestOut');
    if (out) {
      out.textContent = '正在比较各模型的翻译速度，首次加载模型较慢，请等 1~3 分钟…';
      out.classList.remove('hidden');
    }
    var SENT = 'Breaking news. The budget will be approved next week.';
    var lines = [],
      best = null,
      i = 0,
      ids = [];
    function timeOne(id) {
      var keep = cfg.mtModel;
      cfg.mtModel = id;
      var t0 = Date.now();
      return translate(SENT).then(function (r) {
        var ms = Date.now() - t0;
        cfg.mtModel = keep;
        return {
          id: id,
          ms: ms,
          ok: r && r.ok !== false
        };
      }).catch(function () {
        cfg.mtModel = keep;
        return {
          id: id,
          ms: -1,
          ok: false
        };
      });
    }
    function next() {
      if (i >= ids.length) {
        if (best) {
          cfg.mtModel = best.id;
          if ($('subMtModel')) $('subMtModel').value = best.id;
          saveCfg();
          lines.push('✔ 已选最快的 ' + best.id + '（热态 ' + best.ms + ' ms）');
          emitStatus('live', '翻译模型已切到 ' + best.id);
        } else lines.push('没有测出可用模型，保持原设置');
        if (out) out.textContent = lines.join('\n');
        return;
      }
      var id = ids[i++];
      if (out) out.textContent = lines.join('\n') + '\n正在测 ' + id + ' …';
      timeOne(id).then(function (a) {
        if (!a.ok) {
          lines.push('✗ ' + id + '：调用失败');
          next();
          return;
        }
        // 第二次（热态）才代表真实字幕延迟
        timeOne(id).then(function (b) {
          var use = b.ok && b.ms > 0 ? b : a;
          lines.push('· ' + id + '：热态 ' + use.ms + ' ms');
          if (!best || use.ms < best.ms) best = use;
          next();
        });
      });
    }
    listModels(mtBaseUrl(), cfg.apiKey).then(function (r) {
      if (!r.ok) {
        if (out) out.textContent = '连不上翻译服务：' + r.err;
        return;
      }
      ids = r.ids.filter(function (id) {
        return !ASR_RE.test(id);
      }).slice(0, 6);
      if (!ids.length) ids = r.ids.slice(0, 6);
      next();
    });
  }

  /* ---------------- 初始化 ---------------- */
  function buildSelects() {
    if ($('subPreset')) {
      $('subPreset').innerHTML = Object.keys(PRESETS).map(function (k) {
        return '<option value="' + k + '">' + PRESETS[k].label + '</option>';
      }).join('');
    }
    function opts(list) {
      return list.map(function (o) {
        return '<option value="' + o.v + '">' + o.n + '</option>';
      }).join('');
    }
    if ($('subSrc')) $('subSrc').innerHTML = opts(SRC_LANGS);
    if ($('subTarget')) $('subTarget').innerHTML = opts(LANGS);
  }
  function bind() {
    buildSelects();
    loadCfg();
    syncButtons();
    applyFont();
    var b = $('btnSub'),
      fc = $('btnSubCfg'),
      fs = $('fsSubBtn');
    if (b) b.addEventListener('click', function (e) {
      e.stopPropagation();
      toggle();
    });
    if (fc) fc.addEventListener('click', function (e) {
      e.stopPropagation();
      openSettings();
    });
    if (fs) fs.addEventListener('click', function (e) {
      e.stopPropagation();
      toggle();
    });
    if ($('btnSubClose')) $('btnSubClose').addEventListener('click', closeSettings);
    if ($('btnSubDetect')) $('btnSubDetect').addEventListener('click', runDetect);
    if ($('btnSubTest')) $('btnSubTest').addEventListener('click', runTest);
    if ($('btnSubFast')) $('btnSubFast').addEventListener('click', pickFastestMt);
    if ($('btnSubSave')) $('btnSubSave').addEventListener('click', function () {
      var wasOn = cfg.on;
      readForm();
      saveCfg();
      closeSettings();
      if (wasOn) rebind();
      emitStatus('live', '设置已保存');
    });
    if ($('subPreset')) $('subPreset').addEventListener('change', function () {
      applyPreset(this.value);
    });
    if ($('subFont')) $('subFont').addEventListener('input', function () {
      cfg.fontSize = Math.max(28, Math.min(110, Number(this.value) || defaultFont()));
      if ($('subFontVal')) $('subFontVal').textContent = cfg.fontSize + ' px';
      applyFont();
      saveCfg();
    });
    if ($('subChunk')) $('subChunk').addEventListener('change', function () {
      // 原来这里只重启采集，没把选中的值写回 cfg，改“每段时长”等于没改
      cfg.chunk = Math.max(2, Math.min(6, Number(this.value) || 4));
      saveCfg();
      if (cfg.on) {
        stop();
        start();
      }
    });
    // 改语言要立刻生效：原来只有点「保存并应用」才读表单，用户换了目标语言却还是中文。
    // 注意只改对应的那一个字段——整表 readForm 会读空输入框，把地址和模型名一起清掉。
    if ($('subTarget')) $('subTarget').addEventListener('change', function () {
      cfg.target = this.value || 'zh';
      saveCfg();
    });
    if ($('subSrc')) $('subSrc').addEventListener('change', function () {
      cfg.srcLang = this.value || '';
      saveCfg();
    });
    if ($('subShowOrig')) $('subShowOrig').addEventListener('change', function () {
      cfg.showOriginal = !!this.checked;
      saveCfg();
    });
    window.addEventListener('resize', applyFont);
    document.addEventListener('fullscreenchange', function () {
      setTimeout(applyFont, 120);
    });
    document.addEventListener('webkitfullscreenchange', function () {
      setTimeout(applyFont, 120);
    });

    // 切台会重建 video 元素，这里跟一下
    var lastVideo = null;
    setInterval(function () {
      var v = $('video');
      if (v !== lastVideo) {
        lastVideo = v;
        if (cfg.on) rebind();
      }
    }, 2000);
    emitStatus('idle', '');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);else bind();
  return {
    config: function config() {
      return cfg;
    },
    isOn: function isOn() {
      return !!cfg.on;
    },
    start: start,
    stop: stop,
    toggle: toggle,
    rebind: rebind,
    resumeAudio: resumeCtx,
    _audioState: function _audioState() {
      return {
        state: A.ctx ? A.ctx.state : '',
        keepAlive: A.keepAlive,
        hasSrc: !!A.srcNode,
        out: !!A.outGain,
        mutedByUs: !!A.wasMuted,
        running: A.running,
        rms: Math.round((A.lastRms || 0) * 10000) / 10000,
        peak: Math.round((A.lastPeak || 0) * 10000) / 10000,
        ms: Math.round(A.ms || 0)
      };
    },
    openSettings: openSettings,
    closeSettings: closeSettings,
    onStatus: onStatus,
    guessLang: guessLang,
    _applyFont: applyFont,
    PRESETS: PRESETS,
    LANGS: LANGS,
    SRC_LANGS: SRC_LANGS
  };
}();