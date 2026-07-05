import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { FCM } from '@capacitor-community/fcm';

export const initializeNotifications = async () => {
    // Notifications are only for native devices
    if (!Capacitor.isNativePlatform()) {
        console.log("Push Notifications skipped (Web Platform)");
        return;
    }

    try {
        const permStatus = await PushNotifications.checkPermissions();

        if (permStatus.receive === 'prompt') {
            const newStatus = await PushNotifications.requestPermissions();
            if (newStatus.receive !== 'granted') {
                console.warn('Push notification permission denied');
                return;
            }
        } else if (permStatus.receive !== 'granted') {
            return;
        }

        // --- Step 1: Set up Listeners FIRST ---

        PushNotifications.addListener('registration', async (token) => {
            console.log('Push Registration Token:', token.value);
            try {
                await FCM.subscribeTo({ topic: 'sermons' });
                console.log('Subscribed to "sermons" topic');
            } catch (err) {
                console.error('Failed to subscribe to topic:', err);
            }
        });

        PushNotifications.addListener('registrationError', (error) => {
            console.error('Push Registration Error:', error);
        });

        // Foreground Notification Received
        PushNotifications.addListener('pushNotificationReceived', (notification) => {
            console.log('Push Received (Foreground):', notification);

            const data = notification.data;
            if (data && data.type === 'sermon') {
                localStorage.setItem('pending_sermon_open', 'true');
                const event = new CustomEvent('app:open_sermon', { detail: data });
                window.dispatchEvent(event);
            } else {
                const title = notification.title || 'New Notification';
                const body = notification.body || '';
                alert(`${title}\n${body}`);
            }
        });

        // --- Step 2: Create Notification Channel (Android) ---
        if (Capacitor.getPlatform() === 'android') {
            await PushNotifications.createChannel({
                id: 'fcm_default_channel',
                name: 'Default',
                description: 'Default channel for all notifications',
                importance: 5,
                visibility: 1
            });
        }

        // --- Step 3: Now Register ---
        await PushNotifications.register();

        // Background Notification Action (Click)
        PushNotifications.addListener('pushNotificationActionPerformed', (notification) => {
            console.log('Push Action Performed:', notification);

            try {
                // In some versions it is notification.notification.data, in others notification.data
                const data = notification.notification?.data || notification.data;

                if (data && (data.type === 'sermon' || data['type'] === 'sermon')) {
                    localStorage.setItem('pending_sermon_open', 'true');
                    const event = new CustomEvent('app:open_sermon', { detail: data });
                    window.dispatchEvent(event);
                }
            } catch (e) {
                alert('Debug Error: ' + e.message);
            }
        });

    } catch (error) {
        console.error('Error initializing notifications:', error);
    }
};

export const requestLocalNotificationPermissions = async () => {
    if (!Capacitor.isNativePlatform()) return false;
    try {
        const { display } = await LocalNotifications.requestPermissions();
        return display === 'granted';
    } catch (e) {
        console.error("Error requesting local notification permission", e);
        return false;
    }
};

export const scheduleDailyReminder = async (timeString = "06:00") => {
    if (!Capacitor.isNativePlatform()) return false;
    try {
        const perm = await LocalNotifications.checkPermissions();
        if (perm.display !== 'granted') {
            const granted = await requestLocalNotificationPermissions();
            if (!granted) return false;
        }

        // Clear existing notifications
        const pending = await LocalNotifications.getPending();
        if (pending.notifications.length > 0) {
            await LocalNotifications.cancel(pending);
        }

        const [hour, minute] = timeString.split(':').map(Number);

        // Check streak status
        const { getStreakData } = await import('../utils/streakStorage');
        const data = getStreakData();
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const isTodayCompleted = data.history && data.history[todayStr]?.completed;

        let startDate = new Date();
        startDate.setHours(hour, minute, 0, 0);

        // If completed today, or time has already passed today, start from tomorrow
        if (isTodayCompleted || now > startDate) {
            startDate.setDate(startDate.getDate() + 1);
        }

        const notifications = [];
        // Schedule for the next 14 days
        for (let i = 0; i < 14; i++) {
            const triggerDate = new Date(startDate);
            triggerDate.setDate(triggerDate.getDate() + i);

            notifications.push({
                title: "Keep your streak alive! 🔥",
                body: "Read today's Daily Bread and Streams in the Desert and maintain your daily streak!",
                id: 100 + i,
                smallIcon: "ic_notification",
                schedule: { at: triggerDate },
                actionTypeId: "",
                extra: null
            });
        }

        await LocalNotifications.schedule({ notifications });

        return true;
    } catch (e) {
        console.error("Error scheduling local notification", e);
        return false;
    }
};

export const cancelAllReminders = async () => {
    if (!Capacitor.isNativePlatform()) return false;
    try {
        const pending = await LocalNotifications.getPending();
        if (pending.notifications.length > 0) {
            await LocalNotifications.cancel(pending);
        }
        return true;
    } catch (e) {
        console.error("Error cancelling local notifications", e);
        return false;
    }
};
