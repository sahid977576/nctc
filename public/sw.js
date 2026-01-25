// Service Worker for Push Notifications - System Notification Center Support
self.addEventListener('push', function(event) {
  if (!event.data) {
    console.log('Push event but no data');
    return;
  }

  try {
    const data = event.data.json();
    
    // Options for system notification - appears in notification center with sound
    const options = {
      body: data.body || 'You have a new message',
      icon: data.icon || '/favicon.ico',
      badge: '/favicon.ico',
      // Vibration pattern for mobile devices
      vibrate: [200, 100, 200, 100, 200],
      // Notification will persist until user interacts
      requireInteraction: data.requireInteraction !== false,
      // Play system notification sound (not silent)
      silent: false,
      // Data for click handling
      data: {
        url: data.url || '/',
        dateOfArrival: Date.now(),
        primaryKey: data.id || Date.now()
      },
      // Action buttons
      actions: [
        { action: 'open', title: 'Open', icon: '/favicon.ico' },
        { action: 'close', title: 'Dismiss' }
      ],
      // Tag for notification grouping/replacement
      tag: data.tag || 'nctc-notification',
      // Show even if same tag exists
      renotify: true,
      // Timestamp for ordering
      timestamp: Date.now()
    };

    event.waitUntil(
      self.registration.showNotification(data.title || 'NCTC Notification', options)
    );
  } catch (error) {
    console.error('Error parsing push data:', error);
  }
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  const urlToOpen = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      // If a window is already open, focus it and navigate
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus().then(() => {
            if ('navigate' in client) {
              return client.navigate(urlToOpen);
            }
          });
        }
      }
      // Otherwise open a new window
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

// Handle notification close event
self.addEventListener('notificationclose', function(event) {
  console.log('Notification closed:', event.notification.tag);
});

self.addEventListener('install', function(event) {
  console.log('Service Worker installed');
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  console.log('Service Worker activated');
  event.waitUntil(clients.claim());
});

// Handle push subscription change
self.addEventListener('pushsubscriptionchange', function(event) {
  console.log('Push subscription changed');
  // The subscription might have been invalidated - user needs to re-subscribe
  event.waitUntil(
    self.registration.pushManager.subscribe({ userVisibleOnly: true })
      .then(function(subscription) {
        console.log('New subscription:', subscription.endpoint);
        // Note: You'd typically send this to your server here
      })
      .catch(function(error) {
        console.error('Failed to resubscribe:', error);
      })
  );
});
