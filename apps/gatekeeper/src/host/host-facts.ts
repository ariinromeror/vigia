import { HostFacts } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import { readOptional } from './read-file.ts';

const CACHE_MS = 60_000;

interface Entry {
  at: number;
  value: HostFacts | null;
  warned: boolean;
}

const entries = new Map<string, Entry>();

function parse(text: string | null): HostFacts | null {
  if (text === null) return null;
  try {
    const result = HostFacts.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** Reads the facts file written by the host timer, cached 60 s. Null (logged once per path) when absent or invalid. */
export async function readHostFacts(path: string, now: Date = new Date()): Promise<HostFacts | null> {
  const cached = entries.get(path);
  if (cached !== undefined && now.getTime() - cached.at < CACHE_MS) return cached.value;
  const value = parse(await readOptional(path));
  let warned = cached?.warned ?? false;
  if (value === null && !warned) {
    const err = new GatekeeperError('GK_HOST_FACTS_UNAVAILABLE', `host facts: missing or invalid file ${path}`);
    console.error(`gatekeeper: [${err.code}] ${err.message}`);
    warned = true;
  } else if (value !== null) {
    warned = false;
  }
  entries.set(path, { at: now.getTime(), value, warned });
  return value;
}
