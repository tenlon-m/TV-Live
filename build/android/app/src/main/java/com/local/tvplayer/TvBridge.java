package com.local.tvplayer;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;

/**
 * 暴露给页面的原生桥（JS 侧 window.NativeHost）。
 * 与 Windows 宿主共用同一套消息约定，因此共用核心里的 TVBridge 不需要按平台分叉：
 *   JS → NativeHost.invoke(name, payloadJson, key)
 *   宿主 → window.__tvResolveB64(base64(key), base64(resultJson))
 */
public class TvBridge {

    private final MainActivity act;
    private final WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());

    public TvBridge(MainActivity act, WebView web) {
        this.act = act;
        this.web = web;
    }

    @JavascriptInterface
    public String platformName() {
        return "android-tv";
    }

    /** Media3 原生播放可用 */
    @JavascriptInterface
    public boolean attachPlayer() {
        return true;
    }

    @JavascriptInterface
    public void invoke(final String name, final String argJson, final String key) {
        if (TextUtils.isEmpty(key)) return;
        try {
            handle(name, argJson, key);
        } catch (Exception e) {
            back(key, "{\"ok\":false,\"message\":\"" + esc(String.valueOf(e.getMessage())) + "\"}");
        }
    }

    private void handle(final String name, final String argJson, final String key) {
        JSONObject arg = parse(argJson);
        switch (name) {
            case "fetchPlaylist": {
                final String url = arg.optString("url", "");
                new Thread(() -> {
                    String r = loadPlaylist(url);
                    back(key, r);
                }).start();
                break;
            }
            // 可达性探测：Windows 宿主一直有 probePlaylist，安卓这里漏了，
            // 导致页面的「校验已导入源」把所有频道都判成异常（未知宿主调用：probePlaylist）。
            case "probePlaylist": {
                final String url = arg.optString("url", "");
                final int sec = arg.optInt("timeoutSec", 8);
                new Thread(() -> back(key, probePlaylist(url, sec))).start();
                break;
            }
            // 用系统浏览器打开外链：WebView 里 window.open 没被宿主接管，点了全无反应
            case "openExternal": {
                final String url = arg.optString("url", "");
                if (TextUtils.isEmpty(url)) { back(key, "{\"ok\":false,\"message\":\"地址为空\"}"); break; }
                final String k = key;
                ui.post(() -> {
                    try {
                        Intent it = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        act.startActivity(it);
                        back(k, "{\"ok\":true}");
                    } catch (Exception e) {
                        back(k, "{\"ok\":false,\"message\":" + quote("无法打开浏览器：" + e.getMessage()) + "}");
                    }
                });
                break;
            }
            case "attachPlayer": {
                String url = arg.optString("url", "");
                act.runOnUiThread(() -> act.attachNativePlayer(url));
                back(key, "{\"handled\":true,\"engine\":\"Media3\"}");
                break;
            }
            case "detachPlayer": {
                act.runOnUiThread(act::detachNativePlayer);
                back(key, "{\"handled\":true}");
                break;
            }
            case "playRtsp": {
                // rtsp/rtmp 浏览器与 hls.js 都不能处理，直接交给 Media3
                String url = arg.optString("url", "");
                act.runOnUiThread(() -> act.attachNativePlayer(url));
                back(key, "{\"handled\":true,\"engine\":\"Media3\",\"url\":" + quote(url) + "}");
                break;
            }
            case "playDvb": {
                back(key, "{\"handled\":false,\"message\":" + quote(
                        "卫星接收卡（dvb://）需要对接具体中间件/解密卡。接入方式有两种：" +
                                "1) 由卡厂本地服务输出 http 单播 TS 或 HLS 地址后直接导入；" +
                                "2) 在 TvBridge.handle 的 playDvb 分支里调用卡的 SDK，把 dvb:// 转成本地可播地址并返回 {handled:true,url:…}。") + "}");
                break;
            }
            case "playIptv": {
                String url = arg.optString("url", "");
                if (url.startsWith("rtp://") || url.startsWith("udp://")) {
                    // Media3 无原生 UDP TS 源，需转流；此处给出明确指引
                    back(key, "{\"handled\":false,\"message\":" + quote(
                            "组播（iptv:// 或 rtp://）需要本机加入 IGMP 组并把 UDP TS 转成本地 HLS。" +
                                    "推荐在盒子/路由器侧用 igmpproxy + FFmpeg 转流（-i udp://… -f hls …），再把生成的 m3u8 导入本软件；" +
                                    "或在 TvBridge.handle 的 playIptv 分支接入自己的组播播放器。") + "}");
                } else {
                    act.runOnUiThread(() -> act.attachNativePlayer(url));
                    back(key, "{\"handled\":true,\"engine\":\"Media3\",\"url\":" + quote(url) + "}");
                }
                break;
            }
            case "openFile": {
                back(key, "{\"fallback\":true,\"message\":\"安卓端请用页面内的文件选择器（系统 SAF 已接通）。\"}");
                break;
            }
            case "setVolume":
                back(key, "{\"ok\":true}");
                break;
            case "ping":
                back(key, "{\"ok\":true,\"platform\":\"android-tv\",\"variant\":\"" + BuildConfig.VARIANT
                        + "\",\"version\":\"" + BuildConfig.VERSION_NAME + "\"}");
                break;
            // 版本检测与自更新：查 GitHub 最新 release，下载 apk 后拉起系统安装器
            case "checkUpdate": {
                final String repo = arg.optString("repo", "tenlon-m/TV-Live");
                new Thread(() -> back(key, checkUpdateJson(repo))).start();
                break;
            }
            case "downloadUpdate": {
                final String dUrl = arg.optString("url", "");
                final String dName = arg.optString("name", "TVLivePlayer-Android.apk");
                new Thread(() -> back(key, downloadApk(dUrl, dName))).start();
                break;
            }
            default:
                back(key, "{\"ok\":false,\"message\":\"未知宿主调用：" + esc(name) + "\"}");
        }
    }

    /* ==================== 可达性探测（与 Windows 端逐条对齐） ====================
     * 规则必须和 Program.cs 的 ProbePlaylist 完全一致，否则同一份清单在两端
     * 会得出不同结论：HEAD 优先进不下载正文；服务器禁 HEAD（405/501）时退 GET，
     * 只读前 2KB 就断开；非 2xx 原样把状态码交回页面 classify 判定。
     * UA 也沿用 Windows 那一串——部分源按 UA 分流，两端不一致会一边通一边 403。
     */
    private static final String PROBE_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) " +
                    "Chrome/120.0 Safari/537.36 TvPlayer/1.0";

    private static String probePlaylist(String url, int timeoutSec) {
        if (TextUtils.isEmpty(url)) return probeJson(false, 0, 0, "地址为空");
        if (!url.regionMatches(true, 0, "http://", 0, 7) && !url.regionMatches(true, 0, "https://", 0, 8)) {
            return probeJson(false, 0, 0, "非 http(s) 地址，需原生通道");
        }
        final int sec = Math.min(Math.max(timeoutSec, 2), 30);
        final int ms = sec * 1000;

        // 1) HEAD：只拿响应头，不取正文
        HttpURLConnection c = null;
        try {
            c = openProbeConn(url, "HEAD", ms);
            int code = c.getResponseCode();
            if (code != 405 && code != 501) {
                boolean ok = code >= 200 && code < 300;
                return probeJson(ok, code, headerLen(c), ok ? "" : ("HTTP " + code + " " + safeReason(c)));
            }
        } catch (java.net.SocketTimeoutException e) {
            return probeJson(false, 0, 0, "请求超时（" + sec + " 秒）");
        } catch (Exception e) {
            return probeJson(false, 0, 0, msgOf(e));
        } finally {
            if (c != null) c.disconnect();
        }

        // 2) HEAD 被禁 → GET 只看响应头与前 2KB，随即断开
        c = null;
        try {
            c = openProbeConn(url, "GET", ms);
            int code = c.getResponseCode();
            boolean ok = code >= 200 && code < 300;
            long len = headerLen(c);
            long head = 0;
            if (ok) {
                InputStream in = null;
                try {
                    in = c.getInputStream();
                    byte[] buf = new byte[2048];
                    head = in.read(buf);
                    if (head < 0) head = 0;
                } catch (Exception ignore) {
                    // 读流异常不影响「可达」结论（与 Windows 端一致）
                } finally {
                    if (in != null) { try { in.close(); } catch (Exception ignore) { } }
                }
            }
            return probeJson(ok, code, len > 0 ? len : head, ok ? "" : ("HTTP " + code + " " + safeReason(c)));
        } catch (java.net.SocketTimeoutException e) {
            return probeJson(false, 0, 0, "请求超时（" + sec + " 秒）");
        } catch (Exception e) {
            return probeJson(false, 0, 0, msgOf(e));
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** 探测用连接：手动跟随 3xx（HttpURLConnection 不会跨协议跟随，http→https 很常见） */
    private static HttpURLConnection openProbeConn(String url, String method, int ms) throws Exception {
        String cur = url;
        for (int hop = 0; hop < 4; hop++) {
            HttpURLConnection c = (HttpURLConnection) new URL(cur).openConnection();
            c.setConnectTimeout(ms);
            c.setReadTimeout(ms);
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent", PROBE_UA);
            c.setRequestProperty("Accept", "*/*");
            c.setRequestProperty("Connection", "close");
            try { c.setRequestMethod(method); } catch (Exception ignore) { }
            int code = c.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (TextUtils.isEmpty(loc)) throw new IllegalStateException("重定向缺少 Location");
                cur = new URL(new URL(cur), loc).toString();
                continue;
            }
            return c;
        }
        throw new IllegalStateException("重定向次数过多");
    }

    private static long headerLen(HttpURLConnection c) {
        try {
            String v = c.getHeaderField("Content-Length");
            if (TextUtils.isEmpty(v)) return 0;
            return Long.parseLong(v.trim());
        } catch (Exception e) {
            return 0;
        }
    }

    private static String safeReason(HttpURLConnection c) {
        try {
            String m = c.getResponseMessage();
            return m == null ? "" : m;
        } catch (Exception e) {
            return "";
        }
    }

    private static String msgOf(Exception e) {
        if (e == null) return "连接失败";
        String m = String.valueOf(e.getMessage());
        if (TextUtils.isEmpty(m) || "null".equals(m)) m = e.getClass().getSimpleName();
        return m.length() > 120 ? m.substring(0, 120) : m;
    }

    private static String probeJson(boolean ok, int status, long bytes, String message) {
        JSONObject o = new JSONObject();
        try {
            o.put("probe", true);
            o.put("ok", ok);
            o.put("status", status);
            o.put("bytes", bytes);
            o.put("message", message == null ? "" : message);
        } catch (Exception ignore) { }
        return o.toString();
    }

    /** 原生网络拉取清单：不受 WebView 同源限制，可直连内网 IPTV 服务 */
    private static String loadPlaylist(String url) {
        if (TextUtils.isEmpty(url)) return "{\"ok\":false,\"message\":\"地址为空\"}";
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            return "{\"ok\":false,\"message\":\"仅支持 http(s) 清单地址\"}";
        }
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            c.setInstanceFollowRedirects(true);
            c.setRequestProperty("User-Agent", PROBE_UA);
            int code = c.getResponseCode();
            if (code < 200 || code >= 400) {
                return "{\"ok\":false,\"message\":\"HTTP " + code + " " + esc(String.valueOf(c.getResponseMessage())) + "\"}";
            }
            InputStream in = c.getInputStream();
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n, total = 0;
            while ((n = in.read(buf)) > 0 && total < 48 * 1024 * 1024) {
                bos.write(buf, 0, n);
                total += n;
            }
            in.close();
            JSONObject r = new JSONObject();
            r.put("text", decodeSmart(bos.toByteArray()));
            r.put("length", total);
            return r.toString();
        } catch (Exception e) {
            return "{\"ok\":false,\"message\":\"拉取失败：" + esc(String.valueOf(e.getMessage())) + "\"}";
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** 拉取 GitHub 最新 release（子线程调用），返回给前端的结构与 Windows 宿主保持一致 */
    private String checkUpdateJson(String repo) {
        HttpURLConnection c = null;
        try {
            URL u = new URL("https://api.github.com/repos/" + repo + "/releases/latest");
            c = (HttpURLConnection) u.openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            c.setInstanceFollowRedirects(true);
            c.setRequestProperty("User-Agent", "TvLivePlayer/" + BuildConfig.VERSION_NAME);
            c.setRequestProperty("Accept", "application/vnd.github+json");
            int code = c.getResponseCode();
            if (code == 404) return "{\"ok\":false,\"message\":\"仓库或 Release 不存在（HTTP 404）\"}";
            if (code == 403) return "{\"ok\":false,\"message\":\"触发 GitHub 访问频率限制（HTTP 403），请稍后再试\"}";
            if (code < 200 || code >= 300) return "{\"ok\":false,\"message\":\"检测失败：HTTP " + code + "\"}";
            InputStream in = c.getInputStream();
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            in.close();
            JSONObject src = new JSONObject(new String(bos.toByteArray(), Charset.forName("UTF-8")));
            JSONObject out = new JSONObject();
            out.put("ok", true);
            out.put("tag", src.optString("tag_name", ""));
            out.put("name", src.optString("name", ""));
            out.put("body", src.optString("body", ""));
            out.put("page", src.optString("html_url", ""));
            JSONArray inArr = src.optJSONArray("assets");
            JSONArray arr = new JSONArray();
            if (inArr != null) {
                for (int i = 0; i < inArr.length(); i++) {
                    JSONObject a = inArr.optJSONObject(i);
                    if (a == null) continue;
                    JSONObject o = new JSONObject();
                    o.put("name", a.optString("name", ""));
                    o.put("size", a.optLong("size", 0));
                    o.put("url", a.optString("browser_download_url", ""));
                    arr.put(o);
                }
            }
            out.put("assets", arr);
            return out.toString();
        } catch (Exception e) {
            return "{\"ok\":false,\"message\":\"检测失败：" + esc(String.valueOf(e.getMessage())) + "\"}";
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** 下载新版 apk 到应用私有目录，完成后在主线程拉起系统安装器（子线程调用） */
    private String downloadApk(String url, String name) {
        if (TextUtils.isEmpty(url) || !url.startsWith("https://")) {
            return "{\"ok\":false,\"message\":\"下载地址无效\"}";
        }
        if (name == null || !name.toLowerCase().endsWith(".apk")) name = "TVLivePlayer-Android.apk";
        // 变体闸门（页面已按变体挑包，这里是第二道）：标准版不装兼容版、兼容版不装标准版
        boolean wantLite = "lite".equals(BuildConfig.VARIANT);
        boolean liteName = name.toLowerCase().contains("lite");
        if (wantLite != liteName) {
            return "{\"ok\":false,\"message\":\"安装包变体不匹配（当前是"
                    + (wantLite ? "兼容版" : "标准版") + "），已拒绝下载安装\"}";
        }
        File dir = new File(act.getExternalFilesDir(null), "update");
        if (!dir.exists() && !dir.mkdirs()) dir = new File(act.getCacheDir(), "update");
        if (!dir.exists()) dir.mkdirs();
        File out = new File(dir, name);
        HttpURLConnection c = null;
        FileOutputStream fos = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setInstanceFollowRedirects(true);
            c.setRequestProperty("User-Agent", "TvLivePlayer/" + BuildConfig.VERSION_NAME);
            int code = c.getResponseCode();
            if (code < 200 || code >= 300) return "{\"ok\":false,\"message\":\"下载失败：HTTP " + code + "\"}";
            InputStream in = c.getInputStream();
            fos = new FileOutputStream(out);
            byte[] buf = new byte[81920];
            int n;
            long got = 0;
            while ((n = in.read(buf)) > 0) { fos.write(buf, 0, n); got += n; }
            fos.close();
            fos = null;
            in.close();
            if (got < 512 * 1024) {
                out.delete();
                return "{\"ok\":false,\"message\":\"安装包不完整（" + got + " 字节），请重试\"}";
            }
            final File apk = out;
            ui.post(() -> act.installApk(apk));
            return "{\"ok\":true,\"bytes\":" + got + ",\"path\":" + quote(out.getAbsolutePath())
                    + ",\"message\":" + quote("安装包已下载，请在系统弹出的安装界面点「安装」") + "}";
        } catch (Exception e) {
            return "{\"ok\":false,\"message\":\"下载失败：" + esc(String.valueOf(e.getMessage())) + "\"}";
        } finally {
            if (fos != null) { try { fos.close(); } catch (Exception ignore) { } }
            if (c != null) c.disconnect();
        }
    }

    /** UTF-8 优先，出现替换字符则按 GB18030 重试（国内 IPTV 清单常见 GBK 编码） */
    public static String decodeForBridge(byte[] bytes) {
        return decodeSmart(bytes);
    }

    private static String decodeSmart(byte[] bytes) {
        if (bytes.length >= 3 && (bytes[0] & 0xFF) == 0xEF && (bytes[1] & 0xFF) == 0xBB && (bytes[2] & 0xFF) == 0xBF) {
            return new String(bytes, 3, bytes.length - 3, Charset.forName("UTF-8"));
        }
        String u = new String(bytes, Charset.forName("UTF-8"));
        if (u.indexOf('\uFFFD') < 0) return u;
        try {
            String g = new String(bytes, Charset.forName("GB18030"));
            if (g.indexOf('\uFFFD') < 0) return g;
        } catch (Exception ignore) { }
        return u;
    }

    /** 结果经 base64 回推，避免把清单正文当 JS 源码执行带来的转义与注入风险 */
    private void back(final String key, final String resultJson) {
        final String k64 = b64(key), r64 = b64(resultJson);
        final String js = "window.__tvResolveB64 && window.__tvResolveB64(" + quote(k64) + "," + quote(r64) + ");";
        ui.post(() -> web.evaluateJavascript(js, null));
    }

    private static String b64(String s) {
        return Base64.encodeToString(s.getBytes(java.nio.charset.StandardCharsets.UTF_8), Base64.NO_WRAP);
    }

    private static JSONObject parse(String s) {
        try { return new JSONObject(TextUtils.isEmpty(s) ? "{}" : s); }
        catch (Exception e) { return new JSONObject(); }
    }

    private static String quote(String s) {
        return JSONObject.quote(s == null ? "" : s);
    }

    private static String esc(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("\r", "");
    }
}
