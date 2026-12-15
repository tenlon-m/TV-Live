# 第三步：用 F11 走宿主全屏，验证进入全屏 / 退出后精确回到原窗口矩形
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class W3 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int ht, bool repaint);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
}
"@
$exe = 'D:\MyApp\开发看电视软件\tv-live-player-20261027T002231763Z\dist\windows\电视直播播放器.exe'
$p = Start-Process $exe -PassThru
Start-Sleep -Seconds 8

function RectOf {
  $p.Refresh()
  $x = New-Object W3+RECT
  [void][W3]::GetWindowRect($p.MainWindowHandle, [ref]$x)
  return [pscustomobject]@{ X = $x.Left; Y = $x.Top; W = ($x.Right - $x.Left); H = ($x.Bottom - $x.Top) }
}
function ShowRect($tag) { $q = RectOf; "{0}: x={1} y={2} w={3} h={4}" -f $tag, $q.X, $q.Y, $q.W, $q.H }

[void][W3]::ShowWindow($p.MainWindowHandle, 9)
Start-Sleep -Milliseconds 500
[void][W3]::MoveWindow($p.MainWindowHandle, 240, 160, 1000, 640, $true)
Start-Sleep -Milliseconds 800
ShowRect '基准窗口'

[void][W3]::SetForegroundWindow($p.MainWindowHandle)
Start-Sleep -Milliseconds 400
$sh = New-Object -ComObject WScript.Shell
$sh.SendKeys('{F11}')
Start-Sleep -Seconds 2
ShowRect '按 F11 后（应为整屏）'

[void][W3]::SetForegroundWindow($p.MainWindowHandle)
Start-Sleep -Milliseconds 400
$sh.SendKeys('{F11}')
Start-Sleep -Seconds 2
ShowRect '再按 F11（应回到 1000x640 @240,160）'

[void]$p.CloseMainWindow()
Start-Sleep -Seconds 2
Get-Process -Id $p.Id -ErrorAction SilentlyContinue | ForEach-Object { $_ | Stop-Process -Force }