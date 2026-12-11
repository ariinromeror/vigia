import { readOptional } from './read-file.ts';

export interface SmartReading {
  ok: boolean;
  wearPct: number | null;
  reallocatedSectors: number | null;
  tempC: number | null;
  checkedAt: string;
}

const MAX_AGE_MS = 3 * 3600 * 1000;

function obj(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function reallocated(doc: Record<string, unknown>): number | null {
  const table = obj(doc['ata_smart_attributes'])?.['table'];
  if (!Array.isArray(table)) return null;
  for (const row of table as unknown[]) {
    const attr = obj(row);
    if (attr?.['id'] === 5) return num(obj(attr['raw'])?.['value']);
  }
  return null;
}

/** Reads smartctl -j output; null when absent, malformed, or older than 3 h. */
export async function readSmart(file: string, now: Date): Promise<SmartReading | null> {
  const text = await readOptional(file);
  if (text === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const doc = obj(parsed);
  const passed = obj(doc?.['smart_status'])?.['passed'];
  const timeT = num(obj(doc?.['local_time'])?.['time_t']);
  if (doc === null || typeof passed !== 'boolean' || timeT === null) return null;
  if (now.getTime() - timeT * 1000 > MAX_AGE_MS) return null;
  return {
    ok: passed,
    wearPct: num(obj(doc['nvme_smart_health_information_log'])?.['percentage_used']) ?? num(obj(doc['endurance_used'])?.['current_percent']),
    reallocatedSectors: reallocated(doc),
    tempC: num(obj(doc['temperature'])?.['current']),
    checkedAt: new Date(timeT * 1000).toISOString(),
  };
}
