import { describe, expect, it } from 'vitest';
import { GatekeeperError } from './errors.ts';

describe('GatekeeperError', () => {
  it('keeps code, message and cause', () => {
    const cause = new Error('ENOENT');
    const err = new GatekeeperError('GK_HOST_READ', 'memory: cannot read /x', { cause });
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('GatekeeperError');
    expect(err.code).toBe('GK_HOST_READ');
    expect(err.message).toBe('memory: cannot read /x');
    expect(err.cause).toBe(cause);
  });
});
