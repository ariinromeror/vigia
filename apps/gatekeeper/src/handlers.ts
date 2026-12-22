import type { AppActionBody, GetAppMetricsBody, ReadLogsBody, StreamLogsBody } from '@vigia/shared';
import { restartApp, startApp, stopApp } from './docker/app-actions.ts';
import { freeSpace, planFreeSpaceNow } from './docker/free-space.ts';
import { getAppMetrics } from './docker/app-metrics.ts';
import type { UsageTracker } from './docker/app-usage.ts';
import { withUsage } from './docker/apps-sampler.ts';
import { listApps } from './docker/list-apps.ts';
import { readLogs } from './docker/read-logs.ts';
import { streamLogs } from './docker/stream-logs.ts';
import { runBackupNow } from './host/backup-now.ts';
import type { HostSampler } from './host/host-sampler.ts';
import type { OpHandlers } from './server/ops.ts';
import { streamResult } from './server/stream-result.ts';

const OK = { ok: true } as const;

/** The two sockets of the host that the system repairs talk to. */
export interface HostSockets {
  backupNowSocket: string;
  imagesInUseSocket: string;
}

/** Wires every op to the code that serves it. Bodies were already validated by the op schemas. */
export function buildHandlers(
  sampler: HostSampler,
  dockerSocket: string,
  usage: { tracker: UsageTracker; now: () => number },
  host: HostSockets,
): OpHandlers {
  const action = (run: (socket: string, name: string) => Promise<void>) => async (body: unknown) => {
    await run(dockerSocket, (body as AppActionBody).name);
    return OK;
  };
  return {
    getHostStatus: () => sampler.sample(),
    listApps: async () => (await listApps(dockerSocket)).map((a) => withUsage(a, usage.tracker, usage.now())),
    getAppMetrics: (body) => getAppMetrics(dockerSocket, (body as GetAppMetricsBody).name, usage.tracker, usage.now()),
    restartApp: action(restartApp),
    stopApp: action(stopApp),
    startApp: action(startApp),
    readLogs: async (body) => {
      const { name, tail } = body as ReadLogsBody;
      return { lines: await readLogs(dockerSocket, name, tail) };
    },
    runBackupNow: () => runBackupNow(host.backupNowSocket),
    planFreeSpace: () => planFreeSpaceNow(dockerSocket, host.imagesInUseSocket),
    freeSpace: () => freeSpace(dockerSocket, host.imagesInUseSocket),
    streamLogs: (body, ctx) => {
      const { name, tail } = body as StreamLogsBody;
      return Promise.resolve(streamResult(streamLogs(dockerSocket, name, tail, ctx?.signal)));
    },
  };
}
