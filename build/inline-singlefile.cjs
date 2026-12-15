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

fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, html, 'utf8');
console.log('已输出 ' + out + ' (' + Math.round(Buffer.byteLength(html) / 1024) + ' KB)');