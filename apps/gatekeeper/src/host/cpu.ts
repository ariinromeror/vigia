import { GatekeeperError } from '../errors.ts';
import { readRequired } from './read-file.ts';

export interface CpuSample {
  idle: number;
  total: number;
}

/** Reads the aggregate `cpu ` line of proc/stat. guest columns are already inside user/nice. */
export async function readCpuSample(procDir: string): Promise<CpuSample> {
  const path = `${procDir}/stat`;
  const text = await readRequired('cpu', path);
  const line = text.split('\n').find((l) => l.startsWith('cpu '));
  const fields = line?.trim().split(/\s+/).slice(1, 9).map(Number) ?? [];
  if (fields.length < 8 || fields.some((n) => !Number.isFinite(n))) {
    throw new GatekeeperError('GK_HOST_READ', `cpu: cannot parse ${path}`);
  }
  const [, , , idle = 0, iowait = 0] = fields;
  return { idle: idle + iowait, total: fields.reduce((a, b) => a + b, 0) };
}

/** Busy percentage between two samples; 0 when there is no usable difference. */
export function cpuPct(prev: CpuSample | null, cur: CpuSample): number {
  if (prev === null) return 0;
  const dTotal = cur.total - prev.total;
  const dIdle = cur.idle - prev.idle;
  if (dTotal <= 0 || dIdle < 0) return 0;
  return Math.min(100, Math.max(0, ((dTotal - dIdle) / dTotal) * 100));
}
