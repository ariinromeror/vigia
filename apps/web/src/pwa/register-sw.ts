/** Registers the service worker once; it only handles push, nothing is cached. */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
    console.error('registerServiceWorker: could not register /sw.js', error);
  });
}
