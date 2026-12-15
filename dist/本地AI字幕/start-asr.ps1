param(
    [string]$Model = "Systran/faster-whisper-small",
    [int]$Port = 8000,
    [switch]$Foreground
)

# 一键启动本地语音识别（给电视直播播放器的 AI 字幕用）
# 首次运行会自动建虚拟环境、装依赖、下载模型；之后秒开。
# 支持换电脑：虚拟环境里的 pyvenv.cfg 指向别的基础 Python 时，脚本会自动改指本机 Python，不必重装依赖。

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

# 国内直连 HuggingFace 常常失败，走镜像
if (-not $env:HF_ENDPOINT) { $env:HF_ENDPOINT = "https://hf-mirror.com" }
$env:ASR_MODEL = $Model
$env:ASR_PORT = "$Port"

# 已经在跑就直接返回，避免点几次开一堆进程
try {
    if (Test-NetConnection 127.0.0.1 -Port $Port -InformationLevel Quiet -WarningAction SilentlyContinue) {
        Write-Host "识别服务已在 $Port 端口运行，无需重复启动。" -ForegroundColor Green
        exit 0
    }
} catch { }

# 没有 NVIDIA 卡就别让 ctranslate2 先试 cuda 再失败回落：能省十几秒启动时间
if (-not $env:ASR_DEVICE) {
    $nv = $false
    foreach ($p in @("$env:SystemRoot\System32\nvidia-smi.exe", "C:\Program Files\NVIDIA Corporation\NVSMI\nvidia-smi.exe")) {
        if (Test-Path -LiteralPath $p) { $nv = $true; break }
    }
    if (-not $nv) { $env:ASR_DEVICE = "cpu" }
}

function Find-PyBase([string]$wantVer) {
    # 返回本机 Python 的安装根目录（venv 的 home），找不到返回 $null。
    # $wantVer 形如 "3.12"：先按版本匹配找标准安装位置，免得捡到别的版本，
    # 导致已装好的依赖（cp312 的二进制包）全部不能用。
    $cands = @()
    if ($wantVer) {
        $tag = $wantVer -replace '\.', ''
        $cands += "C:\Program Files\Python$tag"
        $cands += (Join-Path $env:LOCALAPPDATA "Programs\Python\Python$tag")
    }
    $cands += "C:\Program Files\Python312"
    $cands += (Join-Path $env:LOCALAPPDATA "Programs\Python\Python312")
    $cands += "C:\Program Files\Python311"
    $cands += (Join-Path $env:LOCALAPPDATA "Programs\Python\Python311")
    $cands += "C:\Program Files\Python310"
    $cands += (Join-Path $env:LOCALAPPDATA "Programs\Python\Python310")
    foreach ($p in $cands) {
        if ($p -and (Test-Path -LiteralPath (Join-Path $p "python.exe"))) { return $p }
    }

    # py 启动器（装了 Python 一般都有）
    $py = Get-Command py -ErrorAction SilentlyContinue
    if ($py) {
        $argVer = if ($wantVer) { "-$wantVer" } else { "-3" }
        try {
            $out = & $py.Source $argVer -c "import sys;print(sys.base_prefix)" 2>$null
            if ($out) {
                $p = ($out | Select-Object -Last 1)
                if ($p -and (Test-Path -LiteralPath (Join-Path $p "python.exe"))) { return $p }
            }
        } catch { }
    }

    # 最后才用 PATH 里的 python，并跳过沙盒/商店别名这些“临时解释器”
    foreach ($n in @("python", "python3")) {
        $exe = Get-Command $n -ErrorAction SilentlyContinue
        if (-not $exe) { continue }
        if ($exe.Source -match 'sandbox|\\Temp\\|WindowsApps') { continue }
        try {
            $out = & $exe.Source -c "import sys;print(sys.base_prefix)" 2>$null
            if ($out) {
                $p = ($out | Select-Object -Last 1)
                if ($p -and (Test-Path -LiteralPath (Join-Path $p "python.exe"))) { return $p }
            }
        } catch { }
    }
    return $null
}

function Get-VenvVer($vpy) {
    # venv 自己的 python 现在跑的是哪个版本；跑不起来返回 $null
    if (-not (Test-Path -LiteralPath $vpy)) { return $null }
    try {
        $o = & $vpy -c "import sys;print('%d.%d'%sys.version_info[:2])" 2>$null
        if ($LASTEXITCODE -eq 0 -and $o) {
            $v = ($o | Select-Object -Last 1)
            if ($v -match '^\d+\.\d+$') { return $v }
        }
    } catch { }
    return $null
}

function Get-DepVer($venv) {
    # 依赖当初是给哪个版本装的：看 site-packages 里编译扩展的 ABI 标签（如 cp312）
    try {
        $pyds = Get-ChildItem -LiteralPath (Join-Path $venv "Lib\site-packages") -Recurse -Filter *.pyd -ErrorAction SilentlyContinue | Select-Object -First 40
        foreach ($f in $pyds) {
            if ($f.Name -match 'cp3(\d)(\d)') { return "3.$($Matches[1])$($Matches[2])" }
        }
    } catch { }
    return $null
}

