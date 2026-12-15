// 静态体检：JS 里引用的元素 id 是否都存在于 html；localStorage 键是否规范
const fs = require('fs');
const path = require('path');

const root = process.argv[2] || process.cwd();
const html = fs.readFileSync(path.join(root, 'tv-live-player.html'), 'utf8');
const ids = new Set();
for (const m of html.matchAll(/\sid="([^"]+)"/g)) ids.add(m[1]);

const files = fs.readdirSync(path.join(root, 'assets')).filter(f => f.endsWith('.js') && f !== 'hls.min.js');
const missing = [];
const keys = new Set();
for (const f of files) {
  const src = fs.readFileSync(path.join(root, 'assets', f), 'utf8');
  const refs = new Set();
  for (const m of src.matchAll(/getElementById\('([^']+)'\)/g)) refs.add(m[1]);
  for (const m of src.matchAll(/\$\('([^']+)'\)/g)) refs.add(m[1]);
  for (const id of refs) if (!ids.has(id)) missing.push(f + ' → #' + id);
  for (const m of src.matchAll(/localStorage\.(getItem|setItem|removeItem)\('([^']+)'/g)) keys.add(m[2]);
  for (const m of src.matchAll(/const\s+(KEY|CFG_KEY|[A-Z_]*KEY)\s*=\s*'([^']+)'/g)) keys.add(m[2]);
  // 动态拼接的键（如 CUSTOM_KEY）跳过
}

console.log('html 里定义的 id：' + ids.size + ' 个');
console.log('JS 里引用但 html 不存在的 id：' + (missing.length || '无'));
missing.forEach(x => console.log('  ✗ ' + x));
console.log('localStorage 键：');
[...keys].forEach(k => console.log('  ' + k + (k.includes('\u2026') ? '   ← 含省略号，疑似被截断' : '')));

// 顺带扫一遍可疑的“半截字符串”
for (const f of files) {
  const src = fs.readFileSync(path.join(root, 'assets', f), 'utf8');
  src.split('\n').forEach((line, i) => {
    if (/['"][a-zA-Z-]{2,}…[a-zA-Z-]{1,10}['"]/.test(line)) console.log('可疑截断 ' + f + ':' + (i + 1) + ' ' + line.trim().slice(0, 100));
  });
}