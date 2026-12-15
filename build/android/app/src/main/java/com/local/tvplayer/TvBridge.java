package com.local.tvplayer;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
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
                back(key, "{\"ok\":true,\"platform\":\"android-tv\"}");
                break;
            default:
                back(key, "{\"ok\":false,\"message\":\"未知宿主调用：" + esc(name) + "\"}");
        }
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
            c.setRequestProperty("User-Agent", "TvLivePlayer/1.0");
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
