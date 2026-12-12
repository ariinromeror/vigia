// Vigía service worker: push notifications only. No caching on purpose
// (working offline is not a goal). Hand written, no dependencies.

// Only same-origin paths: "/x" yes, "//evil.com" and "https://evil.com" no.
function safeUrl(url) {
  if (typeof url === 'string' && url.charAt(0) === '/' && url.charAt(1) !== '/') return url;
  return '/';
}

self.addEventListener('push', function (event) {
  var payload;
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {};
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Vigía', {
      body: payload.body || '',
      tag: payload.tag,
      data: { url: safeUrl(payload.url) },
    }),
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var target = safeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var client = list[i];
        if (new URL(client.url).pathname === target && 'focus' in client) return client.focus();
      }
      return self.clients.openWindow(target);
    }),
  );
});
