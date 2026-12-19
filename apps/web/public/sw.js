// Vigía service worker: push notifications only. No offline caching
// on purpose (working offline is not a goal). Hand written, no dependencies.

// Only same-origin paths: "/x" yes, "//evil.com" and "https://evil.com" no.
function safeUrl(url) {
  if (typeof url === 'string' && url.charAt(0) === '/' && url.charAt(1) !== '/') return url;
  return '/';
}

// The number on the app icon. A refusal or a missing feature must never stop the notice.
function setBadge(count) {
  try {
    var nav = self.navigator;
    if (typeof count !== 'number' || !nav) return Promise.resolve();
    if (count > 0 && nav.setAppBadge) return nav.setAppBadge(count).catch(function () {});
    if (count === 0 && nav.clearAppBadge) return nav.clearAppBadge().catch(function () {});
  } catch (e) {}
  return Promise.resolve();
}

self.addEventListener('push', function (event) {
  var payload;
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {};
  }
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title || 'Vigía', {
        body: payload.body || '',
        tag: payload.tag,
        data: { url: safeUrl(payload.url) },
      }),
      setBadge(payload.badge),
    ]),
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var target = safeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      // iOS ignores openWindow (and client.navigate) when the installed app is already open:
      // tell that window where to go and let the app navigate itself.
      var client = list[0];
      // Cold start: iOS opens the app at its start page and drops the url, so save the target
      // for the app to read on start (Cache API used only as a small key-value store).
      if (!client) {
        return self.caches
          .open('vigia-nav')
          .then(function (cache) {
            return cache.put('/pending-nav', new Response(target));
          })
          .catch(function () {})
          .then(function () {
            return self.clients.openWindow(target);
          });
      }
      client.postMessage({ type: 'vigia:navigate', url: target });
      return client.focus();
    }),
  );
});
