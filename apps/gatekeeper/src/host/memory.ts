import { GatekeeperError } from '../errors.ts';
import { readRequired } from './read-file.ts';

export interface MemoryReading {
  memUsedBytes: number;
  memTotalBytes: number;
  swapUsedBytes: number;
  swapTotalBytes: number;
}

function parseMeminfo(text: string): Map<string, number> {
  const values = new Map<string, number>();
  for (const line of text.split('\n')) {
    const match = /^(\w+):\s+(\d+)\s*kB/.exec(line);
    if (match?.[1] !== undefined && match[2] !== undefined) values.set(match[1], Number(match[2]) * 1024);
  }
  return values;
}

/** Memory used = MemTotal - MemAvailable; swap used = SwapTotal - SwapFree. */
export async function readMemory(procDir: string): Promise<MemoryReading> {
  const path = `${procDir}/meminfo`;
  const values = parseMeminfo(await readRequired('memory', path));
  const total = values.get('MemTotal');
  const available = values.get('MemAvailable');
  const swapTotal = values.get('SwapTotal');
  const swapFree = values.get('SwapFree');
  if (total === undefined || available === undefined || swapTotal === undefined || swapFree === undefined) {
    throw new GatekeeperError('GK_HOST_READ', `memory: cannot parse ${path}`);
  }
  return {
    memTotalBytes: total,
    memUsedBytes: Math.max(0, total - available),
    swapTotalBytes: swapTotal,
    swapUsedBytes: Math.max(0, swapTotal - swapFree),
  };
}
