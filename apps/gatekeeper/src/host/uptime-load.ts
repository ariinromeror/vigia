import { GatekeeperError } from '../errors.ts';
import { readRequired, toNumber } from './read-file.ts';

export interface LoadReading {
  load1: number;
  load5: number;
  load15: number;
}

export async function readLoad(procDir: string): Promise<LoadReading> {
  const path = `${procDir}/loadavg`;
  const [load1, load5, load15] = (await readRequired('load', path)).trim().split(/\s+/).slice(0, 3).map((s) => toNumber(s));
  if (load1 == null || load5 == null || load15 == null) {
    throw new GatekeeperError('GK_HOST_READ', `load: cannot parse ${path}`);
  }
  return { load1, load5, load15 };
}

export async function readUptime(procDir: string): Promise<number> {
  const path = `${procDir}/uptime`;
  const seconds = toNumber((await readRequired('uptime', path)).trim().split(/\s+/)[0] ?? null);
  if (seconds === null) throw new GatekeeperError('GK_HOST_READ', `uptime: cannot parse ${path}`);
  return seconds;
}
