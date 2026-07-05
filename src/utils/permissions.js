import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';

/**
 * Request storage permissions on Android
 * @returns {Promise<boolean>} true if permission granted, false otherwise
 */
export const requestStoragePermission = async () => {
    if (!Capacitor.isNativePlatform()) {
        // Web doesn't need permission
        return true;
    }

    try {
        // Check if we already have permission
        const permission = await Filesystem.checkPermissions();

        if (permission.publicStorage === 'granted') {
            return true;
        }

        // Request permission
        const result = await Filesystem.requestPermissions();

        return result.publicStorage === 'granted';
    } catch (error) {
        console.error('Permission request failed:', error);
        return false;
    }
};
