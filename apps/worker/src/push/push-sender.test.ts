import { describe, expect, it, vi } from 'vitest';

const sendNotification = vi.fn();
vi.mock('web-push', () => ({
  default: { setVapidDetails: vi.fn(), sendNotification: (...a: unknown[]) => sendNotification(...a) as unknown },
}));

const { createPushSender } = await import('./push-sender.ts');
const vapid = { publicKey: 'pub', privateKey: 'priv', subject: 'mailto:a@b.c' };
const sub = { endpoint: 'https://push.example/x', keys: { p256dh: 'a', auth: 'b' } };
const opts = { TTL: 3600, urgency: 'normal' as const };

describe('push sender', () => {
  it('returns the status code of a successful send', async () => {
    sendNotification.mockResolvedValueOnce({ statusCode: 201 });
    expect(await createPushSender(vapid)(sub, '{}', opts)).toEqual({ statusCode: 201 });
  });

  it('maps a WebPushError with statusCode 410 to a result', async () => {
    sendNotification.mockRejectedValueOnce(Object.assign(new Error('gone'), { statusCode: 410 }));
    expect(await createPushSender(vapid)(sub, '{}', opts)).toEqual({ statusCode: 410 });
  });

  it('rethrows errors without a status code', async () => {
    sendNotification.mockRejectedValueOnce(new TypeError('network'));
    await expect(createPushSender(vapid)(sub, '{}', opts)).rejects.toThrow('network');
  });
});
