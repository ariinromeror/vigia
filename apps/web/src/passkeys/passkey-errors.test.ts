import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '../api/api-fetch.ts';
import { toPasskeyFailure } from './passkey-errors.ts';

function deviceError(name: string, code?: string): Error {
  const error = new Error('device said no');
  error.name = name;
  if (code) Object.assign(error, { code });
  return error;
}

describe('toPasskeyFailure', () => {
  it('a cancelled or timed-out face check is "cancelled"', () => {
    expect(toPasskeyFailure(deviceError('NotAllowedError'))).toBe('cancelled');
    expect(toPasskeyFailure(deviceError('AbortError'))).toBe('cancelled');
  });
  it('a device that is already registered is "exists", from the device or the server', () => {
    expect(
      toPasskeyFailure(
        deviceError('InvalidStateError', 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED'),
      ),
    ).toBe('exists');
    expect(toPasskeyFailure(new ApiRequestError(409, 'PASSKEY_EXISTS'))).toBe('exists');
  });
  it('a key the server no longer knows is "unknown-key"', () => {
    expect(toPasskeyFailure(new ApiRequestError(401, 'PASSKEY_UNKNOWN'))).toBe('unknown-key');
  });
  it('too many tries is "rate-limited"', () => {
    expect(toPasskeyFailure(new ApiRequestError(429, 'rate_limited'))).toBe('rate-limited');
  });
  it('anything else is "generic"', () => {
    expect(toPasskeyFailure(new ApiRequestError(401, 'PASSKEY_REJECTED'))).toBe('generic');
    expect(toPasskeyFailure(new ApiRequestError(0, 'network_error'))).toBe('generic');
    expect(toPasskeyFailure(deviceError('SecurityError'))).toBe('generic');
    expect(toPasskeyFailure('boom')).toBe('generic');
  });
});
