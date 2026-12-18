import { Capacitor, registerPlugin } from '@capacitor/core';

const SystemBars = registerPlugin('SystemBars');
let lastImmersive = null;

/**
 * Toggles Android edge-to-edge immersive mode (hides both status bar & gesture/nav bar
 * with transient edge-swipe reveal). No-op on web/non-native platforms.
 */
export const setSystemBarsImmersive = async (immersive) => {
  const next = Boolean(immersive);
  if (lastImmersive === next) return;
  lastImmersive = next;

  try {
    if (!Capacitor.isNativePlatform()) return;
    await SystemBars.setImmersive({ immersive: next });
  } catch {
    // Fallback safely on web or unsupported environments
  }
};

let lastLightStatusBar = null;

/**
 * Syncs Android system status-bar and navigation-bar icon contrast with the active mode.
 */
export const syncSystemBarsAppearance = async (isLightMode) => {
  const next = Boolean(isLightMode);
  if (lastLightStatusBar === next) return;
  lastLightStatusBar = next;

  try {
    if (!Capacitor.isNativePlatform()) return;
    await SystemBars.setAppearance({ lightStatusBar: next });
  } catch {
    // Fallback safely on web or unsupported environments
  }
};
