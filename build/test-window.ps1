# 验证窗口记忆：启动 → 改尺寸位置 → 正常关闭 → 重启看是否还原
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class W {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int ht, bool repaint);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
}
"@
$exe = 'D:\MyApp\开发看电视软件\tv-live-player-20261027T002231763Z\dist\windows\电视直播播放器.exe'
$state = Join-Path $env:LOCALAPPDATA 'TvPlayerWin\window.json'

function Get-Rect($p) {
  $h = $p.MainWindowHandle
  $r = New-Object W+RECT
  [void][W]::GetWindowRect($h, [ref]$r)
  return [pscustomobject]@{ X = $r.Left; Y = $r.Top; W = ($r.Right - $r.Left); H = ($r.Bottom - $r.Top) }
}

Remove-Item -LiteralPath $state -Force -ErrorAction SilentlyContinue
'=== 第一次启动（无记录，应全屏最大化）==='
$p = Start-Process $exe -PassThru
Start-Sleep -Seconds 7
$p.Refresh()
Get-Rect $p | Format-List

'=== 改成 900x600，放在 (160,120) ==='
[void][W]::ShowWindow($p.MainWindowHandle, 9)   # SW_RESTORE
Start-Sleep -Milliseconds 600
[void][W]::MoveWindow($p.MainWindowHandle, 160, 120, 900, 600, $true)
Start-Sleep -Milliseconds 800
Get-Rect $p | Format-List

'=== 正常关闭（触发保存）==='
[void]$p.CloseMainWindow()
Start-Sleep -Seconds 3
Get-Process -Id $p.Id -ErrorAction SilentlyContinue | ForEach-Object { '进程仍在，强制结束'; $_ | Stop-Process -Force }
if (Test-Path $state) { "window.json: " + (Get-Content -LiteralPath $state -Raw) } else { '未生成 window.json' }