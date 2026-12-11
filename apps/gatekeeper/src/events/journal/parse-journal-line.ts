export interface JournalEntry {
  cursor: string;
  /** __REALTIME_TIMESTAMP in microseconds since the epoch. */
  realtimeUs: number;
  message: string;
  priority: number | null;
  identifier: string | null;
  /** _SYSTEMD_UNIT: the unit the line came from. */
  systemdUnit: string | null;
  /** UNIT: the unit a message from systemd is about. */
  unit: string | null;
  transport: string | null;
  messageId: string | null;
}

const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

function messageOf(v: unknown): string | null {
  if (typeof v === 'string') return v;
  // journald sends MESSAGE as an array of bytes when it holds non-UTF-8 data.
  if (Array.isArray(v) && v.every((b) => typeof b === 'number')) return Buffer.from(v).toString('utf8');
  return null;
}

/** Turns one `journalctl -o json` line into an entry. Returns null when it is not a usable entry. */
export function parseJournalLine(line: string): JournalEntry | null {
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const cursor = text(o['__CURSOR']);
  const message = messageOf(o['MESSAGE']);
  const realtimeUs = Number(o['__REALTIME_TIMESTAMP']);
  if (cursor === null || message === null || !Number.isFinite(realtimeUs)) return null;
  const priority = Number(o['PRIORITY']);
  return {
    cursor,
    realtimeUs,
    message,
    priority: o['PRIORITY'] === undefined || !Number.isFinite(priority) ? null : priority,
    identifier: text(o['SYSLOG_IDENTIFIER']),
    systemdUnit: text(o['_SYSTEMD_UNIT']),
    unit: text(o['UNIT']),
    transport: text(o['_TRANSPORT']),
    messageId: text(o['MESSAGE_ID']),
  };
}
