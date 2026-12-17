import type { AppInfo, HostStatus } from '../metrics.ts';
import { DEFAULT_APP_CARD } from '../app-card.ts';

export const healthyHost: HostStatus = {
  at: '2026-12-11T10:00:00.000Z',
  cpuPct: 20,
  memUsedBytes: 40,
  memTotalBytes: 100,
  swapUsedBytes: 0,
  swapTotalBytes: 100,
  diskUsedBytes: 50,
  diskTotalBytes: 100,
  load1: 0.1,
  load5: 0.1,
  load15: 0.1,
  netRxBps: 0,
  netTxBps: 0,
  uptimeS: 1000,
  tempC: 50,
  battery: null,
  smart: null,
  facts: null,
};

export function app(overrides: Partial<AppInfo> = {}): AppInfo {
  return {
    name: 'web',
    image: 'web:1',
    state: 'running',
    health: 'healthy',
    manageable: true,
    restartCount: 0,
    startedAt: null,
    cpuPct: null,
    memBytes: null,
    card: DEFAULT_APP_CARD,
    ...overrides,
  };
}

export const SINCE = '2026-12-11T09:00:00.000Z';
