import { createHash } from 'node:crypto';

/** Stable id of an event: sha256 hex of its parts joined by `|`. The api ignores a key it already has. */
export function eventKey(parts: string[]): string {
  return createHash('sha256').update(parts.join('|')).digest('hex');
}
