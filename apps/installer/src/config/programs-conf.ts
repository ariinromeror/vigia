import { closeSync, fstatSync, openSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import { InstallerError } from '../errors.ts';

export interface ProgramsConf {
  ownerLogin: string;
  ownerId: string;
  memoryTotalMb: number;
  memoryKeepFreeMb: number;
  diskKeepFreeGb: number;
}

const amount = z.string().regex(/^\d{1,7}$/).transform(Number);
const Keys = z.strictObject({
  OWNER_LOGIN: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/),
  OWNER_ID: z.string().regex(/^\d{1,20}$/),
  MEMORY_TOTAL_MB: amount.default(1800),
  MEMORY_KEEP_FREE_MB: amount.default(400),
  DISK_KEEP_FREE_GB: amount.default(10),
});

/** Only a plain file of the expected owner that nobody else can write. */
function readProtected(path: string, expectedUid: number): string {
  let file: number | undefined;
  try {
    file = openSync(path, 'r');
    const info = fstatSync(file);
    if (!info.isFile() || info.uid !== expectedUid || (info.mode & 0o022) !== 0) throw new InstallerError('CONF_INVALID');
    return readFileSync(file, 'utf8');
  } catch {
    throw new InstallerError('CONF_INVALID');
  } finally {
    if (file !== undefined) closeSync(file);
  }
}

/** KEY=value lines and # comments. A repeated or unknown key is refused. */
function parseLines(text: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const line of text.split('\n').map((l) => l.trim())) {
    if (line === '' || line.startsWith('#')) continue;
    const match = /^([A-Z_]+)=(.*)$/.exec(line);
    const [, key, value] = match ?? [];
    if (key === undefined || value === undefined || values.has(key)) throw new InstallerError('CONF_INVALID');
    values.set(key, value);
  }
  return values;
}

export function readProgramsConf(path: string, expectedUid = 0): ProgramsConf {
  const result = Keys.safeParse(Object.fromEntries(parseLines(readProtected(path, expectedUid))));
  if (!result.success) throw new InstallerError('CONF_INVALID');
  const keys = result.data;
  return {
    ownerLogin: keys.OWNER_LOGIN,
    ownerId: keys.OWNER_ID,
    memoryTotalMb: keys.MEMORY_TOTAL_MB,
    memoryKeepFreeMb: keys.MEMORY_KEEP_FREE_MB,
    diskKeepFreeGb: keys.DISK_KEEP_FREE_GB,
  };
}
