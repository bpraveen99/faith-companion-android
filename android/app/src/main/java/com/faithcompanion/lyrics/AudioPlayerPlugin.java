package com.faithcompanion.lyrics;

import android.content.ComponentName;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import androidx.core.content.ContextCompat;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.Player;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.common.util.concurrent.ListenableFuture;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

@CapacitorPlugin(name = "AudioPlayer")
public class AudioPlayerPlugin extends Plugin {
    private MediaController mediaController;
    private ListenableFuture<MediaController> controllerFuture;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private boolean tickerRunning = false;

    private final Runnable stateTicker = new Runnable() {
        @Override
        public void run() {
            emitPlaybackState();
            if (tickerRunning) {
                mainHandler.postDelayed(this, 500);
            }
        }
    };

    private interface ControllerCallback {
        void onReady(MediaController controller);
    }

    private void withController(ControllerCallback callback) {
        mainHandler.post(() -> {
            if (mediaController != null) {
                callback.onReady(mediaController);
                return;
            }
            if (controllerFuture == null) {
                SessionToken sessionToken = new SessionToken(
                    getContext(),
                    new ComponentName(getContext(), WorshipPlaybackService.class)
                );
                controllerFuture = new MediaController.Builder(getContext(), sessionToken)
                    .setApplicationLooper(Looper.getMainLooper())
                    .buildAsync();
            }
            controllerFuture.addListener(() -> {
                try {
                    if (mediaController == null) {
                        mediaController = controllerFuture.get();
                        attachPlayerListener(mediaController);
                        startTicker();
                    }
                    callback.onReady(mediaController);
                } catch (Exception ignored) {
                }
            }, ContextCompat.getMainExecutor(getContext()));
        });
    }

    private void attachPlayerListener(MediaController controller) {
        controller.addListener(new Player.Listener() {
            @Override
            public void onIsPlayingChanged(boolean isPlaying) {
                emitPlaybackState();
            }

            @Override
            public void onPlaybackStateChanged(int playbackState) {
                emitPlaybackState();
            }

            @Override
            public void onMediaItemTransition(MediaItem mediaItem, int reason) {
                emitPlaybackState();
            }
        });
    }

    private void startTicker() {
        if (!tickerRunning) {
            tickerRunning = true;
            mainHandler.post(stateTicker);
        }
    }

    private JSObject buildStateObject() {
        JSObject ret = new JSObject();
        if (mediaController == null) {
            ret.put("isPlaying", false);
            ret.put("currentTime", 0);
            ret.put("duration", 0);
            ret.put("currentIndex", -1);
            ret.put("currentTrackId", "");
            ret.put("isBuffering", false);
            return ret;
        }

        long durationMs = mediaController.getDuration();
        if (durationMs < 0) durationMs = 0;
        long posMs = mediaController.getCurrentPosition();
        if (posMs < 0) posMs = 0;

        MediaItem currentItem = mediaController.getCurrentMediaItem();
        ret.put("isPlaying", mediaController.isPlaying());
        ret.put("currentTime", posMs / 1000.0);
        ret.put("duration", durationMs / 1000.0);
        ret.put("currentIndex", mediaController.getCurrentMediaItemIndex());
        ret.put("currentTrackId", currentItem != null ? currentItem.mediaId : "");
        ret.put("isBuffering", mediaController.getPlaybackState() == Player.STATE_BUFFERING);
        return ret;
    }

    private void emitPlaybackState() {
        if (mediaController != null) {
            notifyListeners("stateChange", buildStateObject());
        }
    }

    private MediaItem buildMediaItem(JSONObject obj) {
        String id = obj.optString("id", "");
        String title = obj.optString("title", "Worship Track");
        String artist = obj.optString("artist", "");
        String album = obj.optString("album", "");
        String url = obj.optString("url", "");
        String artworkUrl = obj.optString("artworkUrl", "");

        MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
            .setTitle(title);
        if (!artist.isEmpty()) metaBuilder.setArtist(artist);
        if (!album.isEmpty()) metaBuilder.setAlbumTitle(album);
        if (!artworkUrl.isEmpty()) metaBuilder.setArtworkUri(Uri.parse(artworkUrl));

        return new MediaItem.Builder()
            .setMediaId(id)
            .setUri(Uri.parse(url))
            .setMediaMetadata(metaBuilder.build())
            .build();
    }

