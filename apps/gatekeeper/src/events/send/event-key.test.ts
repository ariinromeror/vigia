import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { eventKey } from './event-key.ts';

describe('eventKey', () => {
  it('is sha256 hex of the parts joined by a pipe', () => {
    expect(eventKey(['journal', 'abc'])).toBe(createHash('sha256').update('journal|abc').digest('hex'));
  });

  it('differs when a part differs', () => {
    expect(eventKey(['a', 'b'])).not.toBe(eventKey(['a', 'c']));
  });
});
