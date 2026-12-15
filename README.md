# 电视直播播放器（TV Live Player）

一个**只做播放、不做源**的电视直播播放器：导入你自己的直播源清单（M3U / TXT / JSON），Windows 桌面端（exe）和安卓电视/手机端（APK）共用同一套 HTML + JS 前端。内置 AI 实时字幕（本地 faster-whisper 识别 + 多语种翻译）、频道失效检测、空画面识别、HTTP 取流代理等能力。

- Windows：单文件 exe（自带 WebView2 引导，无需安装）
- 安卓：APK，支持手机 / 电视盒子（LAUNCHER + LEANBACK_LAUNCHER 双入口）
- 不自带任何频道源，不提供、不分发任何直播地址

## 下载

到 [Releases](https://github.com/tenlon-m/TV-Live/releases) 下载：

| 文件 | 说明 |
|---|---|
| `电视直播播放器.exe` | Windows 10/11 x64，双击即用 |
| `电视直播播放器-TV.apk` | 安卓（手机 / 电视盒），覆盖安装即可升级，频道数据保留 |
| `tv-live-player-single.html` | 单文件网页版，浏览器直接打开 |

## 版本与更新

程序左下角标题后显示当前版本号。导入频道源弹窗里有「检测更新」按钮，点击后会查询本仓库的最新 Release：

- 有新版本 → 显示版本说明，Windows 端直接下载新 exe 并替换重启；安卓端下载新 APK 并拉起系统安装器
- 已是最新 → 提示当前版本
- 无网络 / 查询失败 → 只提示失败原因，不影响播放

版本号规则：`主版本.次版本`（如 `5.11`），对应 Release tag `v5.11`。安卓 `versionCode` 与 `versionName` 同步递增。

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

## 说明

- 前端资源改动后需同步四份副本（`assets/`、`build/windows/wwwroot/assets/`、`build/android/app/src/main/assets/www/assets/`）并统一升 `?v=N`，否则 WebView 会吃旧缓存。
- 本地 AI 字幕需要 Python 3.12 + `faster-whisper`，`build/local-ai/start-asr.ps1` 会自动修虚拟环境并拉起 `127.0.0.1:8000` 服务；没装也能正常看台，只是没有字幕。
- 本项目不提供任何直播源，导入的源可用性与合法性由使用者自行负责。