param([string[]]$Urls)

$ProgressPreference = 'SilentlyContinue'
$ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

function Test-Source($u) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        $resp = Invoke-WebRequest -Uri $u -UserAgent $ua -TimeoutSec 12 -MaximumRedirection 5
        $sw.Stop()
        $txt = $resp.Content
        if ($txt -is [byte[]]) { $txt = [System.Text.Encoding]::UTF8.GetString($txt) }
        $isM3u = $txt -match '#EXTM3U'
        $chans = ([regex]::Matches($txt, '(?m)^#EXTINF')).Count
        return [pscustomobject]@{
            url = $u; ok = ($resp.StatusCode -eq 200 -and $isM3u); status = $resp.StatusCode
            extinf = $chans; kb = [math]::Round($txt.Length/1024); ms = $sw.ElapsedMilliseconds
            note = if ($isM3u) { "M3U 有效" } else { "不是 M3U（前 60 字：" + $txt.Substring(0,[Math]::Min(60,$txt.Length)).Replace("`n"," ") + "）" }
        }
    } catch {
        $sw.Stop()
        return [pscustomobject]@{ url=$u; ok=$false; status=0; extinf=0; kb=0; ms=$sw.ElapsedMilliseconds; note=("失败：" + $_.Exception.Message.Substring(0,[Math]::Min(90,$_.Exception.Message.Length))) }
    }
}

$results = foreach ($u in $Urls) { Test-Source $u }
$results | Format-Table -AutoSize -Wrap
"可用：$(($results | Where-Object ok).Count) / $($results.Count)"