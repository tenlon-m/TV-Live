# 电视直播播放器（TV Live Player）

一个**只做播放、不做源**的电视直播播放器：导入你自己的直播源清单（M3U / TXT / JSON），Windows 桌面端（exe）和安卓电视/手机端（APK）共用同一套 HTML + JS 前端。内置 AI 实时字幕（本地 faster-whisper 识别 + 多语种翻译）、频道失效检测、空画面识别、HTTP 取流代理等能力。

- Windows：单文件 exe（自带 WebView2 引导，无需安装）
- 安卓：APK，支持手机 / 电视盒子（LAUNCHER + LEANBACK_LAUNCHER 双入口）
- 不自带任何频道源，不提供、不分发任何直播地址

## 下载

到 [Releases](https://github.com/tenlon-m/TV-Live/releases) 下载：

| 文件 | 说明 |
|---|---|
| `TVLivePlayer-Windows-x64-5.13.exe` | Windows 10/11 x64，双击即用 |
| `TVLivePlayer-Android-5.13.apk` | 安卓（手机 / 电视盒），覆盖安装即可升级，频道数据保留 |
| `tv-live-player-single.html` | 单文件网页版，浏览器直接打开 |

> 附件用英文名是因为 GitHub 会把中文文件名规范化，导致直链和程序里的自动更新匹配不上。

## 版本与更新

程序左上角标题后显示当前版本号（如 `v5.13`）。导入频道源弹窗里有「检测更新」按钮，点击后会查询本仓库的最新 Release：

- 有新版本 → 显示版本说明，Windows 端直接下载新 exe 并替换重启；安卓端下载新 APK 并拉起系统安装器
- 已是最新 → 提示当前版本
- 无网络 / 查询失败 → 只提示失败原因，不影响播放

版本号规则：`主版本.次版本`（如 `5.13`），对应 Release tag `v5.13`。安卓 `versionName` 与 Release tag 一致、`versionCode` 单调递增。三处必须同步：`assets/tv-ui.js` 的 `APP_VERSION`、`build/windows/Program.cs` 的 `AppVersion`、`build/android/app/build.gradle` 的 `versionName`。

## 安卓端兼容性

- 安装门槛 `minSdk 21`（Android 5.0+），覆盖安装即可升级、频道数据保留。
- 真正的门槛是系统 WebView：核心脚本用了 `async/await`（需 Chrome 55+），CSS flex `gap` 需 84+（低了只是排版挤）。Android 6.0 出厂是 Chrome 44，会白屏——到应用商店更新「Android System WebView」或 Chrome 即可，不用换安装包；v5.13 起启动时会检测并在低于 55 时弹提示。
- Android 7 以下的系统证书库不认 Let's Encrypt（ISRG Root X1），https 源会握手失败；这类判「无法判定」，不会被「清理失效」误删，http 源不受影响。
- 源校验与 Windows 端共用同一套规则（HEAD 优先、禁 HEAD 退 GET 读首块、UA 相同），因此同一份清单在两端结论一致。
## 目录说明

```
assets/                       前端源码（9 个 JS 模块，改这里）
build/windows/                Windows 宿主（C# / WPF + WebView2）
  └ wwwroot/                  HTML 唯一源 + 打包用的 JS 副本
build/android/                安卓工程（Java + WebView）
build/local-ai/               本地语音识别服务（Python + faster-whisper）
build/*.cjs *.ps1             构建 / 联调 / 验证脚本
dist/使用说明与二次开发.md      完整使用与二次开发文档
history/MANIFEST.md           版本交付记录
icon-src/                     图标源文件与生成脚本
```

## 构建

前置：.NET 8 SDK、JDK 17、Android SDK（build-tools 34）、Node（仅用于单文件打包）。

```powershell
# Windows：发布单文件 exe 到 dist\windows
dotnet publish build\windows\TvPlayerWin.csproj -c Release -r win-x64 `
  --self-contained true -p:PublishSingleFile=true `
  -p:IncludeNativeLibrariesForSelfExtract=true -o dist\windows

# 安卓：把 wwwroot 同步进 assets\www 后打包
robocopy build\windows\wwwroot build\android\app\src\main\assets\www /MIR
gradle -p build\android assembleRelease

# 单文件网页版
node build\inline-singlefile.cjs build\windows\wwwroot\tv-live-player.html dist\tv-live-player-single.html
```

安卓签名密钥不进仓库（`build/android/keystore/` 已忽略），自行用 `keytool` 生成并配置 `signingConfigs` 即可。

## 发布新版本（含附件）

exe 约 141 MB，超过 GitHub 单文件 100 MB 限制，所以仓库只放源码 + 文档，二进制走 Release 附件：

```powershell
# 1) 改三处版本号 + bump HTML 里的 ?v=N，重建 exe / apk / 单文件版
# 2) 建 Release（tag 形如 v5.13），上传三个附件
#    - Windows：TVLivePlayer-Windows-x64-5.13.exe
#    - 安卓：  TVLivePlayer-Android-5.13.apk
#    - 网页：  tv-live-player-single.html
build\upload-release.ps1 -ReleaseId <id> -Paths dist\windows\电视直播播放器.exe,dist\android\tvplayer.apk,dist\tv-live-player-single.html
```

`build\upload-release.ps1` 用 `HttpClient` 流式上传（141 MB 约 1–2 分钟）。**必须用 PowerShell 7（pwsh）执行**，Windows PowerShell 5.1 解析这个 UTF-8 无 BOM 脚本会报 `Unexpected token`。

## 说明

- 前端资源改动后需同步四份副本（`assets/`、`build/windows/wwwroot/assets/`、`build/android/app/src/main/assets/www/assets/`）并统一升 `?v=N`，否则 WebView 会吃旧缓存。
- 本地 AI 字幕需要 Python 3.12 + `faster-whisper`，`build/local-ai/start-asr.ps1` 会自动修虚拟环境并拉起 `127.0.0.1:8000` 服务；没装也能正常看台，只是没有字幕。
- 本项目不提供任何直播源，导入的源可用性与合法性由使用者自行负责。