    @PluginMethod
    public void setQueue(PluginCall call) {
        JSArray items = call.getArray("tracks");
        int startIndex = call.getInt("startIndex", 0);
        boolean autoPlay = call.getBoolean("autoPlay", true);

        if (items == null) {
            call.reject("tracks array required");
            return;
        }

        List<MediaItem> mediaItems = new ArrayList<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject obj = items.optJSONObject(i);
            if (obj != null && !obj.optString("url", "").isEmpty()) {
                mediaItems.add(buildMediaItem(obj));
            }
        }

        withController(controller -> {
            if (mediaItems.isEmpty()) {
                controller.clearMediaItems();
                call.resolve(buildStateObject());
                return;
            }
            int safeStart = Math.max(0, Math.min(startIndex, mediaItems.size() - 1));
            controller.setMediaItems(mediaItems, safeStart, 0L);
            controller.prepare();
            if (autoPlay) controller.play();
            call.resolve(buildStateObject());
        });
    }

    @PluginMethod
    public void play(PluginCall call) {
        withController(controller -> {
            controller.play();
            call.resolve(buildStateObject());
        });
    }

    @PluginMethod
    public void pause(PluginCall call) {
        withController(controller -> {
            controller.pause();
            call.resolve(buildStateObject());
        });
    }

    @PluginMethod
    public void seekTo(PluginCall call) {
        double seconds = call.getDouble("seconds", 0.0);
        withController(controller -> {
            controller.seekTo((long) (Math.max(0, seconds) * 1000L));
            call.resolve(buildStateObject());
        });
    }

    @PluginMethod
    public void next(PluginCall call) {
        withController(controller -> {
            if (controller.hasNextMediaItem()) controller.seekToNextMediaItem();
            call.resolve(buildStateObject());
        });
    }

    @PluginMethod
    public void previous(PluginCall call) {
        withController(controller -> {
            if (controller.hasPreviousMediaItem()) controller.seekToPreviousMediaItem();
            else controller.seekTo(0L);
            call.resolve(buildStateObject());
        });
    }

    @PluginMethod
    public void setPlaybackSpeed(PluginCall call) {
        float speed = call.getFloat("speed", 1.0f);
        withController(controller -> {
            controller.setPlaybackSpeed(Math.max(0.5f, Math.min(2.0f, speed)));
            call.resolve(buildStateObject());
        });
    }

    @PluginMethod
    public void setRepeatMode(PluginCall call) {
        String mode = call.getString("mode", "off");
        int repeatMode = Player.REPEAT_MODE_OFF;
        if ("one".equals(mode)) repeatMode = Player.REPEAT_MODE_ONE;
        else if ("all".equals(mode)) repeatMode = Player.REPEAT_MODE_ALL;

        final int finalMode = repeatMode;
        withController(controller -> {
            controller.setRepeatMode(finalMode);
            call.resolve(buildStateObject());
        });
    }

    @PluginMethod
    public void setShuffleMode(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", false);
        withController(controller -> {
            controller.setShuffleModeEnabled(enabled);
            call.resolve(buildStateObject());
        });
    }

    @PluginMethod
    public void getState(PluginCall call) {
        mainHandler.post(() -> call.resolve(buildStateObject()));
    }

    @Override
    protected void handleOnDestroy() {
        tickerRunning = false;
        mainHandler.removeCallbacks(stateTicker);
        mainHandler.post(() -> {
            if (controllerFuture != null) {
                MediaController.releaseFuture(controllerFuture);
                controllerFuture = null;
            }
            mediaController = null;
        });
        super.handleOnDestroy();
    }
}
