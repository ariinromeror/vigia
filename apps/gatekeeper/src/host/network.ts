import { access, readdir } from 'node:fs/promises';
import { GatekeeperError } from '../errors.ts';
import { readOptionalNumber } from './read-file.ts';

export interface NetSample {
  rxBytes: number;
  txBytes: number;
  atMs: number;
}

async function isPhysical(ifaceDir: string): Promise<boolean> {
  try {
    await access(`${ifaceDir}/device`);
    return true;
  } catch {
    return false;
  }
}

/** Sums rx/tx counters of physical interfaces (the ones with a `device` entry). */
export async function readNetSample(sysDir: string, nowMs: number): Promise<NetSample> {
  const netDir = `${sysDir}/class/net`;
  let names: string[];
  try {
    names = await readdir(netDir);
  } catch (cause) {
    throw new GatekeeperError('GK_HOST_READ', `network: cannot read ${netDir}`, { cause });
  }
  const sample: NetSample = { rxBytes: 0, txBytes: 0, atMs: nowMs };
  for (const name of names) {
    const dir = `${netDir}/${name}`;
    if (!(await isPhysical(dir))) continue;
    const rx = await readOptionalNumber(`${dir}/statistics/rx_bytes`);
    const tx = await readOptionalNumber(`${dir}/statistics/tx_bytes`);
    if (rx === null || tx === null) continue;
    sample.rxBytes += rx;
    sample.txBytes += tx;
  }
  return sample;
}

function rate(prev: number, cur: number, seconds: number): number {
  return cur < prev ? 0 : (cur - prev) / seconds;
}

/** Bytes per second between two samples; 0 without a usable previous sample. */
export function netRates(prev: NetSample | null, cur: NetSample): { netRxBps: number; netTxBps: number } {
  const seconds = prev === null ? 0 : (cur.atMs - prev.atMs) / 1000;
  if (prev === null || seconds <= 0) return { netRxBps: 0, netTxBps: 0 };
  return {
    netRxBps: rate(prev.rxBytes, cur.rxBytes, seconds),
    netTxBps: rate(prev.txBytes, cur.txBytes, seconds),
  };
}
