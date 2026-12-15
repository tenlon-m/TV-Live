# 第二步：重启还原 + 最大化记忆 + 全屏进出还原
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class W2 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
}
"@
$exe = 'D:\MyApp\开发看电视软件\tv-live-player-20261027T002231763Z\dist\windows\电视直播播放器.exe'
$state = Join-Path $env:LOCALAPPDATA 'TvPlayerWin\window.json'
$portFile = Join-Path $env:LOCALAPPDATA 'TvPlayerWin\WebView2\EBWebView\DevToolsActivePort'

function Get-Rect($p) {
  $p.Refresh()
  $r = New-Object W2+RECT
  [void][W2]::GetWindowRect($p.MainWindowHandle, [ref]$r)
  return [pscustomobject]@{ X = $r.Left; Y = $r.Top; W = ($r.Right - $r.Left); H = ($r.Bottom - $r.Top) }
}

'=== 重启：应还原成 900x600 @ (160,120) ==='
$p = Start-Process $exe -PassThru
Start-Sleep -Seconds 8
Get-Rect $p | Format-List

'=== 用页面接口进/出全屏，看窗口是否精确回位 ==='
$port = (Get-Content -LiteralPath $portFile)[0]
$env:CDP_PORT = $port
$js = @'
const http=require('http');const {connect}=require('C:/Users/Administrator/AppData/Local/Doubao/User Data/Default/.doubao/agent_mode/workspace/.skills/../../../../../../../../..//none');
'@
# 直接内联一个小脚本文件，避免依赖工程目录
$probe = 'C:\Users\Administrator\tvdiag\fs-probe.cjs'
@'
const http = require('http');
const { connect } = require('D:\\MyApp\\开发看电视软件\\tv-live-player-20261027T002231763Z\\build\\ws-lib.cjs');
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
  console.log('进全屏:', await ev("document.documentElement.requestFullscreen().then(()=>'ok').catch(e=>'fail:'+e.message)"));
  await sleep(1800);
  console.log('页面 fullscreenElement:', await ev("!!document.fullscreenElement"));
  await sleep(600);
  console.log('退出全屏:', await ev("document.exitFullscreen().then(()=>'ok').catch(e=>'fail:'+e.message)"));
  await sleep(1800);
  console.log('页面 fullscreenElement:', await ev("!!document.fullscreenElement"));
  process.exit(0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
'@ | Set-Content -LiteralPath $probe -Encoding UTF8

function Show-Rect($tag) { $r = Get-Rect $p; "{0}: x={1} y={2} w={3} h={4}" -f $tag, $r.X, $r.Y, $r.W, $r.H }

Show-Rect '进全屏前'
& node $probe
Start-Sleep -Milliseconds 800
Show-Rect '全屏中（若已退出则已回位）'
Start-Sleep -Seconds 1
Show-Rect '退出全屏后'

'=== 最大化后关闭，检查保存的是还原尺寸 ==='
[void][W2]::ShowWindow($p.MainWindowHandle, 3)   # SW_MAXIMIZE
Start-Sleep -Milliseconds 900
Show-Rect '最大化后'
[void]$p.CloseMainWindow()
Start-Sleep -Seconds 3
Get-Process -Id $p.Id -ErrorAction SilentlyContinue | ForEach-Object { $_ | Stop-Process -Force }
"window.json: " + (Get-Content -LiteralPath $state -Raw)

'=== 再次启动：应最大化 ==='
$p2 = Start-Process $exe -PassThru
Start-Sleep -Seconds 8
$r2 = Get-Rect $p2
"x={0} y={1} w={2} h={3}" -f $r2.X, $r2.Y, $r2.W, $r2.H
[void]$p2.CloseMainWindow()
Start-Sleep -Seconds 2