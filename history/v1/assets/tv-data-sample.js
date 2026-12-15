/* SECTION: sample-data
 * 示例频道源 —— 全部是公开的 HLS 测试流（用于验证解码与播放链路），
 * 不含任何真实央视/卫视信号地址。用户需自行导入有授权的频道清单。
 * 结构故意与「央视 / 卫视 / 本地」等真实分组命名一致，方便替换成自有源后直接跑通。
 */
window.TV_SAMPLE_SOURCE = {
  id: 'sample-demo',
  name: '示例测试流（内置）',
  addedAt: '2026-10-27',
  channels: [
    /* 央视分组 —— 用 Apple 官方 HLS 示例流占位，验证多码率自适应 */
    { num: 1, name: 'CCTV-1 综合（示例·Apple 多码率）', group: '央视', logo: '', url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_4x3/bipbop_4x3_variant.m3u8', note: 'Apple 官方 BipBop 自适应示例流' },
    { num: 2, name: 'CCTV-2 财经（示例·Apple 单码率）', group: '央视', logo: '', url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_16x9/bipbop_16x9_variant.m3u8', note: 'Apple 16x9 示例流' },
    { num: 3, name: 'CCTV-4 中文国际（示例·Legacy）', group: '央视', logo: '', url: 'http://devimages.apple.com.edgekey.net/streaming/examples/bipbop_4x3/bipbop_4x3_master.m3u8', note: 'Apple 旧域名主播放列表' },
    { num: 4, name: 'CCTV-13 新闻（示例·Big Buck Bunny）', group: '央视', logo: '', url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8', note: 'Unified Streaming 公开示例（含多音轨）' },

    /* 卫星/地方分组 —— 验证不同封装与协议 */
    { num: 21, name: '湖南卫视（示例·MP4 直连）', group: '卫视', logo: '', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', note: 'Mux 公开测试流（多码率）' },
    { num: 22, name: '浙江卫视（示例·低延迟）', group: '卫视', logo: '', url: 'https://test-streams.mux.dev/pts_shift/master.m3u8', note: 'Mux 公开测试流' },
    { num: 23, name: '江苏卫视（示例·Dolby）', group: '卫视', logo: '', url: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8', note: 'Akamai 公开测试流 Sintel' },
    { num: 31, name: '沈阳综合（示例·TS 单播）', group: '本地', logo: '', url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8?staticsegmentdur=2', note: '演示带查询参数的地址解析' },

    /* 接口联调分组 —— 这些地址不会真播，用于验证协议路由与错误提示 */
    { num: 91, name: '接口示例·DVB 解密卡', group: '接口联调', logo: '', url: 'dvb://card0/transponder=12345?sid=101', note: '由 TVBridge.playDvb 承接（预留未实现）' },
    { num: 92, name: '接口示例·IPTV 组播', group: '接口联调', logo: '', url: 'iptv://rtp@239.3.1.2:8001', note: '由 TVBridge.playIptv 承接（预留未实现）' },
    { num: 93, name: '接口示例·RTSP', group: '接口联调', logo: '', url: 'rtsp://192.168.1.10:554/live/1', note: '浏览器不支持，需原生播放器引擎' }
  ]
};

/* 供「接口预留」面板展示的说明文案 */
window.TV_BRIDGE_DOC = [
  'window.TVBridge = {',
  '  playDvb(url)      → 卫星接收卡 / TS 解扰，返回可播放地址或原生接管',
  '  playIptv(url)     → 运营商 IPTV 组播（IGMP 加组），需宿主实现',
  '  playRtsp(url)     → RTSP 拉流，交原生 Media3 / ffmpeg 通道',
  '  fetchPlaylist(u)  → 原生网络拉取清单，绕开浏览器同源限制',
  '  openFile()        → 原生文件选择对话框（宿主实现后覆盖网页选择）',
  '  setVolume / setPip / wakeLock …',
  '}',
  '',
  '当前状态：未注入 → 自动降级为浏览器 hls.js，dvb/iptv/rtsp 给出明确提示。'
].join('\n');
