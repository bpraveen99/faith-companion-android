const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const { initializeApp } = require("firebase-admin/app");

initializeApp();

exports.notifyNewSermon = onDocumentCreated("sermons/{sermonId}", async (event) => {
  const sermon = event.data.data();
  if (!sermon) return;

  const message = {
    notification: {
      title: 'New Daily Encouragement 🕊️',
      body: `"${sermon.title}" is now available.`,
    },
    // Adding data at top level and inside android for compatibility
    data: {
      type: 'sermon',
      sermonId: String(event.params.sermonId)
    },
    android: {
      priority: 'high',
      notification: {
        channelId: 'fcm_default_channel'
      }
    },
    topic: 'sermons',
  };


  try {
    await getMessaging().send(message);
    console.log(`Successfully sent notification for sermon: ${sermon.title}`);
  } catch (error) {
    console.error('Error sending notification:', error);
  }
});
