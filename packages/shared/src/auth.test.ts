import { describe, expect, it } from 'vitest';
import { ApiError, LoginRequest } from './auth.ts';

const valid = { username: 'arin', password: 'correct horse battery', totp: '123456' };

describe('LoginRequest', () => {
  it('accepts a valid login', () => {
    expect(LoginRequest.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['257-char password', { password: 'x'.repeat(257) }],
    ['5-digit totp', { totp: '12345' }],
    ['empty username', { username: '' }],
  ])('rejects %s', (_name, patch) => {
    expect(LoginRequest.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});

describe('ApiError', () => {
  it('rejects an unknown error code', () => {
    expect(ApiError.safeParse({ error: 'boom' }).success).toBe(false);
  });
});
