# section: cdp
$ProgressPreference = 'SilentlyContinue'
$P = 'D:\Documents\qwen-agent\Wh9guJ8hbk' + '\开发看电视软件\tv-live-player-20261027T002231763Z'
$exe = Join-Path $P 'dist\windows\电视直播播放器.exe'
$pf = Join-Path $env:LOCALAPPDATA 'TvPlayerWin\WebView2\EBWebView\DevToolsActivePort'

# start
Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($exe)) -EA SilentlyContinue | ForEach-Object { Stop-Process -Id $_.Id -Force }
Start-Sleep -Seconds 2
if (Test-Path -LiteralPath $pf) { Remove-Item -LiteralPath $pf -Force }
$proc = Start-Process -FilePath $exe -PassThru
Write-Host ("PID=" + $proc.Id)

$port = $null
for ($i = 0; $i -lt 60; $i++) {
  if (Test-Path -LiteralPath $pf) {
    $port = (Get-Content -LiteralPath $pf -TotalCount 1 -EA SilentlyContinue).Trim()
    if ($port) { break }
  }
  Start-Sleep -Milliseconds 400
}
if (-not $port) { Write-Host 'NO_PORT'; exit 1 }
Write-Host ("PORT=" + $port)

$env:CDP_PORT = $port
node (Join-Path $P 'build\verify-runtime.cjs')
Write-Host ("EXIT=" + $LASTEXITCODE)
Write-Host ("KEEP=" + $proc.Id)
