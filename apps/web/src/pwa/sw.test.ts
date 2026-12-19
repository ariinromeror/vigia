import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

type Handler = (event: unknown) => void;

/** Loads public/sw.js against a fake service worker scope and returns its handlers. */
function loadServiceWorker(open: unknown[] = [], nav: object = {}) {
  const handlers = new Map<string, Handler>();
  const showNotification = vi.fn(() => Promise.resolve());
  const openWindow = vi.fn(() => Promise.resolve(null));
  const store = new Map<string, string>();
  const caches = {
    open: () =>
      Promise.resolve({
        put: (key: string, res: Response) => res.text().then((t) => void store.set(key, t)),
      }),
  };
  const scope = {
    caches,
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    registration: { showNotification },
    clients: { matchAll: () => Promise.resolve(open), openWindow },
    location: { origin: 'https://vigia.test' },
    navigator: nav,
  };
  const code = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call -- loading the worker script against a fake scope
  new Function('self', code)(scope);
  return { handlers, showNotification, openWindow, store };
}

async function click(url: unknown, open: unknown[] = []) {
  const sw = loadServiceWorker(open);
  const close = vi.fn();
  let pending: Promise<unknown> = Promise.resolve();
  sw.handlers.get('notificationclick')?.({
    notification: { close, data: { url } },
    waitUntil: (p: Promise<unknown>) => (pending = p),
  });
  await pending;
  return { ...sw, close };
}

describe('service worker', () => {
  it('push shows title and body', async () => {
    const sw = loadServiceWorker();
    let pending: Promise<unknown> = Promise.resolve();
    const payload = { title: 'Corte de luz', body: 'Sin red', tag: 'power', url: '/problems' };
    sw.handlers.get('push')?.({
      data: { json: () => payload },
      waitUntil: (p: Promise<unknown>) => (pending = p),
    });
    await pending;
    expect(sw.showNotification).toHaveBeenCalledWith('Corte de luz', {
      body: 'Sin red',
      tag: 'power',
      data: { url: '/problems' },
    });
  });

  it('notification click opens relative url', async () => {
    const sw = await click('/problems/42');
    expect(sw.close).toHaveBeenCalled();
    expect(sw.openWindow).toHaveBeenCalledWith('/problems/42');
  });

  it('notification click saves the target for a cold start before opening the window', async () => {
    const sw = await click('/problems/42');
    expect(sw.store.get('/pending-nav')).toBe('/problems/42');
  });

  it('notification click tells an open window where to go instead of opening a new one', async () => {
    const focus = vi.fn(() => Promise.resolve());
    const postMessage = vi.fn();
    const open = [{ url: 'https://vigia.test/settings', focus, postMessage }];
    const sw = await click('/problems/42', open);
    expect(postMessage).toHaveBeenCalledWith({ type: 'vigia:navigate', url: '/problems/42' });
    expect(focus).toHaveBeenCalled();
    expect(sw.openWindow).not.toHaveBeenCalled();
  });

  it('notification click ignores absolute urls', async () => {
    for (const url of ['//evil.com', 'https://evil.com', 'javascript:alert(1)', undefined]) {
      const sw = await click(url);
      expect(sw.openWindow).toHaveBeenCalledWith('/');
    }
  });

  describe('app icon number', () => {
    async function pushWith(payload: object, nav: object) {
      const sw = loadServiceWorker([], nav);
      let pending: Promise<unknown> = Promise.resolve();
      sw.handlers.get('push')?.({
        data: { json: () => ({ title: 'Aviso', body: 'b', tag: 't', url: '/', ...payload }) },
        waitUntil: (p: Promise<unknown>) => (pending = p),
      });
      await pending;
      return sw;
    }
    const badgeApi = () => ({
      setAppBadge: vi.fn(() => Promise.resolve()),
      clearAppBadge: vi.fn(() => Promise.resolve()),
    });

    it('a badge of 2 puts 2 on the icon', async () => {
      const nav = badgeApi();
      await pushWith({ badge: 2 }, nav);
      expect(nav.setAppBadge).toHaveBeenCalledWith(2);
    });

    it('a badge of 0 takes the number away', async () => {
      const nav = badgeApi();
      await pushWith({ badge: 0 }, nav);
      expect(nav.clearAppBadge).toHaveBeenCalled();
      expect(nav.setAppBadge).not.toHaveBeenCalled();
    });

    it('a push without badge leaves the icon alone', async () => {
      const nav = badgeApi();
      await pushWith({}, nav);
      expect(nav.setAppBadge).not.toHaveBeenCalled();
      expect(nav.clearAppBadge).not.toHaveBeenCalled();
    });

    it('without badge support the notice still shows', async () => {
      const sw = await pushWith({ badge: 2 }, {});
      expect(sw.showNotification).toHaveBeenCalled();
    });

    it('a refusal from the phone does not stop the notice', async () => {
      const nav = { setAppBadge: () => Promise.reject(new Error('denied')), clearAppBadge: () => Promise.reject(new Error('denied')) };
      const sw = await pushWith({ badge: 2 }, nav);
      expect(sw.showNotification).toHaveBeenCalled();
    });
  });
});
