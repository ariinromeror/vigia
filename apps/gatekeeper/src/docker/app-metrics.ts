import { type AppInfo, AppNameSchema } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import { type InspectResult, appInfoFromInspect } from './app-info.ts';
import { dockerJson } from './docker-request.ts';

interface CpuStats {
  cpu_usage?: { total_usage?: number };
  system_cpu_usage?: number;
  online_cpus?: number;
}

interface StatsResult {
  cpu_stats?: CpuStats;
  precpu_stats?: CpuStats;
  memory_stats?: { usage?: number; stats?: { inactive_file?: number; cache?: number } };
}

function cpuPercent(stats: StatsResult): number {
  const now = stats.cpu_stats ?? {};
  const before = stats.precpu_stats ?? {};
  const cpuDelta = (now.cpu_usage?.total_usage ?? 0) - (before.cpu_usage?.total_usage ?? 0);
  const systemDelta = (now.system_cpu_usage ?? 0) - (before.system_cpu_usage ?? 0);
  if (systemDelta <= 0 || cpuDelta <= 0) return 0;
  return (cpuDelta / systemDelta) * (now.online_cpus ?? 1) * 100;
}

function memoryBytes(stats: StatsResult): number {
  const mem = stats.memory_stats ?? {};
  const cache = mem.stats?.inactive_file ?? mem.stats?.cache ?? 0;
  return Math.max(0, (mem.usage ?? 0) - cache);
}

/** One container as AppInfo, plus its current cpu and memory use. */
export async function getAppMetrics(socket: string, name: string): Promise<AppInfo> {
  if (!AppNameSchema.safeParse(name).success) throw new GatekeeperError('GK_BAD_BODY', 'app name is not valid');
  const inspect = await dockerJson<InspectResult>(socket, 'GET', `/containers/${name}/json`);
  const stats = await dockerJson<StatsResult>(socket, 'GET', `/containers/${name}/stats?stream=false&one-shot=true`);
  return { ...appInfoFromInspect(inspect), cpuPct: cpuPercent(stats), memBytes: memoryBytes(stats) };
}
