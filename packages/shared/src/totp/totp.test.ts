import { describe, it, expect } from 'vitest';
import { Secret, TOTP } from 'otpauth';
import { checkTotp, createTotpSecret, totpUri } from './totp.ts';

const NOW = 1_700_000_000_000;
const STEP = Math.floor(NOW / 30_000);

function codeAt(secret: string, timestamp: number): string {
  return new TOTP({
    secret: Secret.fromBase32(secret),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  }).generate({ timestamp });
}

describe('checkTotp', () => {
  it('accepts the code of the current step', () => {
    const secret = createTotpSecret();
    expect(checkTotp(secret, codeAt(secret, NOW), NOW, null)).toEqual({ ok: true, step: STEP });
  });

  it('accepts the code of the previous step', () => {
    const secret = createTotpSecret();
    expect(checkTotp(secret, codeAt(secret, NOW - 30_000), NOW, null).ok).toBe(true);
  });

  it('rejects a code two steps old', () => {
    const secret = createTotpSecret();
    expect(checkTotp(secret, codeAt(secret, NOW - 60_000), NOW, null)).toEqual({ ok: false });
  });

  it('accepts the code of the next step', () => {
    const secret = createTotpSecret();
    expect(checkTotp(secret, codeAt(secret, NOW + 30_000), NOW, null).ok).toBe(true);
  });

  it('rejects a step that was already used', () => {
    const secret = createTotpSecret();
    expect(checkTotp(secret, codeAt(secret, NOW), NOW, STEP)).toEqual({ ok: false });
  });

  it('rejects codes that are not 6 digits', () => {
    const secret = createTotpSecret();
    expect(checkTotp(secret, '12345', NOW, null)).toEqual({ ok: false });
    expect(checkTotp(secret, 'abcdef', NOW, null)).toEqual({ ok: false });
  });
});

describe('createTotpSecret', () => {
  it('returns a base32 string of 20 bytes', () => {
    const secret = createTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]+=*$/);
    expect(Secret.fromBase32(secret).bytes.length).toBe(20);
  });
});

describe('totpUri', () => {
  it('builds an otpauth URI with issuer and secret', () => {
    const secret = createTotpSecret();
    const uri = totpUri(secret, 'arin');
    expect(uri.startsWith('otpauth://totp/')).toBe(true);
    expect(uri).toContain('issuer=Vig');
    expect(uri).toContain(`secret=${secret}`);
  });
});
