import { createHash } from 'node:crypto';
import { headline } from '@vigia/shared';
import type { RawEvent } from '@vigia/shared';
import { normalizeMessage } from './normalize.ts';

const TITLE_MAX = 200;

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
