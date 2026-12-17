import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_CARD } from './app-card.ts';
import { AppInfo, AppsSnapshot, HostFacts, HostStatus, LogLine } from './metrics.ts';

const valid = {
  at: '2026-12-11T10:00:00.000Z',
  cpuPct: 25,
  memUsedBytes: 1,
  memTotalBytes: 2,
  swapUsedBytes: 0,
  swapTotalBytes: 0,
  diskUsedBytes: 1,
  diskTotalBytes: 2,
  load1: 0.1,
  load5: 0.2,
  load15: 0.3,
  netRxBps: 0,
  netTxBps: 0,
  uptimeS: 100,
  tempC: null,
  battery: null,
  smart: null,
};

describe('HostStatus', () => {
  it('accepts a status without optional readings', () => {
    expect(HostStatus.safeParse(valid).success).toBe(true);
  });

  it('accepts battery and smart readings, healthPct above 100', () => {
    const full = {
      ...valid,
      tempC: 41.5,
      battery: { levelPct: 80, pluggedIn: true, healthPct: 104 },
      smart: {
        ok: true,
        wearPct: null,
        reallocatedSectors: 0,
        tempC: 30,
        checkedAt: '2026-12-11T09:00:00.000Z',
      },
    };
    expect(HostStatus.safeParse(full).success).toBe(true);
  });

  it.each([
    ['cpuPct above 100', { cpuPct: 100.1 }],
    ['negative cpuPct', { cpuPct: -1 }],
    ['negative bytes', { memUsedBytes: -1 }],
    ['negative rate', { netRxBps: -1 }],
    ['negative load', { load1: -0.1 }],
    ['negative uptime', { uptimeS: -1 }],
    ['non ISO at', { at: 'yesterday' }],
    ['battery level above 100', { battery: { levelPct: 101, pluggedIn: true, healthPct: null } }],
    [
      'non ISO smart checkedAt',
      { smart: { ok: true, wearPct: null, reallocatedSectors: null, tempC: null, checkedAt: 'x' } },
    ],
  ])('rejects %s', (_name, patch) => {
    expect(HostStatus.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});

const facts = {
  at: '2026-12-11T10:00:00.000Z',
  rebootRequired: false,
  updates: 3,
  securityUpdates: 1,
  tailscalePeers: [{ id: 'nodekey:abc', name: 'laptop' }],
};

describe('HostFacts', () => {
  it('accepts valid facts and a status carrying them', () => {
    expect(HostFacts.safeParse(facts).success).toBe(true);
    expect(HostStatus.parse({ ...valid, facts }).facts).toEqual(facts);
  });

  it('status without facts defaults to null', () => {
    expect(HostStatus.parse(valid).facts).toBeNull();
  });

  it.each([
    ['negative updates', { updates: -1 }],
    ['fractional securityUpdates', { securityUpdates: 1.5 }],
    ['non ISO at', { at: 'x' }],
    ['peer without name', { tailscalePeers: [{ id: 'a' }] }],
  ])('rejects %s', (_name, patch) => {
    expect(HostFacts.safeParse({ ...facts, ...patch }).success).toBe(false);
  });
});

const app = {
  name: 'vigia-api',
  image: 'vigia/api:1',
  state: 'running',
  health: 'healthy',
  manageable: true,
  restartCount: 0,
  startedAt: '2026-12-11T10:00:00Z',
  cpuPct: null,
  memBytes: null,
};

describe('AppInfo', () => {
  it('accepts a running app', () => {
    expect(AppInfo.safeParse(app).success).toBe(true);
  });

  it('rejects unknown state, negative restartCount and extra readings', () => {
    expect(AppInfo.safeParse({ ...app, state: 'weird' }).success).toBe(false);
    expect(AppInfo.safeParse({ ...app, restartCount: -1 }).success).toBe(false);
    expect(AppInfo.safeParse({ ...app, health: 'ok' }).success).toBe(false);
  });
});

describe('AppsSnapshot and LogLine', () => {
  it('an app without card gets the default card', () => {
    const parsed = AppsSnapshot.parse({ at: '2026-12-11T10:00:00.000Z', apps: [app] });
    expect(parsed.apps[0]?.card).toEqual(DEFAULT_APP_CARD);
  });

  it('an app with a bad card is refused', () => {
    const card = { ...DEFAULT_APP_CARD, kind: 'x' };
    expect(AppInfo.safeParse({ ...app, card }).success).toBe(false);
  });

  it('accepts a snapshot of apps', () => {
    expect(AppsSnapshot.safeParse({ at: '2026-12-11T10:00:00.000Z', apps: [app] }).success).toBe(true);
    expect(AppsSnapshot.safeParse({ at: 'yesterday', apps: [] }).success).toBe(false);
  });

  it('accepts a log line and rejects a bad stream', () => {
    expect(LogLine.safeParse({ at: 'x', stream: 'stdout', text: 'hi' }).success).toBe(true);
    expect(LogLine.safeParse({ at: 'x', stream: 'stdin', text: 'hi' }).success).toBe(false);
  });
});
