# 小窗口可用性：缩到 480x320，量侧栏/画面尺寸并截图
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class W6 {
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int ht, bool repaint);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
}
"@
$root = 'D:\MyApp\开发看电视软件\tv-live-player-20261027T002231763Z'
$exe = "$root\dist\windows\电视直播播放器.exe"
$portFile = Join-Path $env:LOCALAPPDATA 'TvPlayerWin\WebView2\EBWebView\DevToolsActivePort'
$p = Start-Process $exe -PassThru
Start-Sleep -Seconds 8
[void][W6]::ShowWindow($p.MainWindowHandle, 9)
Start-Sleep -Milliseconds 400
[void][W6]::MoveWindow($p.MainWindowHandle, 80, 80, 480, 320, $true)
Start-Sleep -Seconds 2
$env:CDP_PORT = (Get-Content -LiteralPath $portFile)[0]

$probe = "$env:TEMP\small-shot.cjs"
@"
const http = require('http'), fs = require('fs');
const { connect } = require('$($root.Replace('\','\\'))\\build\\ws-lib.cjs');
const get = p => new Promise((res, rej) => http.get({ host: '127.0.0.1', port: process.env.CDP_PORT, path: p }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d))) }).on('error', rej));
(async () => {
  const l = await get('/json');
  const pg = l.find(x => x.type === 'page' && String(x.url).includes('tvplayer'));
  const ws = await connect(pg.webSocketDebuggerUrl);
  let id = 0; const w = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && w[m.id]) { w[m.id](m); delete w[m.id]; } };
  const send = (m, p) => new Promise(r => { const k = ++id; w[k] = r; ws.send(JSON.stringify({ id: k, method: m, params: p || {} })); });
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true }); return r.result.result.value; };
  console.log(await ev(`(function(){
    var vw=innerWidth, vh=innerHeight;
    var panel=document.querySelector('.panel').getBoundingClientRect();
    var scr=document.getElementById('screen').getBoundingClientRect();
    var ctl=document.querySelector('.ctl, .controlbar, .bar2');
    return ['视口: '+vw+'x'+vh, '侧栏宽: '+Math.round(panel.width), '画面区: '+Math.round(scr.width)+'x'+Math.round(scr.height),
      '顶栏换行: '+(document.querySelector('.topbar').getBoundingClientRect().height>44)].join('\\n');
  })()`));
  const s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('C:/Users/Administrator/tvdiag/small-window.png', Buffer.from(s.result.data, 'base64'));
  console.log('已截图');
  process.exit(0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
"@ | Set-Content -LiteralPath $probe -Encoding UTF8
& node $probe
[void]$p.CloseMainWindow()
Start-Sleep -Seconds 2
Get-Process -Id $p.Id -ErrorAction SilentlyContinue | ForEach-Object { $_ | Stop-Process -Force }