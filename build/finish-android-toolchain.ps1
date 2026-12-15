# 接管安卓工具链：Gradle + SDK 组件（JDK 已就绪）
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$root = 'D:\Android'
New-Item -ItemType Directory -Force -Path "$root\dl" | Out-Null

$gZip = "$root\dl\gradle-8.7-bin.zip"
if (-not (Test-Path "$root\gradle-8.7")) {
    Write-Output '下载 gradle（腾讯镜像）'
    & curl.exe -L --fail --max-time 900 -o $gZip 'https://mirrors.cloud.tencent.com/gradle/gradle-8.7-bin.zip'
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $gZip)) { Write-Output '腾讯镜像失败，换官方'; & curl.exe -L --fail --max-time 900 -o $gZip 'https://services.gradle.org/distributions/gradle-8.7-bin.zip' }
    Write-Output ("  gradle 下载完成 " + [math]::Round((Get-Item $gZip).Length / 1MB, 1) + ' MB')
    Expand-Archive -LiteralPath $gZip -DestinationPath $root -Force
}
Write-Output "Gradle: $(Test-Path "$root\gradle-8.7\bin\gradle.bat")"

$env:JAVA_HOME = "$root\jdk"
$env:ANDROID_HOME = "$root\sdk"
$env:ANDROID_SDK_ROOT = "$root\sdk"
$sdkm = "$root\sdk\cmdline-tools\latest\bin\sdkmanager.bat"
if (-not (Test-Path $sdkm)) { Write-Output "sdkmanager 缺失：$sdkm"; exit 1 }
Write-Output '--- 接受许可 ---'
$y = ("y`n" * 30)
$y | & $sdkm --licenses 2>&1 | Select-Object -Last 3
Write-Output '--- 安装 SDK 组件 ---'
& $sdkm --install 'platform-tools' 'platforms;android-34' 'build-tools;34.0.0' 2>&1 | Select-Object -Last 8
Write-Output '--- 结果 ---'
Get-ChildItem "$root\sdk" | Select-Object -ExpandProperty Name
"platforms: " + ((Get-ChildItem "$root\sdk\platforms" -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name) -join ',')
"build-tools: " + ((Get-ChildItem "$root\sdk\build-tools" -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name) -join ',')
Write-Output 'DONE'