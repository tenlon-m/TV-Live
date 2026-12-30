function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
/* SECTION: online-sources
 * 在线直播源登记表：为「一键拉取」提供候选地址、说明文案与用户自定义源。
 *
 * 设计要点
 *  1. 每个登记项可配多个候选地址（urls），拉取时按顺序尝试，第一个成功即用。
 *     公开源常有域名失效 / 运营商污染 / 需要镜像，靠候选回退而不是硬写一个地址。
 *  2. 候选地址已逐一实测可达性（2026-10-29）：公网直连域名
 *     （github.io / raw.githubusercontent.com）在国内被墙/超时，已全部改用
 *     gh-proxy.com 与 jsDelivr(gcore/fastly) 镜像作为首选，原始域名仅作最后兜底。
 *     若某镜像在你网络下也失效，可用「修改地址」换成你自建的镜像或 iptv-api 接口。
 *  3. 用户改过的地址（override）与自建源（custom）单独存 localStorage，
 *     不与登记表混写，方便随时恢复官方候选。
 */
(function () {
  'use strict';

  var OVERRIDE_KEY = 'tv-online-override-v1';
  var CUSTOM_KEY = 'tv-online-custom-v1';
  // 曾经有一版把键名写成了带省略号的残串（'tv-onlin…e-v1'），老用户的覆盖和自建源存在那里，
  // 换回正常键名时要搬一次，否则会以为源丢了。
  var LEGACY_KEYS = {
    'tv-online-override-v1': "tv-onlin\u2026e-v1",
    'tv-online-custom-v1': "tv-onlin\u2026m-v1"
  };
  function migrateLegacy() {
    try {
      Object.keys(LEGACY_KEYS).forEach(function (now) {
        var old = LEGACY_KEYS[now];
        if (!localStorage.getItem(now) && localStorage.getItem(old)) {
          localStorage.setItem(now, localStorage.getItem(old));
        }
      });
    } catch (e) {}
  }
  migrateLegacy();

  /* 登记项说明：
   *  kind: 'playlist' 可直接拉取的清单 | 'selfhost' 需自行部署后填地址
   *  flag: 'verified' 文档明确给出的主地址 | 'mirror' 镜像/候选写法 | 'guess' 路径推测，未验证
   *  fmt:  清单格式提示（parser 会自动识别，这里只用于文案）
   */
  var REGISTRY = [{
    key: 'iptv-org-cn',
    name: 'iptv-org · 中国频道',
    repo: 'https://github.com/iptv-org/iptv',
    kind: 'playlist',
    fmt: 'M3U',
    desc: '全球最大公开 IPTV 清单项目，按国家出列表；含央视、卫视与地方台。Unlicense 授权，社区每日校验失效链接。',
    region: '国内台为主',
    urls: [{
      u: 'https://gh-proxy.com/raw.githubusercontent.com/iptv-org/iptv/master/streams/cn.m3u',
      tag: 'mirror'
    }, {
      u: 'https://gcore.jsdelivr.net/gh/iptv-org/iptv@master/streams/cn.m3u',
      tag: 'mirror'
    }, {
      u: 'https://cdn.jsdelivr.net/gh/iptv-org/iptv@master/streams/cn.m3u',
      tag: 'mirror'
    }, {
      u: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/cn.m3u',
      tag: 'guess'
    }]
  }, {
    key: 'vbskycn-iptv4',
    name: 'vbskycn/iptv · IPv4 双栈源',
    repo: 'https://github.com/vbskycn/iptv',
    kind: 'playlist',
    fmt: 'M3U / TXT',
    desc: '国内可直连，每 6 小时自动更新，带台标与 EPG，含央视、卫视、港澳台与海外频道。',
    region: '国内可直连',
    urls: [{
      u: 'https://live.zbds.top/tv/iptv4.m3u',
      tag: 'verified'
    }, {
      u: 'https://gh-proxy.com/raw.githubusercontent.com/vbskycn/iptv/refs/heads/master/tv/iptv4.m3u',
      tag: 'mirror'
    }, {
      u: 'https://live.zbds.top/tv/iptv4.txt',
      tag: 'verified'
    }, {
      u: 'https://raw.githubusercontent.com/vbskycn/iptv/master/tv/iptv4.m3u',
      tag: 'guess'
    }]
  }, {
    key: 'vbskycn-iptv6',
    name: 'vbskycn/iptv · IPv6 源',
    repo: 'https://github.com/vbskycn/iptv',
    kind: 'playlist',
    fmt: 'M3U / TXT',
    desc: '同一项目的 IPv6 版本，画质普遍更高，但要求本机网络具备 IPv6 出口，否则大面积连不通。',
    region: '需 IPv6',
    urls: [{
      u: 'https://live.zbds.top/tv/iptv6.m3u',
      tag: 'verified'
    }, {
      u: 'https://gh-proxy.com/raw.githubusercontent.com/vbskycn/iptv/refs/heads/master/tv/iptv6.m3u',
      tag: 'mirror'
    }, {
      u: 'https://raw.githubusercontent.com/vbskycn/iptv/master/tv/iptv6.m3u',
      tag: 'guess'
    }]
  }, {
    key: 'free-tv-iptv',
    name: 'Free-TV/IPTV · 全球免费台',
    repo: 'https://github.com/Free-TV/IPTV',
    kind: 'playlist',
    fmt: 'M3U8',
    desc: '只收合法免费频道（地面波、Pluto/Plex/Roku/Samsung TV Plus 等广告免费台），走量最少但合规性最干净；大陆频道很少。',
    region: '海外为主',
    urls: [{
      u: 'https://gcore.jsdelivr.net/gh/Free-TV/IPTV@master/playlist.m3u8',
      tag: 'mirror'
    }, {
      u: 'https://gh-proxy.com/raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8',
      tag: 'mirror'
    }, {
      u: 'https://fastly.jsdelivr.net/gh/Free-TV/IPTV@master/playlist.m3u8',
      tag: 'mirror'
    }, {
      u: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8',
      tag: 'guess'
    }]
  }, {
    key: 'guovin-iptv-api',
    name: 'Guovin/iptv-api · 自建聚合接口',
    repo: 'https://github.com/Guovin/iptv-api',
    kind: 'selfhost',
    fmt: 'M3U / TXT',
    desc: '不是现成清单，而是自托管的「采集→测速→生成」平台。需你自己跑起来（默认填的是 127.0.0.1:4022 占位），未填写自己的地址时，一键拉取会自动跳过本项并提示你去「修改地址」填入接口。',
    region: '自建服务',
    urls: [{
      u: 'http://127.0.0.1:4022/m3u',
      tag: 'guess'
    }]
  }, {
    key: 'best-fan-iptv-sources',
    name: 'best-fan/iptv-sources · 每日检测汇总',
    repo: 'https://github.com/best-fan/iptv-sources',
    kind: 'playlist',
    fmt: 'M3U / TXT',
    desc: '从多个来源采集并做有效性校验后生成标准列表，同时提供站点索引页（iptv.b2og.com）逐条挑选。索引页上的文件名可能调整，失败请到项目页取最新地址。',
    region: '国内台',
    urls: [{
      u: 'https://gh-proxy.com/raw.githubusercontent.com/best-fan/iptv-sources/master/cn_all.m3u8',
      tag: 'mirror'
    }, {
      u: 'https://gcore.jsdelivr.net/gh/best-fan/iptv-sources@master/cn_all.m3u8',
      tag: 'mirror'
    }, {
      u: 'https://gh.bravetimes.cn/https://raw.githubusercontent.com/best-fan/iptv-sources/master/cn_all.m3u8',
      tag: 'mirror'
    }, {
      u: 'https://raw.githubusercontent.com/best-fan/iptv-sources/master/cn_all.m3u8',
      tag: 'guess'
    }]
  }, {
    key: 'cs3306-iptv-sources',
    name: 'cs3306/IPTV-Sources · 40+ 源整合',
    repo: 'https://github.com/cs3306/IPTV-Sources',
    kind: 'playlist',
    fmt: 'M3U',
    desc: '自动从 40 多个公开源收集，用 ffprobe 剔除无效、freezedetect 过滤静止画面，标准 M3U，兼容各类播放器。输出文件名随版本变动，失败请回项目页确认。',
    region: '国内台',
    urls: [{
      u: 'https://gh-proxy.com/raw.githubusercontent.com/cs3306/IPTV-Sources/main/data/output/iptv_collection.m3u',
      tag: 'mirror'
    }, {
      u: 'https://gcore.jsdelivr.net/gh/cs3306/IPTV-Sources@main/data/output/iptv_collection.m3u',
      tag: 'mirror'
    }, {
      u: 'https://raw.githubusercontent.com/cs3306/IPTV-Sources/main/data/output/iptv_collection.m3u',
      tag: 'guess'
    }]
  }, {
    key: 'kimentanm-aptv',
    name: 'Kimentanm/aptv · 稳定小组件源',
    repo: 'https://github.com/Kimentanm/aptv',
    kind: 'playlist',
    fmt: 'M3U',
    desc: '长期维护的国内台精简清单，条目不多但失效比例低，适合给长辈当默认源。',
    region: '国内台',
    urls: [{
      u: 'https://gh-proxy.com/raw.githubusercontent.com/Kimentanm/aptv/master/m3u/iptv.m3u',
      tag: 'mirror'
    }, {
      u: 'https://gcore.jsdelivr.net/gh/Kimentanm/aptv@master/m3u/iptv.m3u',
      tag: 'mirror'
    }]
  }, {
    key: 'hujingguang-chinaiptv',
    name: 'hujingguang/ChinaIPTV · 自动更新',
    repo: 'https://github.com/hujingguang/ChinaIPTV',
    kind: 'playlist',
    fmt: 'M3U8',
    desc: '以央视为核心的自动更新清单，文件小、加载快，适合电视盒子低内存环境。',
    region: '国内台',
    urls: [{
      u: 'https://gh-proxy.com/raw.githubusercontent.com/hujingguang/ChinaIPTV/main/cnTV_AutoUpdate.m3u8',
      tag: 'mirror'
    }, {
      u: 'https://gcore.jsdelivr.net/gh/hujingguang/ChinaIPTV@main/cnTV_AutoUpdate.m3u8',
      tag: 'mirror'
    }]
  }, {
    key: 'yuechan-live',
    name: 'YueChan/Live · 4K 高码率台',
    repo: 'https://github.com/YueChan/Live',
    kind: 'playlist',
    fmt: 'M3U',
    desc: '以高清/4K 频道为主，画质好但对带宽敏感；宽带不稳时优先用前面的低码率源。',
    region: '国内台（高码率）',
    urls: [{
      u: 'https://gh-proxy.com/raw.githubusercontent.com/YueChan/Live/main/IPTV.m3u',
      tag: 'mirror'
    }, {
      u: 'https://gcore.jsdelivr.net/gh/YueChan/Live@main/IPTV.m3u',
      tag: 'mirror'
    }]
  }];

  /* ---------- 用户覆盖与自建 ---------- */
  function readMap(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return {};
      var d = JSON.parse(raw);
      return d && _typeof(d) === 'object' ? d : {};
    } catch (e) {
      return {};
    }
  }
  function writeMap(key, obj) {
    try {
      localStorage.setItem(key, JSON.stringify(obj));
      return true;
    } catch (e) {
      return false;
    }
  }
  function overrides() {
    return readMap(OVERRIDE_KEY);
  }

  // 用户改过的地址优先，其余官方候选顺序跟在后面兜底
  function urlsFor(entry) {
    var ov = overrides()[entry.key];
    var list = [];
    if (ov && typeof ov.url === 'string' && ov.url.trim()) {
      list.push({
        u: ov.url.trim(),
        tag: 'custom',
        note: ov.note || '你自行指定的地址'
      });
    }
    (entry.urls || []).forEach(function (x) {
      return list.push(x);
    });
    return list;
  }
  function setOverride(key, url, note) {
    var m = overrides();
    var u = String(url || '').trim();
    if (!u) delete m[key];else m[key] = {
      url: u,
      note: note || '你自行指定的地址'
    };
    writeMap(OVERRIDE_KEY, m);
    return m;
  }
  function clearOverride(key) {
    var m = overrides();
    delete m[key];
    writeMap(OVERRIDE_KEY, m);
  }

  /* 自建源：[{id,name,urls:[{u,tag}],addedAt}] */
  function customList() {
    var d = readMap(CUSTOM_KEY);
    return Array.isArray(d.list) ? d.list : [];
  }
  function saveCustomList(list) {
    return writeMap(CUSTOM_KEY, {
      list: list
    });
  }
  function addCustom(name, url, desc) {
    var list = customList();
    var item = {
      id: 'cus-' + Date.now(),
      key: 'cus-' + Date.now(),
      name: name,
      repo: '',
      kind: 'playlist',
      fmt: '自动识别',
      desc: desc || '你手动添加的在线源',
      region: '自建/其它',
      addedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      urls: [{
        u: url,
        tag: 'custom'
      }]
    };
    list.push(item);
    saveCustomList(list);
    return item;
  }
  function removeCustom(id) {
    var list = customList().filter(function (x) {
      return x.id !== id;
    });
    saveCustomList(list);
    return list;
  }
  function updateCustomUrl(id, url) {
    var list = customList();
    var it = list.find(function (x) {
      return x.id === id;
    });
    if (!it) return false;
    it.urls = [{
      u: url,
      tag: 'custom'
    }].concat(it.urls.filter(function (x) {
      return x.tag !== 'custom';
    }));
    saveCustomList(list);
    return true;
  }

  /* 全部可拉取项（登记项 + 自建项） */
  function all() {
    return REGISTRY.concat(customList());
  }
  function find(key) {
    return all().find(function (e) {
      return e.key === key || e.id === key;
    }) || null;
  }

  // 供 UI 判断该条目是否已被用户改过地址
  function isOverridden(key) {
    return !!overrides()[key];
  }
  var TAG_TEXT = {
    verified: '项目官方主地址（国内直连）',
    mirror: '已实测可用的镜像（国内可访）',
    custom: '你自行指定',
    guess: '原始 GitHub 直连（国内常被墙，仅兜底）'
  };
  window.TVOnline = {
    registry: REGISTRY,
    all: all,
    find: find,
    urlsFor: urlsFor,
    setOverride: setOverride,
    clearOverride: clearOverride,
    isOverridden: isOverridden,
    customList: customList,
    addCustom: addCustom,
    removeCustom: removeCustom,
    updateCustomUrl: updateCustomUrl,
    tagText: function tagText(t) {
      return TAG_TEXT[t] || '候选地址';
    },
    OVERRIDE_KEY: OVERRIDE_KEY,
    CUSTOM_KEY: CUSTOM_KEY
  };
})();