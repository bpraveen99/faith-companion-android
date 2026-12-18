package com.faithcompanion.lyrics;

import android.app.Activity;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SystemBars")
public class SystemBarsPlugin extends Plugin {

    @PluginMethod
    public void setImmersive(PluginCall call) {
        boolean immersive = call.getBoolean("immersive", false);
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }

        activity.runOnUiThread(() -> {
            Window window = activity.getWindow();
            if (window == null) {
                call.resolve();
                return;
            }
            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, window.getDecorView());
            if (controller != null) {
                controller.setSystemBarsBehavior(
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
                if (immersive) {
                    controller.hide(
                        WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.navigationBars()
                    );
                } else {
                    controller.show(
                        WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.navigationBars()
                    );
                }
            }
            JSObject ret = new JSObject();
            ret.put("immersive", immersive);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void setAppearance(PluginCall call) {
        boolean lightStatusBar = Boolean.TRUE.equals(call.getBoolean("lightStatusBar", false));
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }

        activity.runOnUiThread(() -> {
            Window window = activity.getWindow();
            if (window == null) {
                call.resolve();
                return;
            }
            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, window.getDecorView());
            if (controller != null) {
                controller.setAppearanceLightStatusBars(lightStatusBar);
                controller.setAppearanceLightNavigationBars(lightStatusBar);
            }
            JSObject ret = new JSObject();
            ret.put("lightStatusBar", lightStatusBar);
            call.resolve(ret);
        });
    }
}
