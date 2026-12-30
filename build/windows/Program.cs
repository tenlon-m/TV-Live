using System;
using System.IO;
using System.Drawing;
using System.Collections.Generic;
using System.Net.Http;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;

namespace TvPlayer
{
    /// 电视直播播放器 —— Windows 桌面宿主。
    /// 界面与播放逻辑全部复用同一套 Web 核心（wwwroot），本类只负责：
    ///   1. 承载窗口、全屏、遥控器媒体键
    ///   2. 向页面注入 window.NativeHost，提供原生文件对话框、原生网络拉取、硬件解码接管等能力
    ///   3. 把频道数据持久化到本机用户目录
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            try
            {
                Application.Run(new MainForm());
            }
            catch (Exception ex)
            {
                MessageBox.Show("启动失败：" + ex.Message + "\n\n" + ex.GetType().Name,
                    "电视直播播放器", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }

    public sealed class MainForm : Form
    {
        /// 程序版本：与页面里的 APP_VERSION、安卓 versionName、GitHub Release tag 三处保持一致
        private const string AppVersion = "5.14";

        /// 安装包变体：std = 标准版（现代 WebView，ES2017 前端）；lite = 兼容版（ES5 + polyfill，老 WebView）
        /// 由 csproj 的 LiteVariant 属性注入 LITE 符号，两个 exe 各认自己的 Release 附件，互不串装。
#if LITE
        private const string AppVariant = "lite";
        private const string VariantLabel = "兼容版";
#else
        private const string AppVariant = "std";
        private const string VariantLabel = "标准版";
#endif

        private readonly WebView2 _web = new WebView2();
        private readonly string _wwwRoot;
        private readonly string _entryHtml;
        private readonly string _userData;
        private bool _isFullscreen;
        private FormWindowState _prevWindow = FormWindowState.Maximized;
        private Rectangle _prevBounds;                 // 进全屏前的还原矩形（退出全屏要精确回去）
        private readonly string _winStateFile = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "TvPlayerWin", "window.json");

        public MainForm()
        {
            Text = "电视直播播放器" + (AppVariant == "lite" ? "  兼容版" : "");
            StartPosition = FormStartPosition.CenterScreen;
            Size = new System.Drawing.Size(1280, 760);
            MinimumSize = new System.Drawing.Size(480, 320);   // 允许缩小成小窗口播放（原 680x460 拖不到更小）
            WindowState = FormWindowState.Maximized;
            LoadWindowState();                                  // 有上次的窗口记录就覆盖上面的默认值
            BackColor = System.Drawing.Color.FromArgb(8, 13, 26);
            // 窗口图标（标题栏/任务栏/Alt-Tab）取 exe 内嵌图标（与文件图标一致，由 app.ico 编译进资源）
            try { Icon = System.Drawing.Icon.ExtractAssociatedIcon(System.Windows.Forms.Application.ExecutablePath); } catch { }

            _wwwRoot = ResolveWebRoot(out _entryHtml);
            _userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "TvPlayerWin", "WebView2");
            Directory.CreateDirectory(_userData);

            _web.Dock = DockStyle.Fill;
            _web.DefaultBackgroundColor = System.Drawing.Color.FromArgb(8, 13, 26);
            Controls.Add(_web);

            _web.CoreWebView2InitializationCompleted += OnCoreInitCompleted;
            _web.NavigationCompleted += OnNavigationCompleted;
            KeyPreview = true;
            KeyDown += OnFormKeyDown;
            Shown += async (_, __) => await InitWebView();
        }

        /// <summary>还原上次退出时的窗口大小/位置/是否最大化；记录不可用（换屏、拔显示器、文件损坏）就保持默认。</summary>
        private void LoadWindowState()
        {
            try
            {
                if (!File.Exists(_winStateFile)) return;
                var jo = System.Text.Json.JsonDocument.Parse(File.ReadAllText(_winStateFile)).RootElement;
                if (!jo.TryGetProperty("x", out var jx) || !jo.TryGetProperty("w", out var jw)) return;
                int x = jx.GetInt32(), y = jo.GetProperty("y").GetInt32();
                int w = jw.GetInt32(), h = jo.GetProperty("h").GetInt32();
                if (w < MinimumSize.Width || h < MinimumSize.Height) return;
                var r = new Rectangle(x, y, w, h);

                // 至少要在某块屏幕的工作区里露出 200x120，否则（换显示器、分辨率变了）回落到居中
                var visible = false;
                foreach (var sc in Screen.AllScreens)
                {
                    var inter = Rectangle.Intersect(sc.WorkingArea, r);
                    if (inter.Width >= 200 && inter.Height >= 120) { visible = true; break; }
                }
                if (!visible) return;

                StartPosition = FormStartPosition.Manual;
                Bounds = r;
                var max = jo.TryGetProperty("max", out var jm) && jm.ValueKind == System.Text.Json.JsonValueKind.True;
                WindowState = max ? FormWindowState.Maximized : FormWindowState.Normal;
            }
            catch { }
        }

        /// <summary>退出时记下窗口状态。最大化用 RestoreBounds，全屏用进全屏前的矩形，存的是"还原后"的尺寸。</summary>
        private void SaveWindowState()
        {
            try
            {
                Rectangle b;
                bool max;
                if (_isFullscreen)
                {
                    b = _prevBounds;
                    max = _prevWindow == FormWindowState.Maximized;
                }
                else if (WindowState == FormWindowState.Normal)
                {
                    b = Bounds;
                    max = false;
                }
                else
                {
                    b = RestoreBounds;
                    max = WindowState == FormWindowState.Maximized;
                }
                if (b.Width < MinimumSize.Width || b.Height < MinimumSize.Height) return;
                Directory.CreateDirectory(Path.GetDirectoryName(_winStateFile));
                File.WriteAllText(_winStateFile,
                    "{\"x\":" + b.X + ",\"y\":" + b.Y + ",\"w\":" + b.Width + ",\"h\":" + b.Height +
                    ",\"max\":" + (max ? "true" : "false") + "}");
            }
            catch { }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            SaveWindowState();
            base.OnFormClosing(e);
        }

