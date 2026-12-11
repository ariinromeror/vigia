import { readFile, readdir } from 'node:fs/promises';
import { GatekeeperError } from '../errors.ts';

/** Reads a file the host status cannot do without; failure names the part and the path. */
export async function readRequired(part: string, path: string): Promise<string> {
  try {
    return await readFile(path, 'utf8');
  } catch (cause) {
    throw new GatekeeperError('GK_HOST_READ', `${part}: cannot read ${path}`, { cause });
  }
}

/** Reads an optional file; any failure gives null. */
export async function readOptional(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch {
    return null;
  }
}

/** Lists a directory; any failure gives an empty list. */
export async function listOptional(path: string): Promise<string[]> {
  try {
    return (await readdir(path)).sort();
  } catch {
    return [];
  }
}

/** Parses a finite number from text; anything else gives null. */
export function toNumber(text: string | null): number | null {
  if (text === null || text.trim() === '') return null;
  const value = Number(text.trim());
  return Number.isFinite(value) ? value : null;
}

/** Reads an optional file holding one number. */
export async function readOptionalNumber(path: string): Promise<number | null> {
  return toNumber(await readOptional(path));
}
