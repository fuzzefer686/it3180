self.addEventListener('push', event => {
  const { title, body, tag, path } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, tag, data: path }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data, self.location.origin);
  if (url.origin !== self.location.origin || url.pathname !== '/dat-chuyen') return;
  event.waitUntil(self.clients.openWindow(url.href));
});
