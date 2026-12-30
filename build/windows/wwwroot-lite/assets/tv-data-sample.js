/* SECTION: sample-data
 * 链路自检流 —— 全部是厂商公开提供的 HLS 测试流，用于验证解码、自适应码率与错误提示是否跑通。
 *
 * 修订说明（2026-10-28）：
 *   旧版把这些测试流挂名为「CCTV-1 综合」「湖南卫视」等真实电视台名，
 *   容易让人误以为收到了真的央视/卫视信号，实际播的是 Big Buck Bunny / Sintel 之类演示片。
 *   现在一律改用与内容相符的诚实命名，并归入「自检测试流」分组，不再伪装成电视台。
 *   真实频道请通过「导入频道源 → 在线源」一键拉取，或导入你自己有授权的清单。
 */
window.TV_SAMPLE_SOURCE = {
  id: 'sample-demo',
  name: '自检测试流（内置·非电视台）',
  addedAt: '2026-10-28',
  channels: [/* 自适应码率类：验证 hls.js 多档码率切换 */
  {
    num: 901,
    name: '自检·Apple BipBop 多码率',
    group: '自检测试流',
    logo: '',
    url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_4x3/bipbop_4x3_variant.m3u8',
    note: 'Apple 官方 HLS 示例流（演示片，非电视台）'
  }, {
    num: 902,
    name: '自检·Apple BipBop 16x9',
    group: '自检测试流',
    logo: '',
    url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_16x9/bipbop_16x9_variant.m3u8',
    note: 'Apple 16x9 示例流'
  }, {
    num: 903,
    name: '自检·Apple 旧域名主清单',
    group: '自检测试流',
    logo: '',
    url: 'http://devimages.apple.com.edgekey.net/streaming/examples/bipbop_4x3/bipbop_4x3_master.m3u8',
    note: 'http 地址，用于验证混合内容提示'
  }, /* 多音轨/长分片类：验证封装与缓冲参数 */
  {
    num: 904,
    name: '自检·Tears of Steel 多音轨',
    group: '自检测试流',
    logo: '',
    url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
    note: 'Unified Streaming 公开示例（开源短片）'
  }, {
    num: 905,
    name: '自检·Mux 多码率测试流',
    group: '自检测试流',
    logo: '',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    note: 'Mux 公开测试流'
  }, {
    num: 906,
    name: '自检·Mux 低延迟时间戳',
    group: '自检测试流',
    logo: '',
    url: 'https://test-streams.mux.dev/pts_shift/master.m3u8',
    note: 'Mux 公开测试流，验证 PTS 偏移'
  }, {
    num: 907,
    name: '自检·Sintel Dolby 测试流',
    group: '自检测试流',
    logo: '',
    url: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
    note: 'Akamai 公开测试流（Blender 开源短片）'
  }, {
    num: 908,
    name: '自检·带查询参数的地址',
    group: '自检测试流',
    logo: '',
    url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8?staticsegmentdur=2',
    note: '用于验证 ? 参数不被误当作文件名'
  }, /* 协议路由类：这些地址不会真播，仅用于验证路由与错误提示文案 */
  {
    num: 991,
    name: '路由示例·DVB 解密卡',
    group: '协议路由示例',
    logo: '',
    url: 'dvb://card0/transponder=12345?sid=101',
    note: '由 TVBridge.playDvb 承接（宿主未实现时给出明确提示）'
  }, {
    num: 992,
    name: '路由示例·IPTV 组播',
    group: '协议路由示例',
    logo: '',
    url: 'iptv://rtp@239.3.1.2:8001',
    note: '由 TVBridge.playIptv 承接'
  }, {
    num: 993,
    name: '路由示例·RTSP 拉流',
    group: '协议路由示例',
    logo: '',
    url: 'rtsp://192.168.1.10:554/live/1',
    note: '需原生播放器引擎，浏览器不可播'
  }]
};

/* 供「接口预留」面板展示的说明文案 */
window.TV_BRIDGE_DOC = ['window.TVBridge = {', '  playDvb(url)       → 卫星接收卡 / TS 解扰，返回可播放地址或原生接管', '  playIptv(url)      → 运营商 IPTV 组播（IGMP 加组），需宿主实现', '  playRtsp(url)      → RTSP 拉流，交原生 Media3 / ffmpeg 通道', '  fetchPlaylist(u,o) → 原生网络拉取整份清单，绕开浏览器同源限制', '  probeUrl(u,sec)    → 原生 HEAD/首块探测，只做可达性检测不下载正文', '  openFile()         → 原生文件选择对话框（宿主实现后覆盖网页选择）', '  setVolume / wakeLock …', '}', '', '当前状态：未注入 → 自动降级为浏览器 hls.js 与网页 fetch，dvb/iptv/rtsp 给出明确提示，', '跨域导致的不可达一律标为「无法判定」而不是「已失效」。'].join('\n');