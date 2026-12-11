import type { AppActionBody, GetAppMetricsBody, StreamLogsBody } from '@vigia/shared';
import { restartApp, startApp, stopApp } from './docker/app-actions.ts';
import { getAppMetrics } from './docker/app-metrics.ts';
import { listApps } from './docker/list-apps.ts';
import { streamLogs } from './docker/stream-logs.ts';
import type { HostSampler } from './host/host-sampler.ts';
import type { OpHandlers } from './server/ops.ts';
import { streamResult } from './server/stream-result.ts';

const OK = { ok: true } as const;

/** Wires every op to the code that serves it. Bodies were already validated by the op schemas. */
export function buildHandlers(sampler: HostSampler, dockerSocket: string): OpHandlers {
  const action = (run: (socket: string, name: string) => Promise<void>) => async (body: unknown) => {
    await run(dockerSocket, (body as AppActionBody).name);
    return OK;
  };
  return {
    getHostStatus: () => sampler.sample(),
    listApps: () => listApps(dockerSocket),
    getAppMetrics: (body) => getAppMetrics(dockerSocket, (body as GetAppMetricsBody).name),
    restartApp: action(restartApp),
    stopApp: action(stopApp),
    startApp: action(startApp),
    streamLogs: (body, ctx) => {
      const { name, tail } = body as StreamLogsBody;
      return Promise.resolve(streamResult(streamLogs(dockerSocket, name, tail, ctx?.signal)));
    },
  };
}