function Get-CfgVersion($venv) {
    try {
        $t = Get-Content -LiteralPath (Join-Path $venv "pyvenv.cfg") -Raw
        if ($t -match 'version\s*=\s*(\d+\.\d+)') { return $Matches[1] }
    } catch { }
    return $null
}

function Write-Cfg($venv, $base, $ver) {
    $exe = Join-Path $base "python.exe"
    $txt = "home = $base`ninclude-system-site-packages = false`nversion = $ver`nexecutable = $exe`ncommand = $exe -m venv $venv`n"
    # 必须无 BOM：带 BOM 时 Python 读第一行会带上 \ufeff，home 就取不到了
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText((Join-Path $venv "pyvenv.cfg"), $txt, $enc)
}

function Repair-Venv($venv) {
    # 换电脑后基础 Python 路径变了：只改 pyvenv.cfg 的 home，就能沿用已装好的依赖，不必重装 200MB。
    # 判断依据不是“venv 能不能跑”，而是“跑起来的是不是当初装依赖那个版本”——
    # 版本不对时 python 能跑，但 cp312 的二进制包全废，import 必炸。
    $vpy = Join-Path $venv "Scripts\python.exe"
    if (-not (Test-Path -LiteralPath $vpy)) { return $false }
    $depVer = Get-DepVer $venv
    $curVer = Get-VenvVer $vpy
    if ($curVer -and (-not $depVer -or $curVer -eq $depVer)) { return $true }

    $want = if ($depVer) { $depVer } else { Get-CfgVersion $venv }
    $base = Find-PyBase $want
    if (-not $base) { return $false }
    $ver = $null
    try { $ver = (& (Join-Path $base "python.exe") -c "import sys;print('%d.%d.%d'%sys.version_info[:3])" 2>$null) } catch { }
    if (-not $ver) { $ver = if ($want) { "$want.0" } else { "3.12.0" } }
    if ($want -and $ver -notlike "$want*") {
        Write-Host "本机只有 Python $ver，原环境依赖是按 $want 装的，下面会重装依赖。" -ForegroundColor Yellow
    }
    try {
        Copy-Item -LiteralPath (Join-Path $venv "pyvenv.cfg") -Destination (Join-Path $venv "pyvenv.cfg.bak") -Force -ErrorAction SilentlyContinue
        Write-Cfg $venv $base $ver
        Write-Host "虚拟环境原来指向的基础 Python 不可用，已改指本机：$base（$ver）" -ForegroundColor Yellow
    } catch { }
    return [bool](Get-VenvVer $vpy)
}

# 1) 找现成 venv：本目录 -> 开发目录 build\local-ai\.venv
$venv = Join-Path $PSScriptRoot ".venv"
if (-not (Test-Path (Join-Path $venv "Scripts\python.exe"))) {
    $alt = Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) "build\local-ai\.venv"
    if (Test-Path (Join-Path $alt "Scripts\python.exe")) {
        Write-Host "复用已有虚拟环境：$alt" -ForegroundColor Cyan
        $venv = $alt
    }
}

# 2) 能跑就复用；跑不动先修；修不好再用本机 Python 重建
$ok = Repair-Venv $venv
if (-not $ok) {
    $base = Find-PyBase $null
    if (-not $base) { throw "没找到 Python（3.10 及以上）。请先安装 Python，安装时勾选 Add to PATH。" }
    Write-Host "创建虚拟环境：$venv" -ForegroundColor Cyan
    & (Join-Path $base "python.exe") -m venv $venv
    if (-not (Get-VenvVer (Join-Path $venv "Scripts\python.exe"))) { throw "虚拟环境创建失败：$venv" }
}

$vpy = Join-Path $venv "Scripts\python.exe"
& $vpy -c "import faster_whisper, flask, numpy" 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "安装依赖（约 200MB，只需一次）…" -ForegroundColor Cyan
    & $vpy -m pip install --upgrade pip | Out-Null
    & $vpy -m pip install faster-whisper flask numpy
    if ($LASTEXITCODE -ne 0) { throw "依赖安装失败。可先设 HF_ENDPOINT=https://hf-mirror.com 再运行一次。" }
}

Write-Host ""
Write-Host "识别服务启动中，播放器里这样填：" -ForegroundColor Green
Write-Host "  识别接口地址  http://127.0.0.1:$Port/v1"
Write-Host "  翻译接口地址  http://127.0.0.1:11434/v1   （Ollama）"
Write-Host "  然后点「检测可用模型」->「测试接口」" -ForegroundColor Green
Write-Host ""

$log = Join-Path $PSScriptRoot "asr.log"
if ($Foreground) {
    & $vpy (Join-Path $PSScriptRoot "asr_server.py")
} else {
    # 播放器点开字幕会调用本脚本：后台静默启动后立即返回，不占着窗口
    Start-Process -FilePath $vpy `
        -ArgumentList ('"' + (Join-Path $PSScriptRoot "asr_server.py") + '"') `
        -WorkingDirectory $PSScriptRoot -WindowStyle Hidden `
        -RedirectStandardOutput $log -RedirectStandardError "$log.err" | Out-Null
    Write-Host "已在后台启动识别服务（日志：$log）。首次要等模型加载完成，约 30-60 秒。" -ForegroundColor Green
}
exit 0