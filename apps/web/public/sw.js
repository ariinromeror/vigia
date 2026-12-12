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
      // iOS ignores openWindow when the installed app is already open, so reuse that window.
      var client = list[0];
      if (!client) return self.clients.openWindow(target);
      var go = new URL(client.url).pathname === target ? client : client.navigate(target);
      return Promise.resolve(go).then(function () {
        return client.focus();
      });
    }),
  );
});
