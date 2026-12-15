# 第五步：用 PostMessage 直接把 F11 投给主窗口（绕开焦点在 WebView 子控件的问题）
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class W5 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int ht, bool repaint);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr wp, IntPtr lp);
}
"@
$exe = 'D:\MyApp\开发看电视软件\tv-live-player-20261027T002231763Z\dist\windows\电视直播播放器.exe'
$p = Start-Process $exe -PassThru
Start-Sleep -Seconds 8
function RectOf {
  $p.Refresh()
  $x = New-Object W5+RECT
  [void][W5]::GetWindowRect($p.MainWindowHandle, [ref]$x)
  return [pscustomobject]@{ X = $x.Left; Y = $x.Top; W = ($x.Right - $x.Left); H = ($x.Bottom - $x.Top) }
}
function ShowRect($tag) { $q = RectOf; "{0}: x={1} y={2} w={3} h={4}" -f $tag, $q.X, $q.Y, $q.W, $q.H }

[void][W5]::ShowWindow($p.MainWindowHandle, 9)
Start-Sleep -Milliseconds 500
[void][W5]::MoveWindow($p.MainWindowHandle, 260, 170, 1100, 700, $true)
Start-Sleep -Milliseconds 900
ShowRect '基准窗口'

$h = $p.MainWindowHandle
[void][W5]::PostMessage($h, 0x0100, [IntPtr]0x7A, [IntPtr]0)      # WM_KEYDOWN F11
Start-Sleep -Milliseconds 120
[void][W5]::PostMessage($h, 0x0101, [IntPtr]0x7A, [IntPtr]0)      # WM_KEYUP F11
Start-Sleep -Seconds 2
ShowRect 'F11 后（应为整屏）'

[void][W5]::PostMessage($h, 0x0100, [IntPtr]0x7A, [IntPtr]0)
Start-Sleep -Milliseconds 120
[void][W5]::PostMessage($h, 0x0101, [IntPtr]0x7A, [IntPtr]0)
Start-Sleep -Seconds 2
ShowRect '再 F11（应回到 1100x700 @260,170）'

[void]$p.CloseMainWindow()
Start-Sleep -Seconds 2
Get-Process -Id $p.Id -ErrorAction SilentlyContinue | ForEach-Object { $_ | Stop-Process -Force }