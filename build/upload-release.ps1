# 上传 Release 附件（流式，避免大文件吃内存）
param(
  [int]$ReleaseId,
  [string[]]$Paths
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net.Http | Out-Null

$cred = Join-Path $env:USERPROFILE '.git-credentials'
$line = Get-Content $cred | Where-Object { $_ -match '^https://[^:]+:[^@]+@github\.com' } | Select-Object -First 1
$null = $line -match '^https://([^:]+):([^@]+)@github\.com'
$token = $Matches[2]

$client = New-Object System.Net.Http.HttpClient
$client.Timeout = [TimeSpan]::FromMinutes(30)
$client.DefaultRequestHeaders.TryAddWithoutValidation('User-Agent', 'tvplayer') | Out-Null
$client.DefaultRequestHeaders.TryAddWithoutValidation('Authorization', "token $token") | Out-Null

foreach ($p in $Paths) {
  if (-not (Test-Path -LiteralPath $p)) { "缺失: $p"; continue }
  $fi = Get-Item -LiteralPath $p
  $name = $fi.Name
  $enc = [uri]::EscapeDataString($name)
  $url = "https://uploads.github.com/repos/tenlon-m/TV-Live/releases/$ReleaseId/assets?name=$enc"
  $fs = [IO.File]::OpenRead($p)
  try {
    $content = New-Object System.Net.Http.StreamContent($fs)
    $content.Headers.TryAddWithoutValidation('Content-Type', 'application/octet-stream') | Out-Null
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $resp = $client.PostAsync($url, $content).GetAwaiter().GetResult()
    $txt = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    $sw.Stop()
    if ($resp.IsSuccessStatusCode) {
      $j = $txt | ConvertFrom-Json
      "OK  {0}  {1:N1} MB  用时 {2:N0}s  state={3}  browser_download_url={4}" -f $name, ($fi.Length/1MB), $sw.Elapsed.TotalSeconds, $j.state, $j.browser_download_url
    } else {
      "FAIL {0}  HTTP {1}  {2}" -f $name, [int]$resp.StatusCode, $txt
    }
  } finally {
    $fs.Dispose()
  }
}
$client.Dispose()