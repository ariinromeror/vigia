import { describe, expect, it } from 'vitest';
import { AlertRulesUpdate, MaintenanceInput, PushPayload, PushSubscriptionInput } from './push.ts';

const sub = {
  endpoint: 'https://push.example.com/abc',
  keys: { p256dh: 'p', auth: 'a' },
  label: 'iPhone',
  lang: 'es',
};

describe('push contracts', () => {
  it('accepts a valid subscription', () => {
    expect(PushSubscriptionInput.safeParse(sub).success).toBe(true);
  });

  it('endpoint must be https', () => {
    expect(
      PushSubscriptionInput.safeParse({ ...sub, endpoint: 'http://push.example.com/abc' }).success,
    ).toBe(false);
  });

  it('endpoint is at most 1000 characters', () => {
    expect(
      PushSubscriptionInput.safeParse({ ...sub, endpoint: `https://x.com/${'a'.repeat(1000)}` })
        .success,
    ).toBe(false);
  });

  it('payload url must be relative', () => {
    const p = { title: 't', body: 'b', tag: 'x' };
    expect(PushPayload.safeParse({ ...p, url: '/problems/1' }).success).toBe(true);
    expect(PushPayload.safeParse({ ...p, url: 'https://evil.example/' }).success).toBe(false);
    expect(PushPayload.safeParse({ ...p, url: '//evil.example/' }).success).toBe(false);
  });

  it('payload badge is an optional whole number from zero', () => {
    const p = { title: 't', body: 'b', url: '/', tag: 'x' };
    expect(PushPayload.safeParse(p).success).toBe(true);
    expect(PushPayload.safeParse({ ...p, badge: 0 }).success).toBe(true);
    expect(PushPayload.safeParse({ ...p, badge: 2 }).success).toBe(true);
    expect(PushPayload.safeParse({ ...p, badge: -1 }).success).toBe(false);
    expect(PushPayload.safeParse({ ...p, badge: 1.5 }).success).toBe(false);
  });

  it('payload body is at most 200 characters', () => {
    expect(
      PushPayload.safeParse({ title: 't', body: 'a'.repeat(201), url: '/', tag: 'x' }).success,
    ).toBe(false);
  });

  it('maintenance minutes must be one of the offered durations', () => {
    expect(MaintenanceInput.safeParse({ scope: 'all', minutes: 60 }).success).toBe(true);
    expect(MaintenanceInput.safeParse({ scope: 'all', minutes: 45 }).success).toBe(false);
  });

  it('rules update needs known rule ids', () => {
    expect(
      AlertRulesUpdate.safeParse({ rules: [{ id: 'nope', enabled: true, params: {} }] }).success,
    ).toBe(false);
  });
});
