package com.local.tvplayer;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.ActivityCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * 安卓电视端宿主。界面与播放逻辑完全复用 Windows 版同一套 Web 核心（assets/www）。
 * 本类只负责：窗口与沉浸全屏、遥控器按键路由、系统文件选择器（SAF）、
 * 原生网络拉取与 Media3 原生播放接管的入口。
 */
public class MainActivity extends Activity {

    private static final int REQ_FILE = 4201;

    private WebView web;
    private FrameLayout root;
    private NativePlayerLayer nativeLayer;
    private ValueCallback<Uri[]> pendingFileCallback;

    /* HTML5 视频全屏（网页 requestFullscreen 由 WebView 触发 onShowCustomView） */
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCb;
    private FrameLayout fullscreenMask;
    private int origOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        // HTML5 全屏容器：盖住 WebView（在 nativeLayer 之下，原生播放层优先级更高）
        fullscreenMask = new FrameLayout(this);
        fullscreenMask.setBackgroundColor(0xFF000000);
        fullscreenMask.setVisibility(View.GONE);
        root.addView(fullscreenMask, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        // 禁用缩放：默认开启的双击/捏合缩放会和页面自身的「双击全屏」手势抢事件，
        // 关掉后触屏双击才会完整派发为两次 click，交给页面的双击逻辑处理。
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        web.setBackgroundColor(0xFF080D1A);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String sch = u.getScheme();
                // 页面内导航留在应用里；dvb/iptv 等自定义协议由 JS 侧处理
                return !("http".equals(sch) || "https".equals(sch) || "file".equals(sch));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                // 通知页面：宿主已就绪（与 Windows 一致）
                view.evaluateJavascript("window.__tvHostReady && window.__tvHostReady();", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                pendingFileCallback = callback;
                Intent it = new Intent(Intent.ACTION_GET_CONTENT);
                it.addCategory(Intent.CATEGORY_OPENABLE);
                it.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(it, "选择频道清单文件"), REQ_FILE);
                } catch (Exception e) {
                    pendingFileCallback = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }

            @Override
            public void onPermissionRequest(android.webkit.PermissionRequest request) {
                request.grant(request.getResources());
            }

