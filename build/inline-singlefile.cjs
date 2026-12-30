/* 把 tv-live-player.html 的外链脚本内联，产出一个可离线双击打开的单文件网页。
 * 用法：node build\inline-singlefile.cjs <输入html> <输出html>
 */
const fs = require('fs');
const path = require('path');

const src = process.argv[2];
const out = process.argv[3];
if (!src || !out) { console.error('用法: node inline-singlefile.cjs <in.html> <out.html>'); process.exit(1); }

const dir = path.dirname(path.resolve(src));
let html = fs.readFileSync(src, 'utf8');

// <script src="assets/x.js"></script> → 内联
html = html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (m, href) => {
  const clean = href.split('?')[0];          // 去掉 ?v=5 这类缓存版本号再找文件
  const p = path.resolve(dir, clean);
  if (!fs.existsSync(p)) { console.warn('缺失脚本，原样保留：' + href); return m; }
  let code = fs.readFileSync(p, 'utf8');
  // 防止脚本文本里的 </script> 提前闭合
  code = code.replace(/<\/script/gi, '<\\/script');
  console.log('内联 ' + href + ' (' + Math.round(code.length / 1024) + ' KB)');
  return '<script>/* ' + href + ' */\n' + code + '\n</script>';
});

// <link rel="stylesheet" href="assets/x.css"> → 内联
// 兼容版多带一份 compat.css（老 WebView 的 gap / grid / inset 兜底），单文件版也必须带上，
// 否则把 lite 的单文件版双击打开会丢掉全部老浏览器兼容样式。
html = html.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/gi, (m, href) => {
  const clean = href.split('?')[0];
  const p = path.resolve(dir, clean);
  if (!fs.existsSync(p)) { console.warn('缺失样式，原样保留：' + href); return m; }
  const css = fs.readFileSync(p, 'utf8').replace(/<\/style/gi, '<\\/style');
  console.log('内联 ' + href + ' (' + Math.round(css.length / 1024) + ' KB)');
  return '<style>/* ' + href + ' */\n' + css + '\n</style>';
});

fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });fs.writeFileSync(out, html, 'utf8');
console.log('已输出 ' + out + ' (' + Math.round(Buffer.byteLength(html) / 1024) + ' KB)');