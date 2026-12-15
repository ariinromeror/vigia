import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getNetwork, setNetwork } from '../api/network.ts';
import { applyLanguage } from '../i18n/index.ts';
import { subscribeToPush } from './subscribe.ts';

const requestPermission = vi.fn(() => Promise.resolve('granted' as NotificationPermission));
const subscribe = vi.fn((options: { userVisibleOnly: boolean }) =>
  options.userVisibleOnly
    ? Promise.resolve({
        toJSON: () => ({ endpoint: 'https://push.example/1', keys: { p256dh: 'pk', auth: 'ak' } }),
      })
    : Promise.reject(new Error('userVisibleOnly must be true')),
);
const fetchMock = vi.fn((url: string, init?: RequestInit) =>
  Promise.resolve(
    new Response(url === '/api/push/config' ? JSON.stringify({ publicKey: 'AQAB' }) : '{}', {
      status: init?.method === 'POST' ? 201 : 200,
    }),
  ),
);

const savedNetwork = getNetwork();
afterEach(() => {
  setNetwork(savedNetwork);
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('Notification', { requestPermission });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    languages: ['es'],
    serviceWorker: { ready: Promise.resolve({ pushManager: { subscribe } }) },
  });
});

describe('subscribeToPush', () => {
  it('asks permission only after click', async () => {
    expect(requestPermission).not.toHaveBeenCalled();
    await subscribeToPush();
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }));
  });

  it('sends label and language', async () => {
    applyLanguage('en');
    await subscribeToPush();
    const call = fetchMock.mock.calls.find(([url]) => url === '/api/push/subscriptions');
    const sent = call?.[1]?.body;
    expect(typeof sent).toBe('string');
    const body = JSON.parse(sent as string) as unknown;
    expect(body).toEqual({
      endpoint: 'https://push.example/1',
      keys: { p256dh: 'pk', auth: 'ak' },
      label: 'iPhone',
      lang: 'en',
    });
  });

  it('refuses when permission is not granted', async () => {
    requestPermission.mockResolvedValueOnce('denied');
    await expect(subscribeToPush()).rejects.toThrow('PushSubscribeError');
    expect(subscribe).not.toHaveBeenCalled();
  });

  it('fails with a named error when the network has no service worker', async () => {
    setNetwork({ ...getNetwork(), serviceWorker: null });
    await expect(subscribeToPush()).rejects.toThrow('PushSubscribeError');
    expect(subscribe).not.toHaveBeenCalled();
  });
});
