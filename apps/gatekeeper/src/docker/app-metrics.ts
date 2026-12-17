import { type AppInfo, AppNameSchema } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import { type InspectResult, appInfoFromInspect } from './app-info.ts';
import type { UsageTracker } from './app-usage.ts';
import { withUsage } from './apps-sampler.ts';
import { dockerJson } from './docker-request.ts';

/** One container as AppInfo, with the last cpu and memory use the sampler read. */
export async function getAppMetrics(socket: string, name: string, tracker: UsageTracker, nowMs: number): Promise<AppInfo> {
  if (!AppNameSchema.safeParse(name).success) throw new GatekeeperError('GK_BAD_BODY', 'app name is not valid');
  const inspect = await dockerJson<InspectResult>(socket, 'GET', `/containers/${name}/json`);
  return withUsage(appInfoFromInspect(inspect), tracker, nowMs);
}
