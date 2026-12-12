import { describe, expect, it, vi } from 'vitest';
import type { AppsSnapshot, HostStatus } from '@vigia/shared';
import { createLatestStore } from './latest-store.ts';

const host = { at: '2026-12-11T10:00:00.000Z' } as HostStatus;
const apps: AppsSnapshot = { at: '2026-12-11T10:00:00.000Z', apps: [] };

describe('createLatestStore', () => {
  it('starts empty', () => {
    const store = createLatestStore();
    expect(store.getHost()).toBeNull();
    expect(store.getApps()).toBeNull();
  });

  it('keeps the latest host status with the time it was received', () => {
    const store = createLatestStore(() => 1_700_000_000_000);
    store.setHost(host);
    expect(store.getHost()).toStrictEqual({
      status: host,
      receivedAt: new Date(1_700_000_000_000),
    });
  });

  it('keeps the latest apps snapshot with the time it was received', () => {
    const store = createLatestStore(() => 5);
    store.setApps(apps);
    expect(store.getApps()).toStrictEqual({ snapshot: apps, receivedAt: new Date(5) });
  });

  it('tells listeners about each update and stops after unsubscribe', () => {
    const store = createLatestStore();
    const listener = vi.fn();
    const off = store.onUpdate(listener);
    store.setHost(host);
    store.setApps(apps);
    off();
    store.setHost(host);
    expect(listener.mock.calls).toStrictEqual([['host'], ['apps']]);
  });
});
