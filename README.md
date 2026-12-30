# 电视直播播放器（TV Live Player）

一个**只做播放、不做源**的电视直播播放器：导入你自己的直播源清单（M3U / TXT / JSON），Windows 桌面端（exe）和安卓电视/手机端（APK）共用同一套 HTML + JS 前端。内置 AI 实时字幕（本地 faster-whisper 识别 + 多语种翻译）、频道失效检测、空画面识别、HTTP 取流代理等能力。

- Windows：单文件 exe（自带 WebView2 引导，无需安装），分**标准版**与**兼容版**两个包
- 安卓：APK，支持手机 / 电视盒子（LAUNCHER + LEANBACK_LAUNCHER 双入口），同样分**标准版**与**兼容版**（老车机/老电视用）
- 不自带任何频道源，不提供、不分发任何直播地址

## 下载

到 [Releases](https://github.com/tenlon-m/TV-Live/releases) 下载：

| 文件 | 说明 |
|---|---|
| `TVLivePlayer-Windows-x64-5.15.exe` | **标准版**，Windows 10/11 x64，双击即用（需 WebView2 ≥ 55，Win10/11 默认满足） |
| `TVLivePlayer-Windows-x64-lite-5.15.exe` | **兼容版**，老系统 / 老 WebView2 用，页面已降级为 ES5 + polyfill |
| `TVLivePlayer-Android-5.15.apk` | **标准版**，安卓手机 / 电视盒（需系统 WebView ≥ 55），覆盖安装即可升级，频道数据保留 |
| `TVLivePlayer-Android-lite-5.15.apk` | **兼容版**，老车机 / 老电视（WebView ≥ 40 即可），包名 `com.local.tvplayer.lite`，可与标准版同机共存 |
| `tv-live-player-single.html` | 单文件网页版（标准版），浏览器直接打开 |
| `tv-live-player-single-lite.html` | 单文件网页版（兼容版），老浏览器用 |

> 附件用英文名是因为 GitHub 会把中文文件名规范化，导致直链和程序里的自动更新匹配不上。
> **选哪个**：设备是近几年的 Windows / 安卓 8 以上或已更新 WebView，装标准版；车机、老电视、开机提示「WebView 版本过旧」的，装兼容版。兼容版文件名带 `lite`，程序自动更新时只会挑自己那一份，不会把两个版本装混。

## 版本与更新

程序左上角标题后显示当前版本与变体（如 `v5.15 标准版` / `v5.15 兼容版`）。导入频道源弹窗里有「检测更新」按钮，点击后会查询本仓库的最新 Release：

- 有新版本 → 显示版本说明，Windows 端直接下载新 exe 并替换重启；安卓端下载新 APK 并拉起系统安装器
- 已是最新 → 提示当前版本
- 无网络 / 查询失败 → 只提示失败原因，不影响播放
- **两个变体各更新各的**：标准版只挑不带 `lite` 的附件，兼容版只挑带 `lite` 的附件；没有对应附件时明确提示「该版本没有提供〈变体〉的安装包」，绝不装错。宿主侧还有第二道闸：Windows `DownloadUpdate`、安卓 `TvBridge.downloadApk` 都会再核对文件名与自身变体一致，不一致直接拒绝。

版本号规则：`主版本.次版本`（如 `5.15`），对应 Release tag `v5.15`。安卓 `versionName` 与 Release tag 一致、`versionCode` 单调递增。四处必须同步：`assets/tv-ui.js` 的 `APP_VERSION`、`build/windows/Program.cs` 的 `AppVersion`、`build/windows/TvPlayerWin.csproj` 的 `<Version>`、`build/android/app/build.gradle` 的 `versionName`；变体由 HTML 的 `<meta name="tv-variant">` 决定（`std` / `lite`），构建时自动写入，不用手改。

## 电视 / 遥控器焦点

焦点对象只有五块，按屏幕位置从上到下连成一条环：**顶栏**（导入频道源 / 电视模式）→ **侧栏面板头**（搜索框 / 频道类别按钮）→ **频道列表** → **播放画面** → **播控栏**。方向键只做一件事：往那个方向走一格。

| 当前位置 | ← | → | ↑ | ↓ |
|---|---|---|---|---|
| **播放画面**（默认焦点） | 快退 15s | 快进 30s | 顶栏 | 播控栏 |
| 频道列表 | 面板头 | 画面 | 上一行（首行再 ↑ 到面板头） | 下一行（末行再 ↓ 到播控栏） |
| 播控栏 | 左一个按钮 | 右一个按钮 | 画面 | 停住 |
| 顶栏 | 左一个按钮 | 右一个按钮 | 停住 | 面板头 |
| 面板头 | 左一个 | 右一个 | 顶栏 | 频道列表 |

- **音量不用方向键**：直接按遥控器自带的音量键（安卓端按键透传给系统）；音量滑块不占方向键路径，免得焦点卡在滑块上。
- **画面里 ←→ 是快退/快进**，不会把焦点卡死：如果这个直播源没有时移窗口，←→ 自动退回频道列表（并提示「该直播源未提供时移窗口」）。
- **电视模式下焦点到频道行即换台**，换台后焦点停在新频道那一行不丢；到列表首行再按 ↑ 就跳出列表。
- 画面获得焦点时四周有蓝色描边；点一下画面也会把焦点放到画面上（鼠标用户同样适用）。
- **OK 键**：在按钮上=点击它；在画面上=播放/暂停；长按 OK=全屏切换。
- 弹出的窗口（导入、类别、字幕设置）有焦点陷阱：方向键只在窗口内走，←→ 在同一排按钮/页签里横走，↑↓ 换排并在到顶到底时环回，返回键逐层关闭。安卓遥控器把按键转发到 `document.body` 的场景也走同一套逻辑。
- **全屏时只有画面和左上「AI字幕」按钮可聚焦**：顶栏与播控栏在全屏下是 `visibility:hidden`，不会被焦点选中，焦点也不会掉进看不见的按钮里；返回键先退全屏。
- 其它键：上下曲键 = 换台，0-9 = 直接选台，菜单键 / 右键菜单 = 导入频道源，返回键 = 逐层关闭（弹窗 → 欢迎层 → 全屏 → 错误提示）。
- 弹出的窗口（导入、类别、字幕设置）有焦点陷阱：方向键只在窗口内走，←→ 在同一排按钮/页签里横走，返回键逐层关闭。安卓遥控器把按键转发到 `document.body` 的场景也走同一套逻辑。

## 安卓端兼容性

- 安装门槛 `minSdk 21`（Android 5.0+），覆盖安装即可升级、频道数据保留。
- 两个包的门槛不同：
  - **标准版**：系统 WebView（Chrome 内核）≥ 55。低了启动会弹「WebView 过旧，建议改用兼容版」；动画与排版也用新版 CSS（Grid / flex gap / CSS 变量），效果好。
  - **兼容版**（`-lite`）：≥ 40 即可跑。前端用 Babel 转成纯 ES5，带 core-js + regenerator + `AbortController` 兜底、`css-vars-ponyfill` 补 CSS 变量、`compat.css` 把 Grid 换 flex、`min()/clamp()` 换定宽。安卓 6.0 出厂 WebView 44、安卓 5 WebView 最高 87，两者都够。
  - 升级 WebView 的办法（车机 / 老电视）：先在应用商店更新「Android System WebView」；没有商店就用本仓库的兼容版安装包，不必动系统。
- Android 7 以下的系统证书库不认 Let's Encrypt（ISRG Root X1），https 源会握手失败；这类判「无法判定」，不会被「清理失效」误删，http 源不受影响。
- 源校验与 Windows 端共用同一套规则（HEAD 优先、禁 HEAD 退 GET 读首块、UA 相同），因此同一份清单在两端结论一致。

## 目录说明

```
assets/                       前端源码（9 个 JS 模块，改这里）
build/windows/                Windows 宿主（C# / WPF + WebView2）
  └ wwwroot/                  HTML 唯一源 + 打包用的 JS 副本（标准版）
  └ wwwroot-lite/             兼容版站点（由 make-lite.cjs 生成，勿手改）
build/android/                安卓工程（Java + WebView）
  └ app/src/main/assets/www/  标准版前端
  └ app/src/lite/assets/www/  兼容版前端（由 make-lite.cjs 生成）
build/make-lite.cjs          兼容版生成器：Babel 转 ES5 + 注入 polyfill/compat.css
build/check-es5.cjs          acorn 校验产物是否纯 ES5
build/compat-tools/          兼容版构建依赖（@babel/core 等）
build/local-ai/               本地语音识别服务（Python + faster-whisper）
build/*.cjs *.ps1             构建 / 联调 / 验证脚本
dist/使用说明与二次开发.md      完整使用与二次开发文档
history/MANIFEST.md           版本交付记录
icon-src/                     图标源文件与生成脚本
```

## 构建

前置：.NET 8 SDK、JDK 17、Android SDK（build-tools 34）、Node（单文件打包 + 兼容版转译）。

```powershell
# 前端改完先同步到两端（HTML 唯一源在工程根）
build\sync-assets.ps1

# Windows 标准版 / 兼容版
dotnet publish build\windows\TvPlayerWin.csproj -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o dist\windows
dotnet publish build\windows\TvPlayerWin.csproj -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:LiteVariant=true -o dist\windows-lite

# 兼容版前端（要在 publish 之前跑，publish 会把 wwwroot-lite 一起嵌进去）
node build\make-lite.cjs
node build\check-es5.cjs build\compat-tools build\lite-assets

# 安卓：标准版 + 兼容版两个 flavor（构建路径不能含中文）
gradle -p <英文路径的工程副本> assembleStdRelease assembleLiteRelease
#   → app\build\outputs\apk\std\release\app-std-release.apk
#   → app\build\outputs\apk\lite\release\app-lite-release.apk

# 单文件网页版（两个变体各一份）
node build\inline-singlefile.cjs build\windows\wwwroot\tv-live-player.html dist\tv-live-player-single.html
node build\inline-singlefile.cjs build\windows\wwwroot-lite\tv-live-player.html dist\tv-live-player-single-lite.html
```

安卓签名密钥不进仓库（`build/android/keystore/` 已忽略），自行用 `keytool` 生成并配置 `signingConfigs` 即可。

## 发布新版本（含附件）

exe 约 141 MB，超过 GitHub 单文件 100 MB 限制，所以仓库只放源码 + 文档，二进制走 Release 附件：

```powershell
# 1) 改四处版本号（前端/Program.cs/csproj/build.gradle）+ bump HTML 里的 ?v=N，重建 exe ×2 / apk ×2 / 单文件版 ×2
# 2) 建 Release（tag 形如 v5.15），上传六个附件——文件名必须带变体后缀，程序靠它挑包：
#    - Windows 标准版：TVLivePlayer-Windows-x64-5.15.exe
#    - Windows 兼容版：TVLivePlayer-Windows-x64-lite-5.15.exe
#    - 安卓   标准版：TVLivePlayer-Android-5.15.apk
#    - 安卓   兼容版：TVLivePlayer-Android-lite-5.15.apk
#    - 网页   标准版：tv-live-player-single.html
#    - 网页   兼容版：tv-live-player-single-lite.html
build\upload-release.ps1 -ReleaseId <id> -Paths dist\release\*
```

`build\upload-release.ps1` 用 `HttpClient` 流式上传（141 MB 约 1–2 分钟）。**必须用 PowerShell 7（pwsh）执行**，Windows PowerShell 5.1 解析这个 UTF-8 无 BOM 脚本会报 `Unexpected token`。

## 说明

- 前端资源改动后先改工程根 `tv-live-player.html` 与 `assets/`，再跑 `build\sync-assets.ps1` 铺到 `build/windows/wwwroot` 与 `build/android/app/src/main/assets/www`；兼容版两份（`wwwroot-lite`、`src/lite/assets/www`）由 `make-lite.cjs` 从同一份源转译，别手改。改完统一升 `?v=N`，否则 WebView 会吃旧缓存。
- 本地 AI 字幕需要 Python 3.12 + `faster-whisper`，`build/local-ai/start-asr.ps1` 会自动修虚拟环境并拉起 `127.0.0.1:8000` 服务；没装也能正常看台，只是没有字幕。
- 本项目不提供任何直播源，导入的源可用性与合法性由使用者自行负责。
- 本地 AI 字幕需要 Python 3.12 + `faster-whisper`，`build/local-ai/start-asr.ps1` 会自动修虚拟环境并拉起 `127.0.0.1:8000` 服务；没装也能正常看台，只是没有字幕。
- 本项目不提供任何直播源，导入的源可用性与合法性由使用者自行负责。