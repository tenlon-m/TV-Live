# 第四步：双击画面进/退全屏（页面真实入口），检查宿主窗口矩形是否精确还原
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class W4 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int ht, bool repaint);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
}
"@
$root = 'D:\MyApp\开发看电视软件\tv-live-player-20261027T002231763Z'
$exe = "$root\dist\windows\电视直播播放器.exe"
$portFile = Join-Path $env:LOCALAPPDATA 'TvPlayerWin\WebView2\EBWebView\DevToolsActivePort'

$probe = "$env:TEMP\fs-click.cjs"
@"
const http = require('http');
const { connect } = require('$($root.Replace('\','\\'))\\build\\ws-lib.cjs');
const get = p => new Promise((res, rej) => http.get({ host: '127.0.0.1', port: process.env.CDP_PORT, path: p }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d))) }).on('error', rej));
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const l = await get('/json');
  const pg = l.find(x => x.type === 'page' && String(x.url).includes('tvplayer'));
  const ws = await connect(pg.webSocketDebuggerUrl);
  let id = 0; const w = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && w[m.id]) { w[m.id](m); delete w[m.id]; } };
  const send = (m, p) => new Promise(r => { const k = ++id; w[k] = r; ws.send(JSON.stringify({ id: k, method: m, params: p || {} })); });
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) return 'EXC'; return r.result.result.value; };
  const box = await ev("(function(){var r=document.getElementById('screen').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()");
  // 先确保有频道在播（没有 currentId 时双击画面会被忽略）
  const has = await ev("!!document.querySelector('.list .ch')");
  if (has) {
    const row = await ev("(function(){var r=document.querySelector('.list .ch').getBoundingClientRect();return {x:Math.round(r.left+40),y:Math.round(r.top+r.height/2)}})()");
    for (const t of ['mousePressed', 'mouseReleased']) {
      await send('Input.dispatchMouseEvent', { type: t, x: row.x, y: row.y, button: 'left', clickCount: 1, buttons: t === 'mousePressed' ? 1 : 0 });
      await sleep(80);
    }
    await sleep(3500);
  }
  console.log('画面中心: ' + JSON.stringify(box) + ' | 当前 fullscreen=' + await ev('!!document.fullscreenElement') + ' cssFs=' + await ev("document.body.classList.contains('fs')") + ' 有currentId=' + await ev("!!document.querySelector('.list .ch.on, .list .ch.active, .list .ch')"));
  for (const t of ['mousePressed', 'mouseReleased', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type: t, x: box.x, y: box.y, button: 'left', clickCount: 2, buttons: t === 'mousePressed' ? 1 : 0 });
    await sleep(60);
  }
  await sleep(1500);
  console.log('点击后 fullscreen=' + await ev('!!document.fullscreenElement') + ' cssFs=' + await ev("document.body.classList.contains('fs')"));
  process.exit(0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
"@ | Set-Content -LiteralPath $probe -Encoding UTF8

$p = Start-Process $exe -PassThru
Start-Sleep -Seconds 8
function RectOf {
  $p.Refresh()
  $x = New-Object W4+RECT
  [void][W4]::GetWindowRect($p.MainWindowHandle, [ref]$x)
  return [pscustomobject]@{ X = $x.Left; Y = $x.Top; W = ($x.Right - $x.Left); H = ($x.Bottom - $x.Top) }
}
function ShowRect($tag) { $q = RectOf; "{0}: x={1} y={2} w={3} h={4}" -f $tag, $q.X, $q.Y, $q.W, $q.H }

[void][W4]::ShowWindow($p.MainWindowHandle, 9)
Start-Sleep -Milliseconds 500
[void][W4]::MoveWindow($p.MainWindowHandle, 260, 170, 1100, 700, $true)
Start-Sleep -Milliseconds 900
ShowRect '基准窗口'

$env:CDP_PORT = (Get-Content -LiteralPath $portFile)[0]
& node $probe
Start-Sleep -Seconds 1
ShowRect '进全屏后'

& node $probe
Start-Sleep -Seconds 1
ShowRect '退出全屏后（应回到基准）'

[void]$p.CloseMainWindow()
Start-Sleep -Seconds 2
Get-Process -Id $p.Id -ErrorAction SilentlyContinue | ForEach-Object { $_ | Stop-Process -Force }