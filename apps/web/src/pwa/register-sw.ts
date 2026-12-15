import { getNetwork } from '../api/network.ts';

/** Registers the service worker once; it only handles push, nothing is cached. */
export function registerServiceWorker(): void {
  const serviceWorker = getNetwork().serviceWorker;
  if (serviceWorker === null) return;
  serviceWorker.register('/sw.js').catch((error: unknown) => {
    console.error('registerServiceWorker: could not register /sw.js', error);
  });
}
