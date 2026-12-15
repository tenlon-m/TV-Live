# 一次性搭好安卓构建工具链（JDK17 + Android SDK + Gradle），全部解压到 D:\Android
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = 'D:\Android'
New-Item -ItemType Directory -Force -Path $root, "$root\dl" | Out-Null

function Get-Zip($url, $out) {
    if (Test-Path $out) { Write-Output "已存在 $out"; return }
    Write-Output "下载 $url"
    & curl.exe -L --fail --retry 3 --max-time 3000 -o $out $url
    if ($LASTEXITCODE -ne 0) { throw "下载失败：$url" }
    Write-Output ("  完成 " + [math]::Round((Get-Item $out).Length / 1MB, 1) + " MB")
}

# 1) JDK 17
$jdkZip = "$root\dl\jdk17.zip"
Get-Zip 'https://mirrors.tuna.tsinghua.edu.cn/Adoptium/17/jdk/x64/windows/OpenJDK17U-jdk_x64_windows_hotspot_17.0.21.1_2.zip' $jdkZip
if (-not (Test-Path "$root\jdk")) {
    Expand-Archive -LiteralPath $jdkZip -DestinationPath "$root\tmp-jdk" -Force
    $inner = Get-ChildItem "$root\tmp-jdk" -Directory | Select-Object -First 1
    Move-Item $inner.FullName "$root\jdk"
    Remove-Item "$root\tmp-jdk" -Recurse -Force
}
Write-Output "JDK: $root\jdk"

# 2) Android cmdline-tools
$cmdZip = "$root\dl\cmdline-tools.zip"
Get-Zip 'https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip' $cmdZip
if (-not (Test-Path "$root\sdk\cmdline-tools\latest")) {
    New-Item -ItemType Directory -Force -Path "$root\sdk\cmdline-tools" | Out-Null
    Expand-Archive -LiteralPath $cmdZip -DestinationPath "$root\tmp-cmd" -Force
    Move-Item "$root\tmp-cmd\cmdline-tools" "$root\sdk\cmdline-tools\latest"
    Remove-Item "$root\tmp-cmd" -Recurse -Force -ErrorAction SilentlyContinue
}

# 3) Gradle
$gZip = "$root\dl\gradle-8.7-bin.zip"
Get-Zip 'https://services.gradle.org/distributions/gradle-8.7-bin.zip' $gZip
if (-not (Test-Path "$root\gradle-8.7")) {
    Expand-Archive -LiteralPath $gZip -DestinationPath $root -Force
}
Write-Output "Gradle: $root\gradle-8.7"

Write-Output '--- 安装 SDK 组件 ---'
$env:JAVA_HOME = "$root\jdk"
$env:ANDROID_HOME = "$root\sdk"
$env:ANDROID_SDK_ROOT = "$root\sdk"
$sdkm = "$root\sdk\cmdline-tools\latest\bin\sdkmanager.bat"
& $sdkm --version
'y' * 20 | & $sdkm --licenses | Out-Null
& $sdkm --install 'platform-tools' 'platforms;android-34' 'build-tools;34.0.0'
Write-Output '--- SDK 内容 ---'
Get-ChildItem "$root\sdk" | Select-Object Name
Get-ChildItem "$root\sdk\platforms" -ErrorAction SilentlyContinue | Select-Object Name
Get-ChildItem "$root\sdk\build-tools" -ErrorAction SilentlyContinue | Select-Object Name