        /// <summary>优先使用与 exe 同级的 wwwroot，其次回退到开发目录（便于本机直接跑工程调试）
        /// 注意：单文件发布会把 wwwroot 解包到 %TEMP%\.net\... 下，AppContext.BaseDirectory 指向那里。
        /// 所以必须先用 Environment.ProcessPath 拿到 exe 的真实目录，否则放到 exe 旁边的 wwwroot
        /// 永远不生效——改了页面看不出变化，就只能重新 publish。
        private string ResolveWebRoot(out string entryHtml)
        {
            // 先试内嵌前端（发布版）：应用内自更新只替换 exe，也要能把新版页面一起带来
            string packed = ExtractEmbeddedWeb(out entryHtml);
            if (packed != null) return packed;

            // 开发态（未嵌资源）才回退到目录探测
            string baseDir = AppContext.BaseDirectory;
            string exeDir = baseDir;
            try
            {
                var p = Environment.ProcessPath;
                if (!string.IsNullOrEmpty(p)) exeDir = Path.GetDirectoryName(p) ?? baseDir;
            }
            catch { }
            string[] candidates =
            {
                Path.Combine(exeDir, "wwwroot"),
                Path.Combine(baseDir, "wwwroot"),
                Path.GetFullPath(Path.Combine(baseDir, "..", "wwwroot")),
                Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "wwwroot")),
                Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "wwwroot"))
            };
            foreach (var c in candidates)
            {
                string dir = Path.GetFullPath(c);
                string entry = FirstEntryHtml(dir);
                if (entry != null) { entryHtml = entry; return dir; }
            }
            entryHtml = null;
            throw new DirectoryNotFoundException(
                "找不到网页核心目录 wwwroot。\n请确认 wwwroot 文件夹与本程序放在同一目录。\n已尝试：\n" +
                string.Join("\n", candidates));
        }

        private static long ResourceBytes(System.Reflection.Assembly asm, System.Collections.Generic.List<string> names)
        {
            long total = 0;
            foreach (var n in names)
            {
                try { using (var s = asm.GetManifestResourceStream(n)) { if (s != null) total += s.Length; } }
                catch { }
            }
            return total;
        }

        /// 把 exe 内嵌的网页核心解包到 %LOCALAPPDATA%\TvPlayerWin\web\<版本>\，返回该目录。
        /// 版本目录带 .stamp 标记（文件数|版本号），已完整解过就直接复用；旧版本目录顺手清掉。
        /// 没有内嵌资源（开发构建）时返回 null，让调用方回退到目录探测。
        private string ExtractEmbeddedWeb(out string entryHtml)
        {
            entryHtml = null;
            var asm = typeof(MainForm).Assembly;
            var names = new System.Collections.Generic.List<string>();
            foreach (var n in asm.GetManifestResourceNames())
            {
                if (n.StartsWith("web/", StringComparison.Ordinal)) names.Add(n);
            }
            if (names.Count == 0) return null;

            // 标准版沿用 web\<版本>；兼容版单独放 web-lite\<版本>，两个 exe 装在同一台机器上不打架
            string root = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "TvPlayerWin", AppVariant == "lite" ? "web-lite" : "web", AppVersion);
            string stampFile = Path.Combine(root, ".stamp");
            // 戳里带上资源总字节数：同一版本号内改了前端（比如补丁重发包）也能被发现并重解，
            // 否则“文件数|版本号”没变就会一直用着上一份旧页面。
            string want = names.Count + "|" + AppVersion + "|" + ResourceBytes(asm, names);

            string entry = FirstEntryHtml(root);
            bool ready = entry != null && File.Exists(stampFile)
                         && string.Equals(File.ReadAllText(stampFile).Trim(), want, StringComparison.Ordinal);

            if (!ready)
            {
                try
                {
                    if (Directory.Exists(root)) Directory.Delete(root, true);
                }
                catch { }
                Directory.CreateDirectory(root);
                foreach (var n in names)
                {
                    string rel = n.Substring(4).Replace('\\', '/');
                    string dst = Path.Combine(root, rel.Replace('/', Path.DirectorySeparatorChar));
                    try
                    {
                        string parent = Path.GetDirectoryName(dst);
                        if (!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);
                        using (var s = asm.GetManifestResourceStream(n))
                        using (var f = File.Create(dst))
                        {
                            if (s != null) s.CopyTo(f);
                        }
                    }
                    catch (Exception) { }
                }
                try { File.WriteAllText(stampFile, want); } catch { }
                entry = FirstEntryHtml(root);
            }

            // 清理其它版本的解包目录（每个版本约 1.5 MB，不清会一直累积）
            try
            {
                string parent = Path.GetDirectoryName(root);
                if (!string.IsNullOrEmpty(parent) && Directory.Exists(parent))
                {
                    foreach (var d in Directory.GetDirectories(parent))
                    {
                        if (string.Equals(Path.GetFullPath(d), Path.GetFullPath(root), StringComparison.OrdinalIgnoreCase)) continue;
                        try { Directory.Delete(d, true); } catch { }
                    }
                }
            }
            catch { }

            if (entry == null) return null;
            entryHtml = entry;
            return root;
        }

        /// 返回目录根下唯一的入口 HTML 文件名（排除 delivery、history 等子目录）
        private static string FirstEntryHtml(string dir)
        {
            if (dir == null || !Directory.Exists(dir)) return null;
            foreach (var f in Directory.GetFiles(dir, "*.html"))
            {
                string name = Path.GetFileName(f);
                if (name.StartsWith(".", StringComparison.Ordinal)) continue;
                return name;
            }
            return null;
        }

        private async Task InitWebView()
        {
            // --remote-debugging-port=0 让渲染进程自选端口，端口写入 userData\DevToolsActivePort，
            // 便于自检（也可用 edge://inspect 远程调试页面）
            var envOptions = new CoreWebView2EnvironmentOptions($"--disable-features=msWebOOUI,msPdfOOUI --autoplay-policy=no-user-gesture-required --use-fake-ui-for-media-stream --remote-debugging-port=0");
            var env = await CoreWebView2Environment.CreateAsync(null, _userData, envOptions);
            await _web.EnsureCoreWebView2Async(env);
        }

        private async void OnCoreInitCompleted(object sender, CoreWebView2InitializationCompletedEventArgs e)
        {
            if (!e.IsSuccess)
            {
                MessageBox.Show("WebView2 初始化失败：\n" + (e.InitializationException?.Message ?? "未知原因") +
                    "\n\n请确认系统已安装 Microsoft Edge WebView2 运行时（Win10/11 一般自带）。",
                    "电视直播播放器", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }

            var core = _web.CoreWebView2;
            var settings = core.Settings;
            settings.AreDevToolsEnabled = true;
            settings.AreDefaultContextMenusEnabled = true;
            settings.IsStatusBarEnabled = false;
            settings.AreBrowserAcceleratorKeysEnabled = false;
            settings.IsZoomControlEnabled = false;
            // 本地取流代理（明文 http 源绕开混合内容限制），必须在页面加载前起来
            MediaProxy.Start();

             // 自动播放已在启动参数 --autoplay-policy=no-user-gesture-required 中放开

            // 让页面把本地文件目录当作同源站点，避免 file:// 下的存储与跨域限制
            core.SetVirtualHostNameToFolderMapping(
                "tvplayer.local", _wwwRoot, CoreWebView2HostResourceAccessKind.Allow);

            // 大量 IPTV 源是明文 http://，而页面跑在 https://tvplayer.local 上，Chromium 会把它们当
            // 「混合内容」直接拦死（blockedReason=mixed-content）。健康检测走的是宿主 HttpClient，
            // 所以会出现「列表显示 ✓、一播就网络中断」的怪现象。
            // 对策：界面里改用 http://127.0.0.1:端口/__proxy?u=… 由 MediaProxy 代取（见文件末尾），
            // 浏览器把 127.0.0.1 视为可信本地源，不受混合内容限制。

            // 网页 HTML5 全屏（双击画面 / OK 长按）→ 同步窗口级真全屏（无边框无标题栏）
            core.ContainsFullScreenElementChanged += (s, e) =>
            {
                try { if (core.ContainsFullScreenElement != _isFullscreen) BeginInvoke(new Action(ToggleFullscreen)); }
                catch (ObjectDisposedException) { }
            };

            // 宿主能力注入：页面里的 TVBridge 通过 window.NativeHost 调用这里
            core.WebMessageReceived += OnWebMessage;
            await core.AddScriptToExecuteOnDocumentCreatedAsync(HostBootstrapJs());

            core.DocumentTitleChanged += (_, __) =>
            {
                var t = core.DocumentTitle;
                Text = string.IsNullOrWhiteSpace(t) ? "电视直播播放器" : t;
            };
            core.NewWindowRequested += (_, args) => { args.Handled = true; };

            // 清一次磁盘缓存：改过脚本后如果还跑旧逻辑，九成是 WebView2 缓存了旧 JS。
            // 注意：这个调用在刚强杀过进程、缓存目录残留锁的时候会长时间不返回，
            // 一旦 await 卡住，下面的 Navigate 就永远不执行 —— 表现为窗口全黑、页面停在 about:blank。
            // 所以只等 3 秒，超时也照样往下加载（页面脚本本身已带 ?v= 版本号，不依赖清缓存）。
            try
            {
                var purge = core.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache);
                if (await Task.WhenAny(purge, Task.Delay(3000)) != purge) purge = null;
            }
            catch { }

            core.Navigate("https://tvplayer.local/" + _entryHtml);

            // 兜底看门狗：WebView2 偶发"进程起来了但没导航"（尤其上一次是强杀退出、
            // 残留的浏览器进程还占着用户数据目录），表现就是全黑窗口停在 about:blank。
            // 导航后 4 秒、8 秒各查一次，还没进真实页面就再导航一次，最多补 2 次。
            _ = Task.Run(async () =>
            {
                for (var i = 0; i < 2; i++)
                {
                    await Task.Delay(4000);
                    try
                    {
                        BeginInvoke(new Action(() =>
                        {
                            try
                            {
                                var src = _web.CoreWebView2?.Source ?? "";
                                if (!src.Contains("tvplayer.local")) _web.CoreWebView2?.Navigate("https://tvplayer.local/" + _entryHtml);
                            }
                            catch { }
                        }));
                    }
                    catch (ObjectDisposedException) { return; }
                    catch { }
                }
            });

            // 用户开着字幕却忘了启动本地识别服务是最常见的"连不上"，
            // 启动后就悄悄探一次，没起来就替他把服务拉起来。
            _ = Task.Run(async () =>
            {
                try
                {
                    await Task.Delay(1500);
                    // 慢机器上首次加载模型要几秒，探测窗口给宽一点，避免刚起好又被判成“没起”
                    if (!await PortAlive("http://127.0.0.1:8000/v1/models", 3000)) StartLocalAsr();
                }
                catch { }
            });
        }

        /// 本机局域网 IPv4（给电视/平板填地址用）：排除回环、APIPA 和虚拟网卡
        private static List<string> LanIps()
        {
            var list = new List<string>();
            try
            {
                foreach (var ni in System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != System.Net.NetworkInformation.OperationalStatus.Up) continue;
                    if (ni.NetworkInterfaceType == System.Net.NetworkInformation.NetworkInterfaceType.Loopback) continue;
                    var desc = (ni.Description + " " + ni.Name).ToLowerInvariant();
                    if (desc.Contains("vmware") || desc.Contains("virtualbox") || desc.Contains("vethernet")
                        || desc.Contains("hyper-v") || desc.Contains("loopback") || desc.Contains("tap")) continue;
                    foreach (var ua in ni.GetIPProperties().UnicastAddresses)
                    {
                        if (ua.Address.AddressFamily != System.Net.Sockets.AddressFamily.InterNetwork) continue;
                        var s = ua.Address.ToString();
                        if (s.StartsWith("127.") || s.StartsWith("169.254.")) continue;
                        if (!list.Contains(s)) list.Add(s);
                    }
                }
            }
            catch { }
            return list;
        }

        /// 轻量探活：返回 true 表示这个地址有服务在听
        private static async Task<bool> PortAlive(string url, int timeoutMs)
        {
            try
            {
                using var cts = new CancellationTokenSource(timeoutMs);
                using var resp = await Http.SendAsync(BuildRequest(HttpMethod.Get, url),
                    HttpCompletionOption.ResponseHeadersRead, cts.Token);
                return true;
            }
            catch { return false; }
        }

        /// 注入到页面的原生桥。与 TVBridge / 安卓宿主的消息约定完全一致：
        ///   JS 调 NativeHost.invoke(name, payloadJson, key)
        ///   宿主回推 window.__tvResolveB64(base64(key), base64(resultJson))
        /// 结果走 base64 传输，避免大清单文本的转义与注入问题。
        private static string HostBootstrapJs()
        {
            return @"
window.NativeHost = (function(){
  window.__hostLog = { sent: [], recv: [], err: [] };
  function post(name, payloadJson, key){
    try {
      window.chrome.webview.postMessage(JSON.stringify({key:key||'', name:name, payload:JSON.parse(payloadJson||'{}')}));
      window.__hostLog.sent.push(key + ':' + name);
    }
    catch(e){ window.__hostLog.err.push(String(e)); if (window.__tvResolve) window.__tvResolve(key, JSON.stringify({ok:false, message:String(e)})); }
  }
  window.chrome.webview.addEventListener('message', function(ev){
    // PostWebMessageAsJson 到页面时 ev.data 已是对象；PostWebMessageAsString 才是字符串。两者都要兼容。
    var m = ev.data;
    if (typeof m === 'string') { try { m = JSON.parse(m); } catch(e){ window.__hostLog.err.push('badmsg:'+String(e)); return; } }
    if (!m || typeof m !== 'object') { window.__hostLog.err.push('badtype:'+typeof m); return; }
    if (m.k64 && window.__tvResolveB64) { window.__hostLog.recv.push(m.k64); window.__tvResolveB64(m.k64, m.r64); }
    if (m.type === 'key' && window.TVBridge) TVBridge.hostKey(m.code);
  });
  return {
    platformName: function(){ return 'windows-webview2'; },
    proxyPort: function(){ return " + MediaProxy.Port + @"; },
    attachPlayer: function(){ return false; },
    invoke: post
  };
})();
setTimeout(function(){ if (window.__tvHostReady) window.__tvHostReady(); }, 80);
";
        }

        private async void OnWebMessage(object sender, CoreWebView2WebMessageReceivedEventArgs args)
        {
            string key = null, name = null;
            string payloadJson = "{}";
            try
            {
                // JS 侧 postMessage(string) 到达时是「被再编码一次的 JSON 字符串」，
                // 直接 Parse 得到的根是 String，须先脱一层再解析，否则 key/name 全取不到。
                string raw = args.WebMessageAsJson;
                using (var outer = System.Text.Json.JsonDocument.Parse(raw))
                {
                    if (outer.RootElement.ValueKind == System.Text.Json.JsonValueKind.String)
                        raw = outer.RootElement.GetString();
                }
                using var doc = System.Text.Json.JsonDocument.Parse(raw);
                var root = doc.RootElement;
                if (root.TryGetProperty("key", out var i)) key = i.GetString();
                if (root.TryGetProperty("name", out var n)) name = n.GetString();
                if (root.TryGetProperty("payload", out var p)) payloadJson = p.GetRawText();
            }
            catch { return; }

            object result = null;
            try
            {
                switch (name)
                {
                    case "openFile": result = OpenFileDialog(); break;
                    case "saveFile": result = SaveFileDialog(GetStr(payloadJson, "text"), GetStr(payloadJson, "name")); break;
                    case "fetchPlaylist": result = await FetchPlaylist(GetStr(payloadJson, "url"), GetInt(payloadJson, "timeoutSec", 20)); break;
                    case "probePlaylist": result = await ProbePlaylist(GetStr(payloadJson, "url"), GetInt(payloadJson, "timeoutSec", 8)); break;
                    case "playDvb": result = NotNative("dvb://", "卫星接收卡"); break;
                    case "playIptv": result = NotNative("iptv://", "IPTV 组播"); break;
                    case "playRtsp": result = NotNative("rtsp://", "RTSP 拉流"); break;
                    case "openExternalPlayer": result = OpenExternalPlayer(GetStr(payloadJson, "url"), GetStr(payloadJson, "playerPath")); break;
                    // 用系统默认浏览器打开外链：WebView2 里 window.open 没接 NewWindowRequested 就没反应
                    case "openExternal": result = OpenExternalUrl(GetStr(payloadJson, "url")); break;
                    case "setVolume": result = new { ok = true }; break;
                    case "attachPlayer": result = new { handled = false, message = "Windows 宿主默认使用 WebView2 内置解码（MSE/hls.js），未启用独立原生播放器表面。" }; break;
                    case "detachPlayer": result = new { handled = true }; break;
                    case "ping": result = new { ok = true, platform = "windows", variant = AppVariant, version = AppVersion }; break;
                    case "subtitleAsr": result = await SubtitleAsr(GetStr(payloadJson, "url"), GetStr(payloadJson, "key"),
                                          GetStr(payloadJson, "model"), GetStr(payloadJson, "language"),
                                          GetStr(payloadJson, "responseFormat"), GetStr(payloadJson, "filename"),
                                          GetStr(payloadJson, "audioB64"), GetInt(payloadJson, "timeoutSec", 130), GetStr(payloadJson, "prompt")); break;
                    case "subtitleTranslate": result = await SubtitleTranslate(GetStr(payloadJson, "url"), GetStr(payloadJson, "key"),
                                          GetStr(payloadJson, "model"), GetStr(payloadJson, "system"), GetStr(payloadJson, "text"),
                                          GetBool(payloadJson, "native"), GetInt(payloadJson, "timeoutSec", 150)); break;
                    case "subtitleModels": result = await SubtitleModels(GetStr(payloadJson, "url"), GetStr(payloadJson, "key"),
                                          GetInt(payloadJson, "timeoutSec", 20)); break;
                    case "subtitleStartAsr": result = StartLocalAsr(); break;
                    // 电视/平板要连这台电脑时，得知道电脑的局域网 IP，别让用户自己去 ipconfig
                    case "subtitleLanIp": result = new { ok = true, ips = LanIps() }; break;
                    // 版本检测与自更新：页面点「检测更新」「下载并安装」走这里
                    case "checkUpdate": result = await CheckUpdate(GetStr(payloadJson, "repo")); break;
                    case "downloadUpdate": result = await DownloadUpdate(GetStr(payloadJson, "url"), GetStr(payloadJson, "name")); break;
                    default: result = new { ok = false, message = "未知宿主调用：" + name }; break;
                }
            }
            catch (Exception ex)
            {
                result = new { ok = false, message = ex.Message };
            }

            var core = _web.CoreWebView2;
            if (core == null || string.IsNullOrEmpty(key)) return;
            string resultJson;
            try { resultJson = System.Text.Json.JsonSerializer.Serialize(result); }
            catch { resultJson = "{}"; }
            // 与安卓端一致：key 与结果都以 base64 回推
            string k64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(key));
            string r64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(resultJson));
            string json = "{\"k64\":" + System.Text.Json.JsonSerializer.Serialize(k64) +
                          ",\"r64\":" + System.Text.Json.JsonSerializer.Serialize(r64) + "}";
            try { core.PostWebMessageAsJson(json); } catch { }
        }

        /// 从 payload JSON 文本中取一个字符串字段（避免引入额外依赖）
        private static string GetStr(string payloadJson, string key)
        {
            if (string.IsNullOrEmpty(payloadJson)) return null;
            try
            {
                using var doc = System.Text.Json.JsonDocument.Parse(payloadJson);
                if (doc.RootElement.ValueKind == System.Text.Json.JsonValueKind.Object &&
                    doc.RootElement.TryGetProperty(key, out var v) &&
                    v.ValueKind == System.Text.Json.JsonValueKind.String)
                    return v.GetString();
            }
            catch { }
            return null;
        }

        /// 从 payload JSON 文本中取一个整数字段（秒或毫秒，带兜底值）
        private static int GetInt(string payloadJson, string key, int fallback)
        {
            if (string.IsNullOrEmpty(payloadJson)) return fallback;
            try
            {
                using var doc = System.Text.Json.JsonDocument.Parse(payloadJson);
                if (doc.RootElement.ValueKind == System.Text.Json.JsonValueKind.Object &&
                    doc.RootElement.TryGetProperty(key, out var v))
                {
                    if (v.ValueKind == System.Text.Json.JsonValueKind.Number && v.TryGetInt32(out var n)) return n;
                    if (v.ValueKind == System.Text.Json.JsonValueKind.String && int.TryParse(v.GetString(), out var m)) return m;
                }
            }
            catch { }
            return fallback;
        }

        private static bool GetBool(string payloadJson, string key)
        {
            if (string.IsNullOrEmpty(payloadJson)) return false;
            try
            {
                using var doc = System.Text.Json.JsonDocument.Parse(payloadJson);
                if (doc.RootElement.ValueKind == System.Text.Json.JsonValueKind.Object &&
                    doc.RootElement.TryGetProperty(key, out var v))
                    return v.ValueKind == System.Text.Json.JsonValueKind.True;
            }
            catch { }
            return false;
        }

        /* ============ AI 字幕：识别 / 翻译 / 模型列表 ============
         * 为什么放在宿主里：网页直接调第三方接口会被 CORS 卡，https 页面调 http 接口还会被混合内容拦。
         * 识别/翻译都是本地大模型，30 秒根本不够，所以这里是独立的 SubHttp（310 秒），
         * 再按调用方给的 timeoutSec 逐个建 CancellationTokenSource。
         */
        private static readonly HttpClient SubHttp = new HttpClient(new HttpClientHandler
        {
            AllowAutoRedirect = true,
            UseCookies = false
        }) { Timeout = TimeSpan.FromSeconds(310) };

        private static string Boundary() { return "----TvPlayer" + Guid.NewGuid().ToString("N"); }

        /// 语音识别：multipart 上传 WAV，OpenAI 兼容 /audio/transcriptions
        private async Task<object> SubtitleAsr(string url, string key, string model, string language,
            string responseFormat, string filename, string audioB64, int timeoutSec, string prompt = null)
        {
            if (string.IsNullOrWhiteSpace(url)) return new { ok = false, status = 0, body = "识别地址为空" };
            if (string.IsNullOrEmpty(audioB64)) return new { ok = false, status = 0, body = "音频为空" };

            int sec = Math.Min(Math.Max(timeoutSec, 15), 300);
            byte[] audio;
            try { audio = Convert.FromBase64String(audioB64); }
            catch { return new { ok = false, status = 0, body = "音频解码失败" }; }

            try
            {
                string boundary = Boundary();
                using var content = new MultipartFormDataContent(boundary);
                // 有些服务（faster-whisper 自建）对带引号的 boundary 敏感，去掉引号更稳
                content.Headers.Remove("Content-Type");
                content.Headers.TryAddWithoutValidation("Content-Type", "multipart/form-data; boundary=" + boundary);

                if (!string.IsNullOrEmpty(model))
                    content.Add(new StringContent(model), "model");
                content.Add(new StringContent(string.IsNullOrEmpty(responseFormat) ? "json" : responseFormat), "response_format");
                if (!string.IsNullOrEmpty(language))
                    content.Add(new StringContent(language), "language");
                // 上一句原文当提示词，让短句识别保持连贯（faster-whisper 的 initial_prompt）
                if (!string.IsNullOrEmpty(prompt))
                    content.Add(new StringContent(prompt.Length > 400 ? prompt.Substring(prompt.Length - 400) : prompt), "prompt");

                var file = new ByteArrayContent(audio);
                file.Headers.TryAddWithoutValidation("Content-Type", "audio/wav");
                content.Add(file, "file", string.IsNullOrEmpty(filename) ? "chunk.wav" : filename);

                using var req = new HttpRequestMessage(HttpMethod.Post, url) { Content = content };
                req.Headers.TryAddWithoutValidation("User-Agent", "TvPlayer/1.0");
                if (!string.IsNullOrEmpty(key))
                    req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + key);

                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(sec));
                using var resp = await SubHttp.SendAsync(req, cts.Token);
                string body = await resp.Content.ReadAsStringAsync();
                return new { ok = resp.IsSuccessStatusCode, status = (int)resp.StatusCode, body = body };
            }
            catch (OperationCanceledException)
            {
                return new { ok = false, status = 0, body = "识别超时（" + sec + " 秒）：本地模型首次加载较慢，稍等再试一次" };
            }
            catch (Exception ex)
            {
                return new { ok = false, status = 0, body = "识别请求失败：" + ex.Message };
            }
        }

        /// 翻译：默认 OpenAI 兼容 /chat/completions；
        /// 地址是 Ollama（:11434）或 payload 指定 native 时改走原生 /api/chat，并带 think:false
        /// —— qwen3 等思考型模型在 /v1 下会把内容全写进 reasoning，content 为空，一句要两分钟。
        private async Task<object> SubtitleTranslate(string url, string key, string model, string system,
            string text, bool native, int timeoutSec)
        {
            if (string.IsNullOrWhiteSpace(url)) return new { ok = false, status = 0, body = "翻译地址为空" };
            if (string.IsNullOrWhiteSpace(text)) return new { ok = false, status = 0, body = "没有要翻译的文字" };

            bool ollama = native || url.IndexOf("11434", StringComparison.Ordinal) >= 0 ||
                          url.IndexOf("ollama", StringComparison.OrdinalIgnoreCase) >= 0 ||
                          url.IndexOf("/api/chat", StringComparison.OrdinalIgnoreCase) >= 0;

            int sec = Math.Min(Math.Max(timeoutSec, 15), 300);
            string target = ollama ? ToOllamaChatUrl(url) : url;

            object bodyObj;
            if (ollama)
            {
                bodyObj = new
                {
                    model = model,
                    stream = false,
                    think = false,
                    messages = new object[]
                    {
                        new { role = "system", content = system ?? "" },
                        new { role = "user", content = text }
                    },
                    options = new { num_predict = 200, temperature = 0 }
                };
            }
            else
            {
                bodyObj = new
                {
                    model = model,
                    stream = false,
                    temperature = 0,
                    max_tokens = 200,
                    messages = new object[]
                    {
                        new { role = "system", content = system ?? "" },
                        new { role = "user", content = text }
                    }
                };
            }

            string json = System.Text.Json.JsonSerializer.Serialize(bodyObj);
            try
            {
                var r = await PostJson(target, key, json, sec);
                // 老版本 Ollama 不认识 think 字段会 400：去掉它再试一次
                if (ollama && r.status == 400)
                {
                    json = System.Text.Json.JsonSerializer.Serialize(new
                    {
                        model = model,
                        stream = false,
                        messages = new object[]
                        {
                            new { role = "system", content = system ?? "" },
                            new { role = "user", content = text }
                        },
                        options = new { num_predict = 200, temperature = 0 }
                    });
                    r = await PostJson(target, key, json, sec);
                }
                return new { ok = r.ok, status = r.status, body = r.body };
            }
            catch (OperationCanceledException)
            {
                return new { ok = false, status = 0, body = "翻译超时（" + sec + " 秒）" };
            }
            catch (Exception ex)
            {
                return new { ok = false, status = 0, body = "翻译请求失败：" + ex.Message };
            }
        }

        /// 把 .../v1 或 .../api/chat 统一成 Ollama 原生 /api/chat
        private static string ToOllamaChatUrl(string url)
        {
            string u = url.TrimEnd('/');
            if (u.EndsWith("/api/chat", StringComparison.OrdinalIgnoreCase)) return u;
            if (u.EndsWith("/v1", StringComparison.OrdinalIgnoreCase)) u = u.Substring(0, u.Length - 3).TrimEnd('/');
            else if (u.EndsWith("/v1/chat/completions", StringComparison.OrdinalIgnoreCase))
                u = u.Substring(0, u.Length - "/v1/chat/completions".Length).TrimEnd('/');
            return u + "/api/chat";
        }

        private async Task<(bool ok, int status, string body)> PostJson(string url, string key, string json, int timeoutSec)
        {
            using var content = new StringContent(json, Encoding.UTF8, "application/json");
            using var req = new HttpRequestMessage(HttpMethod.Post, url) { Content = content };
            req.Headers.TryAddWithoutValidation("User-Agent", "TvPlayer/1.0");
            if (!string.IsNullOrEmpty(key))
                req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + key);
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(timeoutSec));
            using var resp = await SubHttp.SendAsync(req, cts.Token);
            string body = await resp.Content.ReadAsStringAsync();
            return (resp.IsSuccessStatusCode, (int)resp.StatusCode, body);
        }

        /// 模型列表：GET {base}/models（OpenAI 兼容；Ollama 的 /v1/models 也认）
        private async Task<object> SubtitleModels(string url, string key, int timeoutSec)
        {
            if (string.IsNullOrWhiteSpace(url)) return new { ok = false, status = 0, body = "地址为空" };
            int sec = Math.Min(Math.Max(timeoutSec, 5), 60);
            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Get, url);
                req.Headers.TryAddWithoutValidation("User-Agent", "TvPlayer/1.0");
                if (!string.IsNullOrEmpty(key))
                    req.Headers.TryAddWithoutValidation("Authorization", "Bearer " + key);
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(sec));
                using var resp = await SubHttp.SendAsync(req, cts.Token);
                string body = await resp.Content.ReadAsStringAsync();
                return new { ok = resp.IsSuccessStatusCode, status = (int)resp.StatusCode, body = body };
            }
            catch (OperationCanceledException)
            {
                return new { ok = false, status = 0, body = "读取模型列表超时（" + sec + " 秒）" };
            }
            catch (Exception ex)
            {
                return new { ok = false, status = 0, body = "连接失败：" + ex.Message };
            }
        }

        /// 一键拉起本地识别服务：优先找 exe 旁边的「本地AI字幕\start-asr.ps1」，
        /// 找不到再退回开发目录 build\local-ai\start-asr.ps1。脚本自己会起后台隐藏窗口。
        private object StartLocalAsr()
        {
            try
            {
                var roots = new System.Collections.Generic.List<string>();
                string exeDir = AppContext.BaseDirectory;
                roots.Add(exeDir);
                try
                {
                    string proc = Environment.ProcessPath;
                    if (!string.IsNullOrEmpty(proc) && !string.IsNullOrEmpty(System.IO.Path.GetDirectoryName(proc)))
                        roots.Add(System.IO.Path.GetDirectoryName(proc));
                }
                catch { }

                // 单文件 exe 常在 dist\windows，脚本在 dist\本地AI字幕 或 build\local-ai，
                // 所以从 exe 目录逐级向上找 4 层，命中即停。
                foreach (var seed in roots.ToArray())
                {
                    try
                    {
                        var d = new System.IO.DirectoryInfo(seed);
                        for (int i = 0; i < 4 && d != null; i++, d = d.Parent) roots.Add(d.FullName);
                    }
                    catch { }
                }

                var rels = new[] {
                    @"本地AI字幕\start-asr.ps1",
                    @"..\本地AI字幕\start-asr.ps1",
                    @"dist\本地AI字幕\start-asr.ps1",
                    @"build\local-ai\start-asr.ps1",
                    "start-asr.ps1"
                };
                string hit = null;
                foreach (var d in roots)
                {
                    if (string.IsNullOrEmpty(d)) continue;
                    foreach (var rel in rels)
                    {
                        try
                        {
                            string p = System.IO.Path.GetFullPath(System.IO.Path.Combine(d, rel));
                            if (System.IO.File.Exists(p)) { hit = p; break; }
                        }
                        catch { }
                    }
                    if (hit != null) break;
                }
                if (hit == null)
                    return new { ok = false, message = "没找到 start-asr.ps1，请手动运行「本地AI字幕」文件夹里的脚本" };

                // 用绝对路径调 PowerShell：有些机器 PATH 被精简或改过，短名 powershell.exe 找不到，
                // 这时“点字幕没反应、服务永远起不来”。System32 下的完整路径最稳，其次 pwsh。
                string psExe = System.IO.Path.Combine(Environment.SystemDirectory, @"WindowsPowerShell\v1.0\powershell.exe");
                if (!System.IO.File.Exists(psExe))
                {
                    string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
                    string pwsh = System.IO.Path.Combine(pf, @"PowerShell\7\pwsh.exe");
                    psExe = System.IO.File.Exists(pwsh) ? pwsh : "powershell.exe";
                }

                var psi = new System.Diagnostics.ProcessStartInfo
                {
                    FileName = psExe,
                    Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + hit + "\"",
                    UseShellExecute = true,
                    WindowStyle = System.Diagnostics.ProcessWindowStyle.Hidden,
                    WorkingDirectory = System.IO.Path.GetDirectoryName(hit)
                };
                System.Diagnostics.Process.Start(psi);
                return new { ok = true, script = hit };
            }
            catch (Exception ex)
            {
                return new { ok = false, message = "启动失败：" + ex.Message };
            }
        }

        private static object NotNative(string scheme, string label)
        {
            return new
            {
                handled = false,
                message = label + "（" + scheme + "）需要接入具体设备/中间件：请在 build/windows 的 OnWebMessage 中实现对应分支，" +
                          "或由本地转流服务（FFmpeg / tvheadend / urmet）把它转成 http HLS 地址后导入。"
            };
        }

        /// Windows 端兜底：用外部播放器(VLC/MPV/PotPlayer)播放内置无法解码的 .ts/.flv/.mkv/.mpd 等源
        private static object OpenExternalPlayer(string url, string playerPath)
        {
            if (string.IsNullOrWhiteSpace(url)) return new { ok = false, message = "播放地址为空" };
            string exe = ResolvePlayer(playerPath);
            if (string.IsNullOrEmpty(exe))
                return new { ok = false, message = "未找到外部播放器（VLC / MPV / PotPlayer）。请在「设置」里指定其 exe 路径，或安装其中任意一款后再试。" };
            try
            {
                var psi = new ProcessStartInfo(exe, BuildPlayerArgs(exe, url)) { UseShellExecute = true };
                Process.Start(psi);
                return new { ok = true, player = exe };
            }
            catch (Exception ex)
            {
                return new { ok = false, message = "启动外部播放器失败：" + ex.Message };
            }
        }

        /// 用系统默认浏览器打开外链（发布页/说明文档）。
        /// 页面在 WebView2 里调 window.open 时，宿主没接 NewWindowRequested 就什么都不发生，
        /// 所以统一走这里交给 ShellExecute，手机端由 TvBridge 用 Intent 实现同一语义。
        private static object OpenExternalUrl(string url)
        {
            if (string.IsNullOrWhiteSpace(url)) return new { ok = false, message = "地址为空" };
            if (!url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                !url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                return new { ok = false, message = "只允许打开 http(s) 链接" };
            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                return new { ok = true, url };
            }
            catch (Exception ex)
            {
                return new { ok = false, message = "无法打开浏览器：" + ex.Message };
            }
        }

        private static string ResolvePlayer(string playerPath)
        {
            if (!string.IsNullOrWhiteSpace(playerPath))
            {
                try { if (File.Exists(playerPath)) return playerPath; } catch { }
            }
            string[] candidates = new[]
            {
                @"C:\Program Files\VideoLAN\VLC\vlc.exe",
                @"C:\Program Files (x86)\VideoLAN\VLC\vlc.exe",
                @"C:\Program Files\mpv\mpv.exe",
                @"C:\Program Files (x86)\mpv\mpv.exe",
                @"C:\Program Files\DAUM\PotPlayer\PotPlayerMini64.exe",
                @"C:\Program Files (x86)\DAUM\PotPlayer\PotPlayerMini64.exe"
            };
            foreach (var c in candidates) { try { if (File.Exists(c)) return c; } catch { } }
            foreach (var name in new[] { "vlc", "mpv", "potplayer" })
            {
                try
                {
                    var p = Process.Start(new ProcessStartInfo("where", name) { RedirectStandardOutput = true, UseShellExecute = false });
                    if (p != null)
                    {
                        var outp = p.StandardOutput.ReadToEnd();
                        try { p.WaitForExit(2000); } catch { }
                        if (!string.IsNullOrWhiteSpace(outp)) return outp.Split('\n')[0].Trim();
                    }
                }
                catch { }
            }
            return null;
        }

        private static string BuildPlayerArgs(string exe, string url)
        {
            string lower = exe.ToLower();
            if (lower.Contains("vlc")) return "--fullscreen \"" + url + "\"";
            if (lower.Contains("mpv")) return "--fs \"" + url + "\"";
            if (lower.Contains("potplayer")) return "/fs \"" + url + "\"";
            return "\"" + url + "\"";
        }

        /* ---------------- 原生能力实现 ---------------- */

        private object OpenFileDialog()
        {
            string file;
            using (var dlg = new OpenFileDialog())
            {
                dlg.Title = "选择频道清单文件";
                dlg.Filter = "频道清单 (*.m3u;*.m3u8;*.txt;*.json)|*.m3u;*.m3u8;*.txt;*.json|所有文件 (*.*)|*.*";
                dlg.CheckFileExists = true;
                // 本方法由 OnWebMessage 调用，运行在 WinForms UI 线程上
                if (dlg.ShowDialog(this) != DialogResult.OK) return new { cancelled = true };
                file = dlg.FileName;
            }
            try
            {
                string text = ReadAny(file);
                return new { name = Path.GetFileName(file), text = text, path = file };
            }
            catch (Exception ex)
            {
                return new { ok = false, message = "读取失败：" + ex.Message };
            }
        }

        /// 自动处理 UTF-8 / UTF-8-BOM / GBK（国内 IPTV 清单常见 GBK 编码）
        private static string ReadAny(string file)
        {
            byte[] bytes = File.ReadAllBytes(file);
            if (bytes.Length >= 3 && bytes[0] == 0xEF && bytes[1] == 0xBB && bytes[2] == 0xBF)
                return Encoding.UTF8.GetString(bytes, 3, bytes.Length - 3);

            string utf8 = Encoding.UTF8.GetString(bytes);
            // UTF-8 解码出现替换符说明不是 UTF-8，尝试 GBK
            if (utf8.IndexOf('\uFFFD') >= 0)
            {
                try
                {
                    Encoding.RegisterProvider(System.Text.CodePagesEncodingProvider.Instance);
                    var gbk = Encoding.GetEncoding("GB18030");
                    string g = gbk.GetString(bytes);
                    if (g.IndexOf('\uFFFD') < 0) return g;
                }
                catch { }
            }
            return utf8;
        }

        private object SaveFileDialog(string text, string suggestedName)
        {
            if (string.IsNullOrEmpty(text)) return new { ok = false, message = "没有可导出的内容" };
            using (var dlg = new SaveFileDialog())
            {
                dlg.Title = "导出频道清单";
                dlg.Filter = "M3U 清单 (*.m3u)|*.m3u|文本文件 (*.txt)|*.txt|所有文件 (*.*)|*.*";
                dlg.FileName = string.IsNullOrEmpty(suggestedName) ? "channels.m3u" : suggestedName;
                if (dlg.ShowDialog(this) != DialogResult.OK) return new { cancelled = true };
                File.WriteAllText(dlg.FileName, text, new UTF8Encoding(false));
                return new { ok = true, path = dlg.FileName };
            }
        }

        private static readonly HttpClient Http = new HttpClient(new HttpClientHandler
        {
            AllowAutoRedirect = true,
            UseCookies = false
        }) { Timeout = TimeSpan.FromSeconds(60) };

        /// 部分公开源会校验客户端标识，缺 UA 直接返回 403
        private static HttpRequestMessage BuildRequest(HttpMethod method, string url)
        {
            var req = new HttpRequestMessage(method, url);
            req.Headers.TryAddWithoutValidation("User-Agent",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 TvPlayer/1.0");
            req.Headers.TryAddWithoutValidation("Accept", "*/*");
            return req;
        }

        /// 原生网络拉取清单：不受浏览器同源策略限制，可读内网 IPTV 服务
        private async Task<object> FetchPlaylist(string url, int timeoutSec)
        {
            if (string.IsNullOrWhiteSpace(url)) return new { ok = false, message = "地址为空" };
            if (url.StartsWith("file://", StringComparison.OrdinalIgnoreCase))
            {
                try { return new { text = ReadAny(new Uri(url).LocalPath), name = Path.GetFileName(url) }; }
                catch (Exception ex) { return new { ok = false, message = ex.Message }; }
            }
            if (!url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                !url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                return new { ok = false, message = "仅支持 http(s) 或 file:// 地址" };

            int sec = Math.Min(Math.Max(timeoutSec, 3), 55);
            using (var cts = new CancellationTokenSource(TimeSpan.FromSeconds(sec)))
            {
                try
                {
                    using (var resp = await Http.SendAsync(BuildRequest(HttpMethod.Get, url),
                               HttpCompletionOption.ResponseHeadersRead, cts.Token))
                    {
                        if (!resp.IsSuccessStatusCode)
                            return new { ok = false, status = (int)resp.StatusCode,
                                         message = "HTTP " + (int)resp.StatusCode + " " + resp.ReasonPhrase };
                        byte[] bytes = await resp.Content.ReadAsByteArrayAsync();
                        string text = DecodeBytes(bytes);
                        return new { text = text, length = bytes.Length, status = (int)resp.StatusCode };
                    }
                }
                catch (OperationCanceledException) { return new { ok = false, message = "请求超时（" + sec + " 秒）" }; }
                catch (Exception ex) { return new { ok = false, message = "拉取失败：" + ex.Message }; }
            }
        }

        /* ================= 版本检测与自动更新（GitHub Releases） =================
         * 页面上的「检测更新」调 checkUpdate 查最新 release；点「下载并安装」调 downloadUpdate：
         * 下载新 exe 到 %TEMP%\TVLiveUpd，再拉起一个脱离本进程的 PowerShell 等本进程退出后覆盖 exe 并重启。
         * 全流程不依赖页面 fetch，国内网络下也能走系统栈（含系统代理）。
         */
        private const string DefaultRepo = "tenlon-m/TV-Live";

        /// 下载用独立客户端：exe 有 140MB+，默认超时远远不够
        private static readonly HttpClient RelayHttp = new HttpClient(new HttpClientHandler
        {
            AllowAutoRedirect = true,
            UseCookies = false,
            AutomaticDecompression = System.Net.DecompressionMethods.GZip | System.Net.DecompressionMethods.Deflate
        }) { Timeout = TimeSpan.FromMinutes(30) };

        private async Task<object> CheckUpdate(string repo)
        {
            if (string.IsNullOrWhiteSpace(repo)) repo = DefaultRepo;
            string url = "https://api.github.com/repos/" + repo.Trim().Trim('/') + "/releases/latest";
            using (var cts = new CancellationTokenSource(TimeSpan.FromSeconds(20)))
            {
                try
                {
                    using (var req = new HttpRequestMessage(HttpMethod.Get, url))
                    {
                        // GitHub API 不带 UA 会直接 403
                        req.Headers.TryAddWithoutValidation("User-Agent", "TvLivePlayer/" + AppVersion);
                        req.Headers.TryAddWithoutValidation("Accept", "application/vnd.github+json");
                        using (var resp = await Http.SendAsync(req, HttpCompletionOption.ResponseContentRead, cts.Token))
                        {
                            string json = await resp.Content.ReadAsStringAsync();
                            if (!resp.IsSuccessStatusCode)
                            {
                                int code = (int)resp.StatusCode;
                                string hint = code == 404 ? "（仓库或 release 不存在）"
                                            : code == 403 ? "（接口限流，请稍后再试）" : "";
                                return new { ok = false, message = "GitHub 返回 HTTP " + code + hint };
                            }
                            using var doc = System.Text.Json.JsonDocument.Parse(json);
                            var root = doc.RootElement;
                            string tag = root.TryGetProperty("tag_name", out var t) ? t.GetString() : "";
                            string rname = root.TryGetProperty("name", out var nn) ? nn.GetString() : "";
                            string body = root.TryGetProperty("body", out var bb) ? (bb.GetString() ?? "") : "";
                            string page = root.TryGetProperty("html_url", out var pp) ? pp.GetString() : "";
                            var assets = new List<object>();
                            if (root.TryGetProperty("assets", out var arr) && arr.ValueKind == System.Text.Json.JsonValueKind.Array)
                            {
                                foreach (var a in arr.EnumerateArray())
                                {
                                    assets.Add(new
                                    {
                                        name = a.TryGetProperty("name", out var an) ? an.GetString() : "",
                                        size = a.TryGetProperty("size", out var asz) ? asz.GetInt64() : 0,
                                        url = a.TryGetProperty("browser_download_url", out var au) ? au.GetString() : ""
                                    });
                                }
                            }
                            return new { ok = true, tag = tag, name = rname, body = body, page = page, assets = assets };
                        }
                    }
                }
                catch (OperationCanceledException) { return new { ok = false, message = "查询超时（20 秒），请检查网络或代理" }; }
                catch (Exception ex) { return new { ok = false, message = "查询失败：" + ex.Message }; }
            }
        }

        private async Task<object> DownloadUpdate(string url, string fileName)
        {
            if (string.IsNullOrWhiteSpace(url) || !url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                return new { ok = false, message = "下载地址无效（需要 https）" };
            if (string.IsNullOrWhiteSpace(fileName)) fileName = "TVLivePlayer-update.exe";
            fileName = Path.GetFileName(fileName);
            if (!fileName.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
                return new { ok = false, message = "Windows 端只接受 .exe 安装包" };

            // 变体校验（页面已经按变体挑包，这里是第二道闸）：
            // 标准版绝不装兼容版、兼容版也绝不装标准版，否则要么白屏、要么白丢新版能力。
            bool wantLite = AppVariant == "lite";
            bool liteName = fileName.IndexOf("lite", StringComparison.OrdinalIgnoreCase) >= 0;
            if (wantLite != liteName)
                return new { ok = false, message = "安装包变体不匹配：当前是" + VariantLabel + "，已拒绝下载安装" };

            // 单文件发布时 ProcessPath 就是 exe 本体，用它做替换目标
            string self = Environment.ProcessPath;
            if (string.IsNullOrEmpty(self) || !self.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
                return new { ok = false, message = "当前不是以 exe 方式运行，无法自动替换，请手动下载" };

            string dir = Path.Combine(Path.GetTempPath(), "TVLiveUpd");
            Directory.CreateDirectory(dir);
            string tmp = Path.Combine(dir, fileName);
            try
            {
                // 无进展看门狗：慢速网络（本机实测 141 MB 要跑好几分钟）不能被误杀，
                // 只有连续 90 秒一个字节都没收到才算走不通
                long lastTick = DateTime.UtcNow.Ticks;
                Interlocked.Exchange(ref _dlLastTicks, lastTick);
                var startedAt = DateTime.UtcNow;
                var work = DownloadToFile(url, tmp);
                while (!work.IsCompleted)
                {
                    var tick = await Task.WhenAny(work, Task.Delay(TimeSpan.FromSeconds(5)));
                    if (tick == work) break;
                    long seen = Interlocked.Read(ref _dlLastTicks);
                    if (DateTime.UtcNow.Ticks - seen > TimeSpan.FromSeconds(90).Ticks)
                    {
                        try { if (File.Exists(tmp) && new FileInfo(tmp).Length < 1024 * 512) File.Delete(tmp); } catch { }
                        return new
                        {
                            ok = false,
                            message = "下载中断：90 秒没有收到新数据。本机网络可能连不上 GitHub 附件服务器，"
                                    + "请点下方「打开下载页」用浏览器或下载工具下载，再手动覆盖本程序。"
                        };
                    }
                    if (DateTime.UtcNow - startedAt > TimeSpan.FromMinutes(20))
                    {
                        try { if (File.Exists(tmp) && new FileInfo(tmp).Length < 1024 * 512) File.Delete(tmp); } catch { }
                        return new
                        {
                            ok = false,
                            message = "下载太慢，20 分钟没下完，已停止。请点下方「打开下载页」用浏览器或下载工具下载，再手动覆盖本程序。"
                        };
                    }
                }
                string err = await work;
                if (err != null) return new { ok = false, message = err };

                var fi = new FileInfo(tmp);
                if (!fi.Exists || fi.Length < 1024 * 512)
                    return new { ok = false, message = "下载的文件不完整（" + (fi.Exists ? fi.Length : 0) + " 字节）" };
                PushUpdateProgress(100);
                StartReplaceAndExit(self, tmp);
                return new
                {
                    ok = true,
                    bytes = fi.Length,
                    message = "已下载 " + (fi.Length / 1048576.0).ToString("0.0") + " MB，程序即将退出并替换为新版本"
                };
            }
            catch (Exception ex)
            {
                try { if (File.Exists(tmp)) File.Delete(tmp); } catch { }
                return new { ok = false, message = "下载失败：" + ex.Message };
            }
        }

        /// 把 url 下载到 path：成功返回 null，失败返回给用户看的原因（进度边走边回推）
        private async Task<string> DownloadToFile(string url, string path)
        {
            try
            {
                using (var req = new HttpRequestMessage(HttpMethod.Get, url))
                {
                    req.Headers.TryAddWithoutValidation("User-Agent", "TvLivePlayer/" + AppVersion);
                    using (var resp = await RelayHttp.SendAsync(req, HttpCompletionOption.ResponseHeadersRead))
                    {
                        if (!resp.IsSuccessStatusCode) return "下载失败：HTTP " + (int)resp.StatusCode;
                        long total = resp.Content.Headers.ContentLength ?? -1;
                        using (var src = await resp.Content.ReadAsStreamAsync())
                        using (var dst = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.None, 81920, true))
                        {
                            byte[] buf = new byte[81920];
                            long got = 0; int lastPct = -1;
                            while (true)
                            {
                                int n = await src.ReadAsync(buf, 0, buf.Length);
                                if (n <= 0) break;
                                await dst.WriteAsync(buf, 0, n);
                                got += n;
                                Interlocked.Exchange(ref _dlLastTicks, DateTime.UtcNow.Ticks);
                                if (total > 0)
                                {
                                    int pct = (int)Math.Min(100, got * 100 / total);
                                    if (pct != lastPct || got % (4 * 1024 * 1024) < 81920)
                                    {
                                        lastPct = pct;
                                        PushUpdateProgress(pct, got, total);
                                    }
                                }
                            }
                        }
                    }
                }
                return null;
            }
            catch (Exception ex)
            {
                return "下载失败：" + ex.Message;
            }
        }

        private void PushUpdateProgress(double pct, long got = 0, long total = 0)
        {
            try
            {
                var core = _web != null ? _web.CoreWebView2 : null;
                if (core == null) return;
                // 带上已下载字节与总字节：141 MB 在慢速网络下百分比长时间不动，页面上要能看出还在走
                core.PostWebMessageAsJson("{\"type\":\"updprog\",\"pct\":" +
                    pct.ToString("0.#", System.Globalization.CultureInfo.InvariantCulture) +
                    ",\"got\":" + got + ",\"total\":" + total + "}");
            }
            catch { }
        }

        /// 写一个 detached 的 PowerShell：等本进程退出 → 覆盖 exe → 重启 → 清理自己
        private long _dlLastTicks;   // 最后一次收到数据的时刻（无进展看门狗用）
        private void StartReplaceAndExit(string self, string tmp)
        {
            int pid = Environment.ProcessId;
            string dir = Path.GetDirectoryName(tmp);
            string script = Path.Combine(dir, "apply-update.ps1");
            Func<string, string> Q = s => "'" + (s ?? "").Replace("'", "''") + "'";
            var sb = new StringBuilder();
            sb.AppendLine("$ErrorActionPreference='SilentlyContinue'");
            sb.AppendLine("$p=" + pid);
            sb.AppendLine("$src=" + Q(tmp));
            sb.AppendLine("$dst=" + Q(self));
            sb.AppendLine("try{ Wait-Process -Id $p -Timeout 180 }catch{}");
            sb.AppendLine("Start-Sleep -Milliseconds 800");
            sb.AppendLine("$ok=$false");
            sb.AppendLine("for($i=0;$i -lt 60;$i++){");
            sb.AppendLine("  try{ Copy-Item -LiteralPath $src -Destination $dst -Force -ErrorAction Stop; $ok=$true; break }catch{ Start-Sleep -Milliseconds 500 }");
            sb.AppendLine("}");
            sb.AppendLine("if($ok){ Start-Process -FilePath $dst }");
            sb.AppendLine("Start-Sleep -Milliseconds 1500");
            sb.AppendLine("Remove-Item -LiteralPath $src -Force");
            sb.AppendLine("Remove-Item -LiteralPath $PSCommandPath -Force");
            // powershell 5.1 读中文路径必须带 BOM
            File.WriteAllText(script, sb.ToString(), new UTF8Encoding(true));

            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System),
                                            @"WindowsPowerShell\v1.0\powershell.exe"),
                    Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + script + "\"",
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                Process.Start(psi);
            }
            catch { }

            // 先让结果回推到页面，再退出
            Task.Run(async () =>
            {
                await Task.Delay(1500);
                try { BeginInvoke(new Action(() => Application.Exit())); }
                catch { try { Application.Exit(); } catch { } }
            });
        }

        /// 可达性探测：HEAD 优先，服务器禁 HEAD 时退化为「只读响应头 + 少量首块」。
        /// 用于逐条检测频道，不下载整份流，也不解析正文。
        private async Task<object> ProbePlaylist(string url, int timeoutSec)
        {
            if (string.IsNullOrWhiteSpace(url)) return new { probe = false, ok = false, message = "地址为空" };
            if (!url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                !url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                return new { probe = true, ok = false, status = 0, message = "非 http(s) 地址，需原生通道" };

            int sec = Math.Min(Math.Max(timeoutSec, 2), 30);
            using (var cts = new CancellationTokenSource(TimeSpan.FromSeconds(sec)))
            {
                // 先 HEAD
                try
                {
                    using (var resp = await Http.SendAsync(BuildRequest(HttpMethod.Head, url),
                               HttpCompletionOption.ResponseHeadersRead, cts.Token))
                    {
                        if (resp.StatusCode != System.Net.HttpStatusCode.MethodNotAllowed &&
                            resp.StatusCode != System.Net.HttpStatusCode.NotImplemented)
                        {
                            long len = resp.Content.Headers.ContentLength ?? 0;
                            return new { probe = true, ok = resp.IsSuccessStatusCode,
                                          status = (int)resp.StatusCode, bytes = len,
                                          message = resp.IsSuccessStatusCode ? "" : resp.ReasonPhrase };
                        }
                    }
                }
                catch (OperationCanceledException) { return new { probe = true, ok = false, status = 0, message = "请求超时（" + sec + " 秒）" }; }
                catch (Exception ex) { return new { probe = true, ok = false, status = 0, message = ex.Message }; }

                // HEAD 被禁 → GET 只确认响应头，主动提前结束读取
                try
                {
                    using (var resp = await Http.SendAsync(BuildRequest(HttpMethod.Get, url),
                               HttpCompletionOption.ResponseHeadersRead, cts.Token))
                    {
                        long len = resp.Content.Headers.ContentLength ?? 0;
                        long head = 0;
                        if (resp.IsSuccessStatusCode)
                        {
                            try
                            {
                                using (var st = await resp.Content.ReadAsStreamAsync())
                                {
                                    var buf = new byte[2048];
                                    head = await st.ReadAsync(buf, 0, buf.Length, cts.Token);
                                    if (head < 0) head = 0;
                                }
                            }
                            catch { /* 流读取异常不影响可达结论 */ }
                        }
                        return new { probe = true, ok = resp.IsSuccessStatusCode,
                                      status = (int)resp.StatusCode,
                                      bytes = len > 0 ? len : head,
                                      message = resp.IsSuccessStatusCode ? "" : ("HTTP " + (int)resp.StatusCode + " " + resp.ReasonPhrase) };
                    }
                }
                catch (OperationCanceledException) { return new { probe = true, ok = false, status = 0, message = "请求超时（" + sec + " 秒）" }; }
                catch (Exception ex) { return new { probe = true, ok = false, status = 0, message = ex.Message }; }
            }
        }

        private static string DecodeBytes(byte[] bytes)
        {
            if (bytes.Length >= 3 && bytes[0] == 0xEF && bytes[1] == 0xBB && bytes[2] == 0xBF)
                return Encoding.UTF8.GetString(bytes, 3, bytes.Length - 3);
            string u = Encoding.UTF8.GetString(bytes);
            if (u.IndexOf('\uFFFD') >= 0)
            {
                try
                {
                    Encoding.RegisterProvider(System.Text.CodePagesEncodingProvider.Instance);
                    string g = Encoding.GetEncoding("GB18030").GetString(bytes);
                    if (g.IndexOf('\uFFFD') < 0) return g;
                }
                catch { }
            }
            return u;
        }

        /* ---------------- 窗口行为：全屏 / 媒体键 ---------------- */

        private async void OnNavigationCompleted(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            if (!e.IsSuccess) return;
            // 通知页面宿主已就绪
            try
            {
                await _web.CoreWebView2.ExecuteScriptAsync(
                    "window.__tvHostReady && window.__tvHostReady(); true;");
            }
            catch { }
        }

        private void OnFormKeyDown(object sender, KeyEventArgs e)
        {
            switch (e.KeyCode)
            {
                case Keys.F11:
                    ToggleFullscreen();
                    e.Handled = true; e.SuppressKeyPress = true;
                    break;
                case Keys.Escape:
                    if (_isFullscreen) { ToggleFullscreen(); e.Handled = true; }
                    break;
                case Keys.MediaNextTrack:
                    Send("next"); e.Handled = true; break;
                case Keys.MediaPreviousTrack:
                    Send("prev"); e.Handled = true; break;
                case Keys.MediaPlayPause:
                    Send("ok"); e.Handled = true; break;
                case Keys.VolumeUp:
                case Keys.VolumeDown:
                case Keys.VolumeMute:
                    e.Handled = true; break; // 交还系统处理
            }
        }

        private void Send(string code)
        {
            try { _web.CoreWebView2?.PostWebMessageAsJson("{\"type\":\"key\",\"code\":\"" + code + "\"}"); } catch { }
        }

        private void ToggleFullscreen()
        {
            if (!_isFullscreen)
            {
                _prevWindow = WindowState;
                _prevBounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
                FormBorderStyle = FormBorderStyle.None;
                WindowState = FormWindowState.Normal;
                Bounds = Screen.FromControl(this).Bounds;
                TopMost = true;
                _isFullscreen = true;
            }
            else
            {
                TopMost = false;
                FormBorderStyle = FormBorderStyle.Sizable;
                // 只还原 WindowState 是不够的：进全屏时 Bounds 被改成了整屏，
                // 退回 Normal 后窗口还是铺满屏幕。必须把矩形也放回去。
                try { Bounds = _prevBounds; } catch { }
                WindowState = _prevWindow;
                _isFullscreen = false;
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { _web?.Dispose(); }
            base.Dispose(disposing);
        }
    }

    /// 本地取流代理。
    /// 页面跑在 https://tvplayer.local 上，明文 http 源会被浏览器当「混合内容」直接拦掉
    /// （blockedReason=mixed-content），而健康检测走的是宿主 HttpClient，所以才出现
    /// 「列表显示 ✓、一播就网络中断」。Chromium 把 http://127.0.0.1 视为可信本地源，
    /// 不受混合内容限制，因此这里在本机起一个极简 HTTP 代理：页面请求
    /// http://127.0.0.1:端口/__proxy?u=<真实地址>，宿主代取并把 m3u8 里的子地址也改写成代理地址。
    internal static class MediaProxy
    {
        public static int Port { get; private set; }
        private static TcpListener _listener;
        private static readonly HttpClient Http = BuildHttp();

        private static HttpClient BuildHttp()
        {
            var handler = new HttpClientHandler
            {
                AllowAutoRedirect = true,
                AutomaticDecompression = System.Net.DecompressionMethods.All,
                UseCookies = false
            };
            var h = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(20) };
            // 不少 IPTV 源挑 UA，空 UA 或 curl 一律拒
            h.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36");
            h.DefaultRequestHeaders.TryAddWithoutValidation("Accept", "*/*");
            return h;
        }

        public static string BaseUrl { get { return "http://127.0.0.1:" + Port + "/__proxy?u="; } }

        public static void Start()
        {
            for (int p = 18765; p <= 18795 && _listener == null; p++)
            {
                try
                {
                    var l = new TcpListener(System.Net.IPAddress.Loopback, p);
                    l.Start();
                    _listener = l;
                    Port = p;
                }
                catch { }
            }
            if (_listener == null) return;
            Task.Run(AcceptLoop);
        }

        private static async Task AcceptLoop()
        {
            while (true)
            {
                TcpClient client;
                try { client = await _listener.AcceptTcpClientAsync(); }
                catch { break; }
                _ = Task.Run(() => HandleClient(client));
            }
        }

        private static async Task HandleClient(TcpClient client)
        {
            try
            {
                using (client)
                {
                    client.NoDelay = true;
                    var stream = client.GetStream();
                    string head = await ReadHead(stream);
                    if (head == null) return;
                    var lines = head.Split('\n');
                    var parts = lines[0].Trim().Split(' ');
                    string method = parts.Length > 0 ? parts[0].ToUpperInvariant() : "GET";
                    string path = parts.Length > 1 ? parts[1] : "/";
                    string range = null;
                    foreach (var line in lines)
                        if (line.StartsWith("Range:", StringComparison.OrdinalIgnoreCase)) range = line.Substring(6).Trim();

                    if (method == "OPTIONS") { await Write(stream, 204, "No Content", "text/plain", null, null); return; }
                    if (!path.StartsWith("/__proxy", StringComparison.Ordinal))
                    {
                        await Write(stream, 404, "Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("not found"), null);
                        return;
                    }

                    string target = "";
                    int qi = path.IndexOf("u=", StringComparison.Ordinal);
                    if (qi >= 0) target = Uri.UnescapeDataString(path.Substring(qi + 2));
                    if (!target.StartsWith("http", StringComparison.OrdinalIgnoreCase))
                    {
                        await Write(stream, 400, "Bad Request", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("缺少目标地址"), null);
                        return;
                    }

                    using var req = new HttpRequestMessage(HttpMethod.Get, target);
                    if (!string.IsNullOrWhiteSpace(range))
                    {
                        try { req.Headers.Range = System.Net.Http.Headers.RangeHeaderValue.Parse(range); } catch { }
                    }
                    req.Headers.Referrer = new Uri("http://127.0.0.1/");
                    using var resp = await Http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead);
                    byte[] bytes = await resp.Content.ReadAsByteArrayAsync();
                    string ctype = resp.Content.Headers.ContentType?.ToString() ?? "application/octet-stream";
                    if (IsPlaylist(ctype, bytes))
                    {
                        bytes = Encoding.UTF8.GetBytes(Rewrite(Encoding.UTF8.GetString(bytes), target));
                        ctype = "application/vnd.apple.mpegurl";
                    }
                    string cr = resp.Content.Headers.TryGetValues("Content-Range", out var crv) ? string.Join("", crv) : null;
                    await Write(stream, (int)resp.StatusCode, string.IsNullOrWhiteSpace(resp.ReasonPhrase) ? "OK" : resp.ReasonPhrase, ctype, bytes, cr);
                }
            }
            catch { }
        }

        private static async Task<string> ReadHead(NetworkStream stream)
        {
            var buf = new byte[1];
            var sb = new StringBuilder();
            int matched = 0;
            int total = 0;
            while (total < 16384)
            {
                int n;
                try { n = await stream.ReadAsync(buf, 0, 1); }
                catch { return null; }
                if (n <= 0) return sb.Length > 0 ? sb.ToString() : null;
                total++;
                char c = (char)buf[0];
                sb.Append(c);
                if (c == '\r') matched = matched == 0 ? 1 : matched;
                else if (c == '\n' && matched == 1) { matched = 2; if (sb.ToString().EndsWith("\r\n\r\n", StringComparison.Ordinal)) return sb.ToString(); }
                else matched = 0;
                if (matched == 2) matched = 0;
            }
            return sb.ToString();
        }

        private static async Task Write(NetworkStream stream, int code, string reason, string ctype, byte[] body, string contentRange)
        {
            body = body ?? Array.Empty<byte>();
            var sb = new StringBuilder();
            sb.Append("HTTP/1.1 ").Append(code).Append(' ').Append(reason).Append("\r\n");
            sb.Append("Content-Type: ").Append(ctype).Append("\r\n");
            sb.Append("Content-Length: ").Append(body.Length).Append("\r\n");
            sb.Append("Access-Control-Allow-Origin: *\r\n");
            sb.Append("Access-Control-Allow-Headers: Range, Origin, Accept, Content-Type\r\n");
            sb.Append("Access-Control-Expose-Headers: Content-Length, Content-Range, Accept-Ranges\r\n");
            sb.Append("Accept-Ranges: bytes\r\n");
            if (!string.IsNullOrWhiteSpace(contentRange)) sb.Append("Content-Range: ").Append(contentRange).Append("\r\n");
            sb.Append("Cache-Control: no-store\r\n");
            sb.Append("Connection: close\r\n\r\n");
            byte[] headBytes = Encoding.ASCII.GetBytes(sb.ToString());
            await stream.WriteAsync(headBytes, 0, headBytes.Length);
            if (body.Length > 0) await stream.WriteAsync(body, 0, body.Length);
            try { await stream.FlushAsync(); } catch { }
        }

        private static bool IsPlaylist(string contentType, byte[] bytes)
        {
            if (!string.IsNullOrEmpty(contentType) && contentType.IndexOf("mpegurl", StringComparison.OrdinalIgnoreCase) >= 0) return true;
            if (bytes == null || bytes.Length < 7) return false;
            string head = Encoding.ASCII.GetString(bytes, 0, Math.Min(bytes.Length, 32)).TrimStart();
            return head.StartsWith("#EXTM3U", StringComparison.Ordinal);
        }

        /// m3u8 里的每个 URI 都换成代理地址；不改写的话 hls.js 会拿代理地址当基准解析相对路径，拼出错误 URL
        private static string Rewrite(string text, string baseUrl)
        {
            Uri.TryCreate(baseUrl, UriKind.Absolute, out var baseUri);
            var sb = new StringBuilder(text.Length + 2048);
            foreach (var raw in text.Replace("\r\n", "\n").Split('\n'))
            {
                string line = raw;
                if (line.Trim().Length == 0) { sb.Append('\n'); continue; }
                if (line.TrimStart().StartsWith("#", StringComparison.Ordinal))
                {
                    sb.Append(System.Text.RegularExpressions.Regex.Replace(line, "URI=\"([^\"]+)\"", m =>
                    {
                        var abs = Resolve(baseUri, m.Groups[1].Value);
                        return abs == null ? m.Value : "URI=\"" + BaseUrl + Uri.EscapeDataString(abs) + "\"";
                    }));
                    sb.Append('\n');
                    continue;
                }
                var uri = Resolve(baseUri, line.Trim());
                sb.Append(uri == null ? line : BaseUrl + Uri.EscapeDataString(uri)).Append('\n');
            }
            return sb.ToString();
        }

        private static string Resolve(Uri baseUri, string value)
        {
            if (string.IsNullOrWhiteSpace(value)) return null;
            if (Uri.TryCreate(value, UriKind.Absolute, out var abs)) return abs.ToString();
            if (baseUri != null && Uri.TryCreate(baseUri, value, out var rel)) return rel.ToString();
            return null;
        }
    }
}
