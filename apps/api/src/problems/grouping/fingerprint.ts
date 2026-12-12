import { createHash } from 'node:crypto';
import type { RawEvent } from '@vigia/shared';
import { normalizeMessage } from './normalize.ts';

const TRACEBACK_HEAD = 'Traceback (most recent call last):';
const TITLE_MAX = 200;

/** The line that names the error: the first one, or the last one of a Python traceback. */
export function headline(message: string): string {
  const lines = message.split('\n');
  if ((lines[0] ?? '').trim() === TRACEBACK_HEAD) {
    const last = lines.filter((l) => l.trim() !== '').at(-1);
    return (last ?? lines[0] ?? '').trim();
  }
  return (lines[0] ?? '').trim();
}

function keyOf(e: RawEvent): string {
  if (e.kind === 'ssh-failed') return 'ssh-failed';
  if (e.kind === 'oom-kill') return e.fields.process ?? normalizeMessage(headline(e.message));
  if (e.kind === 'service-failed') return e.unit ?? normalizeMessage(headline(e.message));
  return normalizeMessage(headline(e.message));
}

/** Same fingerprint = same problem: sha256 of source, kind and the normalized key. */
export function fingerprintOf(e: RawEvent): string {
  return createHash('sha256')
    .update(`${e.source}\n${e.kind}\n${keyOf(e)}`)
    .digest('hex');
}

export function titleOf(e: RawEvent): string {
  return headline(e.message).slice(0, TITLE_MAX);
}
