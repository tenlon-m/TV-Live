/* 生成「兼容版」（lite）前端 —— 给老 WebView 的安卓车机 / 老电视盒子 / 老手机用。
 *
 * 做什么：
 *   1) 把 assets/tv-*.js（ES2017：async/await、箭头、let/const、模板串…）用 Babel preset-env
 *      以 ie11 为目标转成纯 ES5，async 走 regenerator；
 *   2) 配上 core-js 全量 polyfill（Promise / Symbol / Object.assign / Array.includes /
 *      NodeList.forEach / String.padStart …）与 regenerator-runtime；
 *   3) 加一份 compat.css：老 WebView 没有 flex gap(84+)、CSS Grid(57+)、inset(87+)、
 *      min()/clamp()(79+)，这里逐条兜底，否则界面会挤成一团或弹窗没有铺满屏幕；
 *   4) 只有「原生不支持 CSS 变量」的内核才加载 css-vars-ponyfill 把 var(--x) 展开；
 *   5) 把 canonical HTML 的 <meta name="tv-variant"> 改成 lite —— 页面据此只认 lite 的更新包。
 *
 * 产物：
 *   build/lite-assets/            转译后的脚本 + polyfill + compat.css
 *   build/windows/wwwroot-lite/   完整的兼容版站点（含 HTML）
 *
 * 用法：node build/make-lite.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'assets');
const OUT_ASSETS = path.join(ROOT, 'build', 'lite-assets');
const OUT_SITE = path.join(ROOT, 'build', 'windows', 'wwwroot-lite');
const TOOLS = path.join(__dirname, 'compat-tools', 'node_modules');
// canonical HTML 是工程根那一份（sync-assets.ps1 由它铺到两端的 wwwroot）
const CANON_HTML = path.join(ROOT, 'tv-live-player.html');
const OUT_AND = path.join(ROOT, 'build', 'android', 'app', 'src', 'lite', 'assets', 'www');

// 依赖装在 build/compat-tools/node_modules，按绝对路径 require（脚本在 build/ 下，默认解析不到）
const babel = require(path.join(TOOLS, '@babel', 'core'));
const presetEnv = path.join(TOOLS, '@babel', 'preset-env');

const VER = (function () {
  const js = fs.readFileSync(path.join(SRC, 'tv-ui.js'), 'utf8');
  const m = js.match(/APP_VERSION\s*=\s*'([^']+)'/);
  return m ? m[1] : '0.0';
})();
const QV = (function () {
  const h = fs.readFileSync(CANON_HTML, 'utf8');
  const m = h.match(/\?v=(\d+)/);
  return m ? m[1] : '1';
})();

function mkdir(p) { fs.mkdirSync(p, { recursive: true }); }
mkdir(OUT_ASSETS);
mkdir(OUT_SITE);
mkdir(path.join(OUT_SITE, 'assets'));

/* ---------- 1. 转译业务脚本 ---------- */
const SKIP = ['hls.min.js'];                       // hls.js 1.5.17 本身就是 ES5 构建，不能转译
const files = fs.readdirSync(SRC).filter(f => /\.js$/.test(f) && SKIP.indexOf(f) < 0);

let total = { in: 0, out: 0 };
files.forEach(f => {
  const code = fs.readFileSync(path.join(SRC, f), 'utf8');
  const res = babel.transformSync(code, {
    filename: f,
    compact: false,
    comments: true,
    presets: [[presetEnv, {
      targets: { ie: '11' },
      modules: false,
      useBuiltIns: false,      // polyfill 用 core-js 全量包单独加载，避免每个文件重复注入
      loose: false
    }]]
  });
  fs.writeFileSync(path.join(OUT_ASSETS, f), res.code, 'utf8');
  total.in += Buffer.byteLength(code);
  total.out += Buffer.byteLength(res.code);
  // 兜底检查：转译后不应再出现 ES6+ 语法标记
  const bad = ['=>', 'async ', 'await ', '`'].filter(tok => res.code.indexOf(tok) >= 0);
  console.log('  ' + f.padEnd(22) + Math.round(Buffer.byteLength(res.code) / 1024) + ' KB' +
    (bad.length ? ('  ⚠ 仍含 ' + bad.join(' ')) : '  ok'));
});

/* ---------- 2. 原样拷贝 hls.js ---------- */
fs.copyFileSync(path.join(SRC, 'hls.min.js'), path.join(OUT_ASSETS, 'hls.min.js'));

/* ---------- 3. polyfill 运行时 ---------- */
fs.copyFileSync(path.join(TOOLS, 'core-js-bundle', 'minified.js'), path.join(OUT_ASSETS, 'corejs.min.js'));
fs.copyFileSync(path.join(TOOLS, 'regenerator-runtime', 'runtime.js'), path.join(OUT_ASSETS, 'regenerator.js'));
fs.copyFileSync(path.join(TOOLS, 'css-vars-ponyfill', 'dist', 'css-vars-ponyfill.min.js'), path.join(OUT_ASSETS, 'css-vars-ponyfill.min.js'));

/* 小补丁：AbortController（Chrome 66+ 才有，业务里是 typeof 兜底，这里补上让超时取消也能用） */
fs.writeFileSync(path.join(OUT_ASSETS, 'lite-shim.js'), [
  '/* 兼容版补丁：老内核缺的少数 Web API。业务代码本身有 typeof 兜底，这里补齐是为了超时取消真的生效。 */',
  '(function () {',
  '  if (typeof window.AbortController === "function") return;',
  '  function AC() { var self = this; this.signal = { aborted: false, onabort: null };',
  '    this.abort = function () { if (self.signal.aborted) return; self.signal.aborted = true;',
  '      try { if (self.signal.onabort) self.signal.onabort(); } catch (e) {} }; }',
  '  window.AbortController = AC;',
  '})();',
  ''
].join('\n'), 'utf8');

