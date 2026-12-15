package com.local.tvplayer;

import android.content.Context;
import android.net.Uri;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.ui.PlayerView;

/**
 * Media3 / ExoPlayer 原生播放表面。
 * 用途：hls.js 搞不定的场景——电视盒子硬件解码、RTSP/RTMP、高码率 TS、
 * 以及部分机型 WebView 解码能力弱的情况。
 * JS 侧通过 TVBridge.attachNativePlayer(url) 切到这里，hide() 交还给 WebView。
 */
public class NativePlayerLayer {

    private final Context ctx;
    private final ViewGroup root;
    private FrameLayout container;
    private PlayerView playerView;
    private TextView info;
    private ExoPlayer player;
    private boolean visible = false;

    public NativePlayerLayer(Context ctx, ViewGroup root) {
        this.ctx = ctx;
        this.root = root;
    }

    private void ensureViews() {
        if (container != null) return;
        container = new FrameLayout(ctx);
        container.setBackgroundColor(0xFF000000);
        container.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        playerView = new PlayerView(ctx);
        playerView.setUseController(true);
        playerView.setShutterBackgroundColor(0xFF000000);
        // 遥控器交给 PlayerView 自带的控制条处理进度/音量显示
        container.addView(playerView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        info = new TextView(ctx);
        info.setTextColor(0xFFFFAB2E);
        info.setTextSize(13f);
        info.setPadding(dp(14), dp(10), dp(14), dp(10));
        FrameLayout.LayoutParams ilp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ilp.topMargin = dp(10);
        ilp.leftMargin = dp(10);
        container.addView(info, ilp);

        container.setVisibility(View.GONE);
        root.addView(container);
    }

    public void attach(String url) {
        ensureViews();
        releasePlayer();

        player = new ExoPlayer.Builder(ctx)
                // 直播：低延迟缓冲，避免换台后长时间黑屏
                .setSeekBackIncrementMs(0)
                .setSeekForwardIncrementMs(0)
                .build();
        player.setHandleAudioBecomingNoisy(true);

        try {
            MediaItem item = MediaItem.fromUri(Uri.parse(url));
            player.setMediaItem(item);
            player.addListener(new Player.Listener() {
                @Override
                public void onPlayerError(PlaybackException error) {
                    // Media3 用 errorCode 表示失败类型，附带原因链，便于用户看到具体错误
                    if (info != null) {
                        String cause = error.getCause() != null ? error.getCause().getClass().getSimpleName() : "";
                        info.setText("原生播放失败 code=" + error.errorCode + (cause.isEmpty() ? "" : " 原因:" + cause));
                    }
                }

                @Override
                public void onIsPlayingChanged(boolean isPlaying) {
                    if (isPlaying && info != null) info.setText("原生播放器（Media3 硬件解码）");
                }
            });
            player.prepare();
            player.play();
        } catch (Exception e) {
            if (info != null) info.setText("无法打开该地址：" + e.getMessage());
        }

        playerView.setPlayer(player);
        container.setVisibility(View.VISIBLE);
        container.bringToFront();
        visible = true;
        if (info != null) info.setText("正在接入…");
    }

    public void hide() {
        releasePlayer();
        if (container != null) container.setVisibility(View.GONE);
        visible = false;
    }

    public boolean isVisible() {
        return visible;
    }

    public void onPause() {
        if (player != null && visible) player.pause();
    }

    private void releasePlayer() {
        if (player != null) {
            try { player.stop(); player.release(); } catch (Exception ignore) { }
            player = null;
        }
        if (playerView != null) playerView.setPlayer(null);
    }

    public void release() {
        releasePlayer();
        if (container != null && container.getParent() != null) {
            ((ViewGroup) container.getParent()).removeView(container);
            container = null;
            playerView = null;
            info = null;
        }
        visible = false;
    }

    private int dp(float v) {
        return Math.round(v * ctx.getResources().getDisplayMetrics().density);
    }
}
