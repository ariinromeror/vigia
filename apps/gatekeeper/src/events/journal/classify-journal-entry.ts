import type { RawEvent } from '@vigia/shared';
import { eventKey } from '../send/event-key.ts';
import type { JournalEntry } from './parse-journal-line.ts';

const MAX_MESSAGE = 4096;
const UNIT_FAILED_ID = 'd9b373ed55a64feb8242e02dbe79a49c';
const OOM_ID = 'fe6faa94e7774663a0da52717891d8ef';
const MAX_ERROR_PRIORITY = 3;

const SSH_OK = /^Accepted \S+ for (\S+) from (\S+)/;
const SSH_FAILED = [
  /^Failed \S+ for (?:invalid user )?(\S+) from (\S+)/,
  /^Invalid user (\S*) from (\S+)/,
  /^Connection closed by (?:authenticating|invalid) user (\S+) (\S+)/,
];
const OOM_TEXT = /(?:Memory cgroup )?[Oo]ut of memory: Killed process \d+ \((.+?)\)/;
const DISK_TEXT = /I\/O error|EXT4-fs error|Buffer I\/O error|critical medium error|blk_update_request/;

type Partial_ = Pick<RawEvent, 'kind' | 'unit' | 'fields'>;

function classifySsh(message: string): Partial_ | null {
  const ok = SSH_OK.exec(message);
  if (ok !== null) return { kind: 'ssh-login', unit: null, fields: { user: ok[1] ?? '', ip: ok[2] ?? '' } };
  for (const re of SSH_FAILED) {
    const m = re.exec(message);
    if (m !== null) return { kind: 'ssh-failed', unit: null, fields: { user: m[1] ?? '', ip: m[2] ?? '' } };
  }
  return null;
}

function classifyOther(e: JournalEntry): Partial_ | null {
  if (e.messageId === UNIT_FAILED_ID) return { kind: 'service-failed', unit: e.unit ?? e.systemdUnit, fields: {} };
  const oom = OOM_TEXT.exec(e.message);
  if (e.messageId === OOM_ID || oom !== null) {
    return { kind: 'oom-kill', unit: e.unit ?? e.systemdUnit, fields: oom?.[1] === undefined ? {} : { process: oom[1] } };
  }
  if (e.transport === 'kernel' && DISK_TEXT.test(e.message)) return { kind: 'disk-error', unit: e.identifier, fields: {} };
  if (e.priority !== null && e.priority <= MAX_ERROR_PRIORITY) return { kind: 'system-error', unit: e.identifier, fields: {} };
  return null;
}

/** Decides what a journal entry means for Vigia, or null when it is not worth an event. */
export function classifyJournalEntry(e: JournalEntry): RawEvent | null {
  const isSsh = e.identifier === 'sshd' || e.identifier === 'sshd-session';
  const found = isSsh ? classifySsh(e.message) : classifyOther(e);
  const at = new Date(e.realtimeUs / 1000);
  if (found === null || Number.isNaN(at.getTime())) return null;
  return {
    key: eventKey(['journal', e.cursor]),
    at: at.toISOString(),
    source: 'journal',
    app: null,
    message: e.message.slice(0, MAX_MESSAGE),
    ...found,
  };
}