/* ---------- 4. compat.css ---------- */
const CSS = `/* 兼容版样式兜底（只在 lite 包里加载）
   目标内核：Android System WebView / Chrome 40~80 这一档，缺的不是语法而是 CSS 特性：
   flex gap(84+)、CSS Grid(57+)、inset(87+)、min()/clamp()(79+)。
   缺 gap 只是"挤"，缺 inset 会让 .mask / .overlay 没有尺寸（弹窗直接看不见），所以必须兜。 */

/* ① inset:0 简写 → 显式四边 */
.mask, .overlay, .screen .native-host { top: 0; right: 0; bottom: 0; left: 0; }

/* ② Grid 居中 → flex 居中 */
.mask { display: flex; align-items: center; justify-content: center; padding: 16px; }
.overlay { display: flex; flex-direction: column; align-items: center; justify-content: center; }
.brand .mark, .ch .logo { display: flex; align-items: center; justify-content: center; }
.grid2, .subgrid { display: block; }
.grid2 > * + *, .subgrid > * + * { margin-top: 12px; }

/* ③ min()/clamp() 宽度 → 定宽 + max-width */
.mask .sheet { width: auto !important; max-width: 880px; }
.mask .sheet.narrow { max-width: 660px; }
#subState { max-width: 72%; }
#subBox { bottom: 40px; }
body.tv #subBox { bottom: 62px; }
body.fs #subBox { bottom: 9vh; }

/* ④ 横向 flex 的 gap → 子项外边距（gap 需 Chrome 84） */
.topbar > * + *, .brand > * + *, .controls > * + *, .cgroup > * + *,
.rowline > * + *, .search > * + *, .tabs > * + *, .chiprow > * + *,
.filterline > * + *, .sheet-head > * + *, .srcrow > * + *, .headrow > * + *,
.olist > * + * { margin-left: 7px; }

/* 纵向堆叠的 gap → 上外边距 */
#toast > * + *, .catlist > * + * { margin-top: 8px; }
.catlist > * { margin-bottom: 2px; }

/* ⑤ 其它小兜底 */
.sheet { max-height: 88vh; }
.mask { -webkit-backdrop-filter: none; backdrop-filter: none; }
.controls { flex-wrap: wrap; }
`;

fs.writeFileSync(path.join(OUT_ASSETS, 'compat.css'), CSS, 'utf8');

/* ---------- 5. 兼容版 HTML ---------- */
let html = fs.readFileSync(CANON_HTML, 'utf8');

const before = html;
html = html.replace('<meta name="tv-variant" content="std">', '<meta name="tv-variant" content="lite">');
if (html === before) throw new Error('canonical HTML 里找不到 <meta name="tv-variant" content="std">，无法生成兼容版');

// 样式表：compat.css 放在 </head> 前（老内核也认普通 link）
html = html.replace('</head>',
  '<link rel="stylesheet" href="assets/compat.css?v=' + QV + '">\n</head>');

// polyfill 必须排在业务脚本之前
const polyfills = [
  '<!-- 兼容版（lite）专用：ES5 polyfill + CSS 变量补丁。改动请改 build/make-lite.cjs 再重新生成 -->',
  '<script src="assets/corejs.min.js?v=' + QV + '"></script>',
  '<script src="assets/regenerator.js?v=' + QV + '"></script>',
  '<script src="assets/lite-shim.js?v=' + QV + '"></script>',
  '<script src="assets/css-vars-ponyfill.min.js?v=' + QV + '"></script>',
  '<script>',
  'document.addEventListener("DOMContentLoaded", function () {',
  '  try { if (window.cssVars) cssVars({ onlyLegacy: true, silent: true, watch: true }); } catch (e) {}',
  '});',
  '</script>',
  ''
].join('\n');
html = html.replace('<script src="assets/hls.min.js', polyfills + '<script src="assets/hls.min.js');

fs.writeFileSync(path.join(OUT_SITE, 'tv-live-player.html'), html, 'utf8');

/* ---------- 6. 组站点（Windows 兼容版 + 安卓 lite flavor） ---------- */
function fillSite(dst) {
  mkdir(dst);
  mkdir(path.join(dst, 'assets'));
  fs.writeFileSync(path.join(dst, 'tv-live-player.html'), html, 'utf8');
  fs.readdirSync(OUT_ASSETS).forEach(f => {
    fs.copyFileSync(path.join(OUT_ASSETS, f), path.join(dst, 'assets', f));
  });
}
fillSite(OUT_SITE);
fillSite(OUT_AND);   // Gradle 的 lite flavor 会用它覆盖 main 里的标准版 assets

const size = f => Math.round(fs.statSync(f).size / 1024) + ' KB';
console.log('\n兼容版 v' + VER + ' 生成完毕（?v=' + QV + '）');
console.log('  业务脚本 原始 ' + Math.round(total.in / 1024) + ' KB → 转译后 ' + Math.round(total.out / 1024) + ' KB');
console.log('  ' + path.join(OUT_SITE, 'tv-live-player.html') + '  ' + size(path.join(OUT_SITE, 'tv-live-player.html')));
