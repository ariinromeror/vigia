import { describe, expect, it } from 'vitest';
import {
  LoginMethods,
  PasskeyAssertion,
  PasskeyCreateInput,
  PasskeyLoginInput,
  PasskeyRegistration,
  PasskeyView,
  SecurityCodeInput,
} from './passkeys.ts';

const registration = {
  id: 'AbC_-123',
  rawId: 'AbC_-123',
  type: 'public-key',
  clientExtensionResults: {},
  response: { clientDataJSON: 'eyJ0eXBlIjoi', attestationObject: 'o2NmbXRkbm9uZQ', transports: ['internal'] },
};
const assertion = {
  id: 'AbC_-123',
  rawId: 'AbC_-123',
  type: 'public-key',
  clientExtensionResults: {},
  response: { clientDataJSON: 'eyJ0eXBlIjoi', authenticatorData: 'SZYN5Y', signature: 'MEUCIQ', userHandle: 'dXNlcg' },
};

describe('SecurityCodeInput', () => {
  it('accepts six digits and nothing else', () => {
    expect(SecurityCodeInput.safeParse({ code: '123456' }).success).toBe(true);
    expect(SecurityCodeInput.safeParse({ code: '12345' }).success).toBe(false);
    expect(SecurityCodeInput.safeParse({ code: '123456', extra: 1 }).success).toBe(false);
  });
});

describe('PasskeyRegistration', () => {
  it('accepts a valid answer', () => {
    expect(PasskeyRegistration.safeParse(registration).success).toBe(true);
  });

  it('rejects a "+" in a base64url text', () => {
    expect(PasskeyRegistration.safeParse({ ...registration, id: 'ab+c' }).success).toBe(false);
  });

  it('rejects an attestation object of 20001 characters and accepts 20000', () => {
    const big = (n: number) => ({ ...registration, response: { ...registration.response, attestationObject: 'a'.repeat(n) } });
    expect(PasskeyRegistration.safeParse(big(20000)).success).toBe(true);
    expect(PasskeyRegistration.safeParse(big(20001)).success).toBe(false);
  });

  it('rejects a client data text over 4096 characters', () => {
    const big = { ...registration, response: { ...registration.response, clientDataJSON: 'a'.repeat(4097) } };
    expect(PasskeyRegistration.safeParse(big).success).toBe(false);
  });

  it('rejects another type', () => {
    expect(PasskeyRegistration.safeParse({ ...registration, type: 'password' }).success).toBe(false);
  });

  it('drops the keys it does not know', () => {
    const parsed = PasskeyRegistration.parse({ ...registration, surprise: 1, response: { ...registration.response, more: 2 } });
    expect(parsed).not.toHaveProperty('surprise');
    expect(parsed.response).not.toHaveProperty('more');
  });
});

describe('PasskeyAssertion', () => {
  it('accepts a valid answer and the optional user handle may be missing', () => {
    expect(PasskeyAssertion.safeParse(assertion).success).toBe(true);
    const bare = { clientDataJSON: assertion.response.clientDataJSON, authenticatorData: assertion.response.authenticatorData, signature: assertion.response.signature };
    expect(PasskeyAssertion.safeParse({ ...assertion, response: bare }).success).toBe(true);
  });

  it('rejects a signature with a "+"', () => {
    expect(PasskeyAssertion.safeParse({ ...assertion, response: { ...assertion.response, signature: 'a+b' } }).success).toBe(false);
  });

  it('rejects an id over 1400 characters', () => {
    expect(PasskeyAssertion.safeParse({ ...assertion, id: 'a'.repeat(1401) }).success).toBe(false);
  });
});

describe('PasskeyCreateInput', () => {
  const input = (label: string) => ({ label, response: registration });

  it('accepts a name of 1 to 60 characters, trimmed', () => {
    expect(PasskeyCreateInput.parse(input('  iPhone  ')).label).toBe('iPhone');
    expect(PasskeyCreateInput.safeParse(input('a'.repeat(60))).success).toBe(true);
  });

  it('rejects an empty name or one of 61', () => {
    expect(PasskeyCreateInput.safeParse(input('   ')).success).toBe(false);
    expect(PasskeyCreateInput.safeParse(input('a'.repeat(61))).success).toBe(false);
  });
});

describe('PasskeyLoginInput and views', () => {
  it('wraps one assertion', () => {
    expect(PasskeyLoginInput.safeParse({ response: assertion }).success).toBe(true);
    expect(PasskeyLoginInput.safeParse({ response: assertion, ids: ['x'] }).success).toBe(false);
  });

  it('describes a key for the list and the methods answer', () => {
    const view = { id: crypto.randomUUID(), label: 'iPhone', createdAt: '2026-12-19T10:00:00.000Z', lastUsedAt: null, current: true };
    expect(PasskeyView.safeParse(view).success).toBe(true);
    expect(LoginMethods.safeParse({ passkey: true }).success).toBe(true);
  });
});
