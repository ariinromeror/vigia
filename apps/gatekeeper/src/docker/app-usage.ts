/** The part of GET /containers/{name}/stats?stream=false&one-shot=true this module reads. */
export interface StatsResult {
  cpu_stats?: { cpu_usage?: { total_usage?: number }; system_cpu_usage?: number };
  memory_stats?: { usage?: number; stats?: { inactive_file?: number; cache?: number } };
}

export interface Usage {
  cpuPct: number | null;
  memBytes: number | null;
}

export const NO_USAGE: Usage = { cpuPct: null, memBytes: null };

export interface UsageTracker {
  /** Stores one reading of a running container, taken at nowMs. */
  record(name: string, startedAt: string | null, stats: StatsResult, nowMs: number): void;
  /** Last usage of the container; NO_USAGE if none, older than maxAgeMs, or from before a restart. */
  get(name: string, startedAt: string | null, nowMs: number): Usage;
  /** Forgets every container not in names. */
  keep(names: ReadonlySet<string>): void;
}

interface Reading {
  startedAt: string | null;
  at: number;
  total: number | undefined;
  system: number | undefined;
  usage: Usage;
}

/** Share of the whole server (0-100) used between two readings; null when it cannot be known. */
function cpuShare(prev: Reading | undefined, next: Omit<Reading, 'usage'>): number | null {
  if (prev?.total === undefined || prev.system === undefined) return null;
  if (next.total === undefined || next.system === undefined || prev.startedAt !== next.startedAt) return null;
  const dCpu = next.total - prev.total;
  const dSys = next.system - prev.system;
  return dCpu >= 0 && dSys > 0 ? Math.min(100, (dCpu / dSys) * 100) : null;
}

/** Keeps the last reading of each container: cpu needs two of them, one minute apart. */
export function createUsageTracker(maxAgeMs: number): UsageTracker {
  const readings = new Map<string, Reading>();
  return {
    record(name, startedAt, stats, nowMs) {
      const mem = stats.memory_stats ?? {};
      if (mem.usage === undefined) return;
      const next = {
        startedAt,
        at: nowMs,
        total: stats.cpu_stats?.cpu_usage?.total_usage,
        system: stats.cpu_stats?.system_cpu_usage,
      };
      const cache = mem.stats?.inactive_file ?? mem.stats?.cache ?? 0;
      const usage = { cpuPct: cpuShare(readings.get(name), next), memBytes: Math.max(0, mem.usage - cache) };
      readings.set(name, { ...next, usage });
    },
    get(name, startedAt, nowMs) {
      const last = readings.get(name);
      if (last === undefined || last.startedAt !== startedAt || nowMs - last.at > maxAgeMs) return NO_USAGE;
      return last.usage;
    },
    keep(names) {
      for (const name of readings.keys()) if (!names.has(name)) readings.delete(name);
    },
  };
}
