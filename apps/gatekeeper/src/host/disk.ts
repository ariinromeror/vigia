import { statfs } from 'node:fs/promises';
import { GatekeeperError } from '../errors.ts';

export interface DiskReading {
  diskUsedBytes: number;
  diskTotalBytes: number;
}

/** Disk totals of the filesystem that holds `root`. */
export async function readDisk(root: string): Promise<DiskReading> {
  try {
    const stats = await statfs(root);
    return {
      diskTotalBytes: stats.blocks * stats.bsize,
      diskUsedBytes: (stats.blocks - stats.bfree) * stats.bsize,
    };
  } catch (cause) {
    throw new GatekeeperError('GK_HOST_READ', `disk: cannot read ${root}`, { cause });
  }
}