            /* ---- HTML5 视频全屏：手机/平板双击画面进入，返回键退出 ---- */
            @Override
            public void onShowCustomView(View view, WebChromeClient.CustomViewCallback callback) {
                if (customView != null) { callback.onCustomViewHidden(); return; }
                customView = view;
                customViewCb = callback;
                fullscreenMask.addView(view, new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
                fullscreenMask.setVisibility(View.VISIBLE);
                web.setVisibility(View.GONE);
                origOrientation = getRequestedOrientation();
                // 全屏播放按主流习惯转横屏；竖屏内容退出后自动恢复
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                applyImmersive();
            }

            @Override
            public void onHideCustomView() {
                exitCustomView();
            }
        });

        web.addJavascriptInterface(new TvBridge(this, web), "NativeHost");
        nativeLayer = new NativePlayerLayer(this, root);

        warnIfWebViewTooOld();
        goHome();
        applyImmersive();
        handleIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    private void goHome() {
        web.loadUrl("file:///android_asset/www/tv-live-player.html");
    }

    /** 从文件管理器「用其他应用打开」m3u 时，把内容直接交给页面导入 */
    private void handleIntent(Intent intent) {
        if (intent == null || intent.getData() == null) return;
        Uri uri = intent.getData();
        readFileAndPush(uri, "外部清单");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, @Nullable Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE) {
            if (pendingFileCallback == null) return;
            Uri uri = (resultCode == RESULT_OK && data != null) ? data.getData() : null;
            if (uri != null) {
                // 走原生读取通道，读取完成后由 JS 解析（比塞给 WebView 的文件句柄更可靠）
                readFileAndPush(uri, getDisplayName(uri));
                pendingFileCallback.onReceiveValue(new Uri[]{uri});
            } else {
                pendingFileCallback.onReceiveValue(null);
            }
            pendingFileCallback = null;
        }
    }

    /** 读取 SAF/content URI 的文本内容，base64 后推给页面 */
    private void readFileAndPush(final Uri uri, final String displayName) {
        new Thread(() -> {
            String text;
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) throw new IllegalStateException("无法打开该文件");
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n, total = 0;
                while ((n = in.read(buf)) > 0 && total < 48 * 1024 * 1024) {
                    bos.write(buf, 0, n);
                    total += n;
                }
                text = TvBridge.decodeForBridge(bos.toByteArray());
            } catch (Exception e) {
                text = null;
            }
            final String payload = text;
            runOnUiThread(() -> {
                if (payload == null) {
                    toast("读取失败：" + displayName);
                    return;
                }
                String js = "window.__tvHostFile && window.__tvHostFile("
                        + JSONObject.quote(displayName) + ","
                        + JSONObject.quote(android.util.Base64.encodeToString(
                                payload.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                                android.util.Base64.NO_WRAP)) + ");";
                web.evaluateJavascript(js, null);
            });
        }).start();
    }

    private String getDisplayName(Uri uri) {
        try (android.database.Cursor c = getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME);
                if (i >= 0) return c.getString(i);
            }
        } catch (Exception ignore) { }
        String last = uri.getLastPathSegment();
        return last == null ? "清单文件" : last;
    }

    private void toast(String msg) {
        android.widget.Toast.makeText(this, msg, android.widget.Toast.LENGTH_SHORT).show();
    }

    /* 页面核心脚本用了 async/await（ES2017）：系统 WebView 低于 Chrome 55 会整段解析失败，
       表现为打开就白屏。安卓 6.0 出厂自带的是 Chrome 44，必须靠「Android System WebView」
       或 Chrome 更新（可在应用商店更新）；CSS 的 flex gap 需 84 以上，低版本界面会略挤但不影响播放。
       这里只做提醒，不做拦截——升级 WebView 后同一安装包即可正常使用。
       兼容版（lite）已经把脚本转成 ES5 并带 core-js polyfill，门槛降到 Chrome 40 左右，
       所以两个变体的提醒阈值分开。 */
    private void warnIfWebViewTooOld() {
        try {
            String ua = web.getSettings().getUserAgentString();
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d+)")
                    .matcher(ua == null ? "" : ua);
            if (!m.find()) return;
            int major = Integer.parseInt(m.group(1));
            boolean lite = "lite".equals(BuildConfig.VARIANT);
            if (lite && major < 40) {
                android.widget.Toast.makeText(this,
                        "系统 WebView 过旧（Chrome/" + major + "），兼容版也跑不动。"
                                + "建议把车机系统升级，或改用电视盒子 / 电脑版播放器",
                        android.widget.Toast.LENGTH_LONG).show();
            } else if (!lite && major < 55) {
                android.widget.Toast.makeText(this,
                        "系统 WebView 过旧（Chrome/" + major + "），界面可能白屏。"
                                + "请到应用商店更新「Android System WebView」或 Chrome（需 55 以上，推荐 84+）；"
                                + "若升不了，请改用本软件的「兼容版」安装包",
                        android.widget.Toast.LENGTH_LONG).show();
            }
        } catch (Exception ignore) { }
    }

    /* ---------------- 应用内更新：拉起系统安装器 ---------------- */

    /** TvBridge 下载完 apk 后回调到这里：授权未知来源 → FileProvider 转 content:// → 调系统安装界面 */
    public void installApk(java.io.File apk) {
        try {
            if (!apk.exists() || apk.length() < 512 * 1024) {
                toast("安装包不可用，请重新下载");
                return;
            }
            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                toast("请先允许本程序「安装未知应用」，返回后再点一次下载");
                startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())));
                return;
            }
            Uri uri = androidx.core.content.FileProvider.getUriForFile(
                    this, getPackageName() + ".fileprovider", apk);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            toast("打开安装界面失败：" + e.getMessage());
        }
    }

    /* ---------------- 遥控器 / 键盘 ---------------- */

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        // 返回键：HTML5 全屏 → 原生播放层 → 问网页（CSS 兜底全屏/弹窗由页面消费）→ 网页后退/退出
        if (event.getAction() == KeyEvent.ACTION_DOWN && event.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            if (customView != null) { exitCustomView(); return true; }
            if (nativeLayer != null && nativeLayer.isVisible()) { detachNativePlayer(); return true; }
            web.evaluateJavascript(
                "(function(){window.__backHandled=false;try{window.TVBridge&&TVBridge.hostKey('back');}catch(e){}return !!window.__backHandled;})()",
                v -> {
                    boolean handled = v != null && v.replace("\"", "").trim().equals("true");
                    if (!handled) {
                        if (web != null && web.canGoBack()) web.goBack(); else finish();
                    }
                });
            return true;
        }
        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            String code = keyToCode(event.getKeyCode());
            if (code != null && event.getKeyCode() != KeyEvent.KEYCODE_BACK) {
                // 无专用快进快退键的遥控器：方向键长按（连发）转成时移 seek
                // 短按 → = 跳控制栏（保留导航通道）；长按 → = 快进；短/长按 ← = 快退
                if ("right".equals(code) && event.getRepeatCount() > 0) code = "ff";
                else if ("left".equals(code) && event.getRepeatCount() > 0) code = "rw";
                // OK 长按（约 0.5 秒）= 全屏切换；短按仍是确认/播放暂停；后续连发吞掉防反复切换
                else if ("ok".equals(code) && event.getRepeatCount() == 1) code = "oklong";
                else if ("ok".equals(code) && event.getRepeatCount() > 1) return true;
                web.evaluateJavascript("window.TVBridge && TVBridge.hostKey(" + JSONObject.quote(code) + ");", null);
                if ("up".equals(code) || "down".equals(code) || "left".equals(code) || "right".equals(code)) {
                    return true; // 方向键由页面焦点管理处理，避免 WebView 自行滚动
                }
            }
        }
        return super.dispatchKeyEvent(event);
    }

    private static String keyToCode(int keyCode) {
        switch (keyCode) {
            case KeyEvent.KEYCODE_DPAD_UP: return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_SPACE: return "ok";
            case KeyEvent.KEYCODE_BACK:
            case KeyEvent.KEYCODE_ESCAPE: return "back";
            case KeyEvent.KEYCODE_MENU:
            case KeyEvent.KEYCODE_INFO:
            case KeyEvent.KEYCODE_SETTINGS: return "menu";
            case KeyEvent.KEYCODE_MEDIA_NEXT:
            case KeyEvent.KEYCODE_CHANNEL_UP: return "next";
            case KeyEvent.KEYCODE_MEDIA_PREVIOUS:
            case KeyEvent.KEYCODE_CHANNEL_DOWN: return "prev";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_MEDIA_PLAY:
            case KeyEvent.KEYCODE_MEDIA_PAUSE: return "playpause";
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: return "ff";
            case KeyEvent.KEYCODE_MEDIA_REWIND: return "rw";
            case KeyEvent.KEYCODE_MEDIA_SKIP_FORWARD: return "next";
            case KeyEvent.KEYCODE_MEDIA_SKIP_BACKWARD: return "prev";
            case KeyEvent.KEYCODE_MUTE: return "mute";
            default: return null;
        }
    }

    @Override
    public void onBackPressed() {
        if (customView != null) { exitCustomView(); return; }
        if (nativeLayer != null && nativeLayer.isVisible()) { detachNativePlayer(); return; }
        if (web != null && web.canGoBack()) { web.goBack(); return; }
        super.onBackPressed();
    }

    /* ---------------- HTML5 视频全屏 ---------------- */

    private void exitCustomView() {
        if (customView == null) return;
        try { fullscreenMask.removeView(customView); } catch (Exception ignored) { }
        fullscreenMask.setVisibility(View.GONE);
        web.setVisibility(View.VISIBLE);
        setRequestedOrientation(origOrientation);
        WebChromeClient.CustomViewCallback cb = customViewCb;
        customView = null; customViewCb = null;
        if (cb != null) { try { cb.onCustomViewHidden(); } catch (IllegalStateException ignored) { } }
        applyImmersive();
    }

    /* ---------------- 原生播放接管 ---------------- */

    void attachNativePlayer(String url) {
        if (nativeLayer != null) nativeLayer.attach(url);
        web.evaluateJavascript("document.body.classList.add('native-video');", null);
    }

    void detachNativePlayer() {
        if (nativeLayer != null) nativeLayer.hide();
        web.evaluateJavascript("document.body.classList.remove('native-video');", null);
    }

    /* ---------------- 全屏沉浸 ---------------- */

    private void applyImmersive() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (c != null) {
            c.hide(WindowInsetsCompat.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override
    protected void onPause() {
        if (customView != null) exitCustomView(); // 切后台先退网页全屏，恢复后画面回到界面
        super.onPause();
        web.onPause();
        if (nativeLayer != null) nativeLayer.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        applyImmersive();
    }

    @Override
    protected void onDestroy() {
        if (nativeLayer != null) nativeLayer.release();
        web.destroy();
        super.onDestroy();
    }
}
