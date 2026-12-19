import { afterEach, describe, expect, it, vi } from 'vitest';
import { alertOutbox, pushSubscriptions } from '@vigia/db';
import { PushPayload } from '@vigia/shared';
import { sendOutbox } from './outbox-sender.ts';
import type { Send } from './outbox-fixture.ts';
import { T0, addPhones, addProblem, addRow, deps, setup, teardown } from './outbox-fixture.ts';
import { countOpenProblems } from './open-problems.ts';

// A spy that still runs the real count: it only tells how many times it was asked.
vi.mock('./open-problems.ts', async (original) => {
  const real = await original<typeof import('./open-problems.ts')>();
  return { countOpenProblems: vi.fn(real.countOpenProblems) };
});

afterEach(async () => {
  vi.mocked(countOpenProblems).mockClear();
  await teardown();
});
const ok = () => Promise.resolve({ statusCode: 201 });

describe('outbox sender', () => {
  it('sends one row to two phones', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 2);
    await addRow(db, serverId, { urgency: 'high' });
    const send = vi.fn<Send>(ok);
    const { deps: d } = deps(db, serverId, send);
    expect(await sendOutbox(d)).toEqual({ sent: 1, failed: 0 });
    expect(send).toHaveBeenCalledTimes(2);
    const [sub, payload, opts] = send.mock.calls[0] as Parameters<Send>;
    expect(sub.keys).toEqual({ p256dh: 'p', auth: 'a' });
    expect(PushPayload.parse(JSON.parse(payload)).tag).toBe('app-down:web');
    expect(opts).toEqual({ TTL: 3600, urgency: 'high' });
    const [row] = await db.select().from(alertOutbox);
    expect(row?.sentAt).toEqual(T0);
    const subs = await db.select().from(pushSubscriptions);
    expect(subs.every((s) => s.lastOkAt?.getTime() === T0.getTime() && s.lastError === null)).toBe(true);
  });

  it('gone subscription is deleted and others still receive', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 2);
    await addRow(db, serverId);
    const send = vi.fn((sub: { endpoint: string }) =>
      Promise.resolve({ statusCode: sub.endpoint.endsWith('/0') ? 410 : 201 }),
    );
    const { deps: d } = deps(db, serverId, send);
    expect(await sendOutbox(d)).toEqual({ sent: 1, failed: 0 });
    const subs = await db.select().from(pushSubscriptions);
    expect(subs.map((s) => s.endpoint)).toEqual(['https://push.example/1']);
  });

  it('all failed retries after 30 s', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 1);
    await addRow(db, serverId);
    const { deps: d } = deps(db, serverId, () => Promise.resolve({ statusCode: 500 }));
    expect(await sendOutbox(d)).toEqual({ sent: 0, failed: 1 });
    const [row] = await db.select().from(alertOutbox);
    expect(row?.attempts).toBe(1);
    expect(row?.nextTryAt).toEqual(new Date(T0.getTime() + 30_000));
    expect(row?.lastError).toBe('status 500');
    expect(row?.sentAt).toBeNull();
    const [sub] = await db.select().from(pushSubscriptions);
    expect(sub?.lastError).toBe('status 500');
    // Not due yet: nothing is taken.
    expect(await sendOutbox(d)).toEqual({ sent: 0, failed: 0 });
  });

  it('a thrown error is saved by name only', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 1);
    await addRow(db, serverId);
    const { deps: d } = deps(db, serverId, () => Promise.reject(new TypeError('https://push.example/0 secret')));
    await sendOutbox(d);
    const [sub] = await db.select().from(pushSubscriptions);
    expect(sub?.lastError).toBe('TypeError');
  });

  it('gives up after 5 tries', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 1);
    await addRow(db, serverId, { attempts: 4 });
    const { deps: d, logs } = deps(db, serverId, () => Promise.resolve({ statusCode: 500 }));
    await sendOutbox(d);
    const [row] = await db.select().from(alertOutbox);
    expect(row?.attempts).toBe(5);
    expect(row?.gaveUpAt).toEqual(T0);
    expect(logs[0]).toContain('PUSH_GAVE_UP');
    expect(logs[0]).toContain('app-down');
    expect(logs[0]).not.toContain('push.example');
  });

  it('gives up after one hour', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 1);
    await addRow(db, serverId, { createdAt: new Date(T0.getTime() - 3_600_000) });
    const { deps: d } = deps(db, serverId, () => Promise.resolve({ statusCode: 500 }));
    await sendOutbox(d);
    const [row] = await db.select().from(alertOutbox);
    expect(row?.attempts).toBe(1);
    expect(row?.gaveUpAt).toEqual(T0);
  });

  it('no subscriptions marks sent', async () => {
    const { db, serverId } = await setup();
    await addRow(db, serverId);
    const { deps: d } = deps(db, serverId, vi.fn<Send>(ok));
    expect(await sendOutbox(d)).toEqual({ sent: 1, failed: 0 });
    const [row] = await db.select().from(alertOutbox);
    expect(row?.sentAt).toEqual(T0);
    expect(row?.lastError).toBe('no-subscriptions');
  });

  it('payload is under 3 KB', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 1);
    await addRow(db, serverId, { title: 'é'.repeat(60), body: 'ñ'.repeat(200) });
    const send = vi.fn<Send>(ok);
    const { deps: d } = deps(db, serverId, send);
    await sendOutbox(d);
    expect(Buffer.byteLength((send.mock.calls[0] as Parameters<Send>)[1])).toBeLessThan(3072);
  });

  it('a row with an invalid payload is given up, not sent', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 1);
    await addRow(db, serverId, { url: 'no-slash' });
    const send = vi.fn<Send>(ok);
    const { deps: d, logs } = deps(db, serverId, send);
    expect(await sendOutbox(d)).toEqual({ sent: 0, failed: 1 });
    expect(send).not.toHaveBeenCalled();
    const [row] = await db.select().from(alertOutbox);
    expect(row?.gaveUpAt).toEqual(T0);
    expect(logs[0]).toContain('PUSH_GAVE_UP');
  });

  it('the push carries the real open problems', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 1);
    await addRow(db, serverId);
    await addProblem(db, serverId, 'real-one');
    await addProblem(db, serverId, 'real-two');
    await addProblem(db, serverId, 'silenced', { muted: true });
    await addProblem(db, serverId, 'test-app', { isTest: true });
    await addProblem(db, serverId, 'solved', { status: 'resolved' });
    const send = vi.fn<Send>(ok);
    await sendOutbox(deps(db, serverId, send).deps);
    expect(PushPayload.parse(JSON.parse((send.mock.calls[0] as Parameters<Send>)[1])).badge).toBe(2);
  });

  it('no open problems sends badge 0', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 1);
    await addRow(db, serverId);
    const send = vi.fn<Send>(ok);
    await sendOutbox(deps(db, serverId, send).deps);
    expect(PushPayload.parse(JSON.parse((send.mock.calls[0] as Parameters<Send>)[1])).badge).toBe(0);
  });

  it('with an empty queue nothing is counted, and a batch is counted once', async () => {
    const { db, serverId } = await setup();
    await addPhones(db, serverId, 1);
    const { deps: d } = deps(db, serverId, vi.fn<Send>(ok));
    await sendOutbox(d);
    expect(countOpenProblems).not.toHaveBeenCalled();
    await addRow(db, serverId, { tag: 'one' });
    await addRow(db, serverId, { tag: 'two' });
    await sendOutbox(d);
    expect(countOpenProblems).toHaveBeenCalledTimes(1);
  });
});
