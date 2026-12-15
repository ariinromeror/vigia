import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { getNetwork } from '../api/network.ts';

/** Same-origin paths only: "/x" yes, "//evil.com" and "https://evil.com" no. */
function isRelativePath(url: unknown): url is string {
  return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//');
}

/** The service worker asks the open app to go to the page of a tapped notification. */
export function useSwNavigation(): void {
  const navigate = useNavigate();
  // Cold start: the service worker left the tapped notification's page in the cache.
  useEffect(() => {
    if (typeof caches === 'undefined') return;
    void caches
      .open('vigia-nav')
      .then(async (cache) => {
        const saved = await cache.match('/pending-nav');
        if (!saved) return;
        await cache.delete('/pending-nav');
        const url = await saved.text();
        if (isRelativePath(url)) void navigate(url);
      })
      .catch(() => undefined);
  }, [navigate]);
  useEffect(() => {
    const serviceWorker = getNetwork().serviceWorker;
    if (serviceWorker === null) return;
    const onMessage = (event: MessageEvent<unknown>) => {
      const data = event.data as { type?: unknown; url?: unknown } | null;
      if (data?.type === 'vigia:navigate' && isRelativePath(data.url)) {
        void navigate(data.url);
      }
    };
    serviceWorker.addEventListener('message', onMessage);
    return () => {
      serviceWorker.removeEventListener('message', onMessage);
    };
  }, [navigate]);
}
