package com.faithcompanion.lyrics;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {

    @PluginMethod
    public void setMode(PluginCall call) {
        String mode = call.getString("mode", AppIconManager.MODE_AUTO);
        AppIconManager.setMode(getContext(), mode);
        JSObject ret = new JSObject();
        ret.put("mode", AppIconManager.getMode(getContext()));
        ret.put("targetIcon", AppIconManager.shouldUseChristmasIcon(getContext())
            ? AppIconManager.MODE_CHRISTMAS
            : AppIconManager.MODE_DEFAULT);
        call.resolve(ret);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("mode", AppIconManager.getMode(getContext()));
        ret.put("activeIcon", AppIconManager.getActiveIcon(getContext()));
        ret.put("targetIcon", AppIconManager.shouldUseChristmasIcon(getContext())
            ? AppIconManager.MODE_CHRISTMAS
            : AppIconManager.MODE_DEFAULT);
        call.resolve(ret);
    }
}
