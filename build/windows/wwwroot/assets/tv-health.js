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
window.TVHealth = (function () {
  'use strict';

  const STATUS = { UNKNOWN: 'unknown', OK: 'ok', FAIL: 'fail', DEAD: 'dead' };

  const CORS_RE = /Failed to fetch|NetworkError|CORS|同源|origin|Access-Control/i;
  const TIMEOUT_RE = /超时|timeout|abort/i;
  /* 安卓(Java)、Windows(.NET)、浏览器三种栈的文案都要覆盖，否则同一类错误在其中一端
     会被当成“源异常”，用户看到一片红。Java 侧是 CertPathValidator/Trust anchor 这种写法。 */
  const DNS_RE = /域名|getaddrinfo|ENOTFOUND|名称解析|no such host|unable to resolve|resolve host|unknownhost|no address associated|nodename nor servname|name or service not known|不知道这样的主机|未知的主机|host not found|名称或服务未知/i;
  const CERT_RE = /证书|certificate|certpath|certpathvalidator|trust anchor|SSL|TLS|leaf signature|self.signed|selfsigned|hostname.*not match|peer not authenticated/i;

  /* 判定清单/正文是否像有效播放列表 */
  function looksLikePlaylist(text) {
    const t = String(text || '').trim();
    if (!t) return false;
    if (/^#EXTM3U/i.test(t)) return true;
    if (/^\s*(<\?xml|<(html|!doctype))/i.test(t)) return false;   // 错误页 / 目录页
    if (/#EXT(X-STREAM-INF|-INF)/i.test(t)) return true;
    const first = t.split(/\r?\n/).find(l => l.trim() && l.trim()[0] !== '#');
    return /\.(m3u8|ts|mp4|flv|mkv|mpd|mpegts)(\?|#|$)/i.test(first || '');
  }

  /* 把各种错误归一化成状态与原因。
   * 入参可能是 Error、也可能是一段 {ok,status,note} 结果对象：
   * 早期只读 .message，导致 {note:'…'} 落到 String(obj) 变成 "[object Object]"，
   * 用户看到的异常原因全是一句话看不懂的占位符，这里一并兼容 note。 */
  function classify(errLike) {
    const carrier = errLike && (errLike.message || errLike.note);
    const raw = carrier ? carrier : errLike;
    const m = String(raw || '').toLowerCase();
    if (errLike && typeof errLike.status === 'number' && errLike.status) {
      const s = errLike.status;
      if (s >= 200 && s < 300) return { status: STATUS.OK, why: '' };
      if (s === 404 || s === 410) return { status: STATUS.DEAD, why: 'HTTP ' + s + ' 地址已失效' };
      if (s === 403) return { status: STATUS.FAIL, why: 'HTTP 403 拒绝访问（多为地区限制或需 Referer）' };
      if (s === 401) return { status: STATUS.FAIL, why: 'HTTP 401 需要登录/令牌' };
      if (s >= 500) return { status: STATUS.FAIL, why: 'HTTP ' + s + ' 服务端故障（可能临时）' };
      return { status: STATUS.FAIL, why: 'HTTP ' + s };
    }
    if (CORS_RE.test(m)) return { status: STATUS.UNKNOWN, why: '跨域受限无法判定，建议在 exe 内检测' };
    /* 宿主没实现探测通道（例如某端漏了 probePlaylist 分支）：这是软件问题，不是源失效，
       一律记 unknown，既不显示为异常，也绝不被「清理失效」删掉。 */
    if (/未知宿主调用|未实现|not implemented|unknown host call/i.test(String(raw || ''))) {
      return { status: STATUS.UNKNOWN, why: '本平台未接通探测通道，已跳过（不参与清理）' };
    }
    if (/不是有效播放列表|非播放列表/.test(String(raw || ''))) return { status: STATUS.DEAD, why: '返回内容不是播放列表' };
    if (DNS_RE.test(m)) return { status: STATUS.DEAD, why: '域名解析失败，源已下线' };
    if (CERT_RE.test(m)) return { status: STATUS.UNKNOWN, why: 'HTTPS 证书握手失败（本机网络策略，未必是源失效）' };
    if (TIMEOUT_RE.test(m)) return { status: STATUS.FAIL, why: '请求超时（网络或源响应慢）' };
    if (!m) return { status: STATUS.UNKNOWN, why: '无结果' };
    return { status: STATUS.FAIL, why: String(raw || '未知错误').slice(0, 60) };
  }

  /* L1：单条频道可达性探测（不取正文） */
  async function probeChannel(ch, timeoutSec) {
    const url = ch && ch.url;
    if (!url) return { status: STATUS.UNKNOWN, why: '地址为空' };
    const scheme = TVParser.schemeOf(url);
    if (['dvb', 'iptv', 'rtp', 'rtsp', 'rtmp', 'rtmps'].includes(scheme)) {
      return { status: STATUS.UNKNOWN, why: scheme.toUpperCase() + ' 需原生通道，无法在此检测' };
    }
    if (!/^https?:\/\//i.test(url)) {
      return { status: STATUS.UNKNOWN, why: '非 http(s) 地址，跳过' };
    }
    try {
      const r = await TVBridge.probeUrl(url, timeoutSec || 8);
      if (r && r.ok) return { status: STATUS.OK, why: '', httpStatus: r.status };
      return classify(r || {});
    } catch (e) {
      return classify(e);
    }
  }

  /* L2：清单级检测——真的拉一次，验证是有效播放列表并统计条数 */
  async function checkPlaylistUrl(url, timeoutMs) {
    try {
      const text = await TVBridge.fetchPlaylist(url, { timeoutMs: timeoutMs || 15000 });
      if (!looksLikePlaylist(text)) {
        return { status: STATUS.DEAD, why: '内容不是有效播放列表', count: 0 };
      }
      const r = TVParser.parse(text);
      if (!r.ok) return { status: STATUS.DEAD, why: r.error || '解析失败', count: 0 };
      return { status: STATUS.OK, why: '', count: r.channels.length, groups: Object.keys(r.stats.groups).length };
    } catch (e) {
      const c = classify(e);
      c.count = 0;
      return c;
    }
  }

  /* 受控并发池：limit 路 worker 共享队列 */
  async function run(items, worker, limit, onEach) {
    const pool = Math.max(1, Math.min(limit || 4, 8));
    let cursor = 0;
    const results = new Array(items.length);
    async function lane() {
      while (cursor < items.length) {
        const idx = cursor++;
        let res;
        try { res = await worker(items[idx], idx); }
        catch (e) { res = { status: STATUS.UNKNOWN, why: String(e && e.message || e).slice(0, 50) }; }
        results[idx] = res;
        if (onEach) { try { onEach(idx, res, cursor, items.length); } catch (e) { } }
      }
    }
    const lanes = [];
    for (let k = 0; k < pool; k++) lanes.push(lane());
    await Promise.all(lanes);
    return results;
  }

  function summarize(results) {
    const s = { total: results.length, ok: 0, fail: 0, dead: 0, unknown: 0 };
    (results || []).forEach(r => {
      if (!r) { s.unknown++; return; }
      if (r.status === STATUS.OK) s.ok++;
      else if (r.status === STATUS.DEAD) { s.dead++; }
      else if (r.status === STATUS.FAIL) s.fail++;
      else s.unknown++;
    });
    // 明确失效与疑似失效分开，清理只用 dead
    s.unreachable = s.dead;
    return s;
  }

  /* 播放器状态 → 失效证据映射（播放失败不必然等于源失效，故只标 fail 不标 dead） */
  function fromPlayError(errMsg) {
    const c = classify({ message: errMsg });
    if (c.status === STATUS.UNKNOWN) return c;
    return { status: STATUS.FAIL, why: '播放失败：' + (c.why || String(errMsg || '').slice(0, 40)) };
  }

  return {
    STATUS, looksLikePlaylist, classify,
    probeChannel, checkPlaylistUrl, run, summarize, fromPlayError
  };
})();
