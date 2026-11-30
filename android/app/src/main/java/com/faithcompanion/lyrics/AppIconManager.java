package com.faithcompanion.lyrics;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import java.util.Calendar;

public final class AppIconManager {
    private static final String PREFS_NAME = "app_icon_prefs";
    private static final String KEY_MODE = "icon_mode";

    public static final String MODE_AUTO = "auto";
    public static final String MODE_CHRISTMAS = "christmas";
    public static final String MODE_DEFAULT = "default";

    private AppIconManager() {}

    public static String getMode(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_MODE, MODE_AUTO);
    }

    public static void setMode(Context context, String mode) {
        String normalized = normalizeMode(mode);
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_MODE, normalized).apply();
    }

    private static String normalizeMode(String mode) {
        if (MODE_CHRISTMAS.equalsIgnoreCase(mode)) return MODE_CHRISTMAS;
        if (MODE_DEFAULT.equalsIgnoreCase(mode)) return MODE_DEFAULT;
        return MODE_AUTO;
    }

    public static boolean isChristmasSeason() {
        Calendar cal = Calendar.getInstance();
        // Active only during December (Dec 1 - Dec 31).
        return cal.get(Calendar.MONTH) == Calendar.DECEMBER;
    }

    public static boolean shouldUseChristmasIcon(Context context) {
        String mode = getMode(context);
        if (MODE_CHRISTMAS.equals(mode)) return true;
        if (MODE_DEFAULT.equals(mode)) return false;
        return isChristmasSeason();
    }

    private static boolean isAliasEnabled(PackageManager pm, ComponentName component, boolean manifestDefault) {
        int state = pm.getComponentEnabledSetting(component);
        if (state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT) {
            return manifestDefault;
        }
        return state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
    }

    public static String getActiveIcon(Context context) {
        PackageManager pm = context.getPackageManager();
        String pkg = context.getPackageName();
        ComponentName christmasAlias = new ComponentName(pkg, pkg + ".MainActivityChristmas");
        return isAliasEnabled(pm, christmasAlias, true) ? MODE_CHRISTMAS : MODE_DEFAULT;
    }

    public static void syncIconIfNeeded(Context context) {
        PackageManager pm = context.getPackageManager();
        String pkg = context.getPackageName();
        ComponentName christmasAlias = new ComponentName(pkg, pkg + ".MainActivityChristmas");
        ComponentName defaultAlias = new ComponentName(pkg, pkg + ".MainActivityDefault");

        boolean targetChristmas = shouldUseChristmasIcon(context);
        boolean christmasEnabled = isAliasEnabled(pm, christmasAlias, true);
        boolean defaultEnabled = isAliasEnabled(pm, defaultAlias, false);

        if (targetChristmas && (!christmasEnabled || defaultEnabled)) {
            // Enable target alias first so there is never a moment with zero launcher icons.
            pm.setComponentEnabledSetting(
                christmasAlias,
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP
            );
            pm.setComponentEnabledSetting(
                defaultAlias,
                PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                PackageManager.DONT_KILL_APP
            );
        } else if (!targetChristmas && (christmasEnabled || !defaultEnabled)) {
            pm.setComponentEnabledSetting(
                defaultAlias,
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP
            );
            pm.setComponentEnabledSetting(
                christmasAlias,
                PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                PackageManager.DONT_KILL_APP
            );
        }
    }
}
