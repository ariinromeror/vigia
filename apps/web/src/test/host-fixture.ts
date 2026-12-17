import { DEFAULT_APP_CARD, type AppsSnapshot, type HostStatus } from '@vigia/shared';

const GB = 1024 ** 3;

export const HOST: HostStatus = {
  at: '2030-01-01T00:00:00.000Z',
  cpuPct: 14,
  memUsedBytes: 2.9 * GB,
  memTotalBytes: 3.8 * GB,
  swapUsedBytes: 0,
  swapTotalBytes: 0,
  diskUsedBytes: 60 * GB,
  diskTotalBytes: 153 * GB,
  load1: 0,
  load5: 0,
  load15: 0,
  netRxBps: 0,
  netTxBps: 0,
  uptimeS: 5,
  tempC: 52,
  battery: null,
  smart: null,
  facts: null,
};

function app(name: string, state: 'running' | 'exited'): AppsSnapshot['apps'][number] {
  return {
    name,
    image: 'img',
    state,
    health: 'none',
    manageable: true,
    restartCount: 0,
    startedAt: null,
    cpuPct: null,
    memBytes: null,
    card: DEFAULT_APP_CARD,
  };
}

export const APPS: AppsSnapshot = {
  at: '2030-01-01T00:00:00.000Z',
  apps: [app('nube', 'running'), app('fotos', 'running'), app('copias', 'exited')],
};
