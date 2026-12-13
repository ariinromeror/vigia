import { describe, expect, it } from 'vitest';
import {
  SetupAddressSchema,
  SetupPhaseSchema,
  SetupStateSchema,
  SetupTotpBodySchema,
  SetupUserBodySchema,
  UnlockBodySchema,
} from './setup-schemas.ts';

describe('setup schemas', () => {
  it.each(['needs-code', 'open', 'finishing', 'done'])('accepts phase %s', (phase) => {
    expect(SetupPhaseSchema.safeParse(phase).success).toBe(true);
    expect(SetupStateSchema.safeParse({ phase }).success).toBe(true);
  });

  it('rejects an unknown phase', () => {
    expect(SetupPhaseSchema.safeParse('started').success).toBe(false);
  });

  it('unlock needs a code of 1 to 64 characters', () => {
    expect(UnlockBodySchema.safeParse({ code: 'ABCD-EFGH-JKMN' }).success).toBe(true);
    expect(UnlockBodySchema.safeParse({ code: '' }).success).toBe(false);
    expect(UnlockBodySchema.safeParse({ code: 'x'.repeat(65) }).success).toBe(false);
  });

  it('user body needs a 12 to 256 character password', () => {
    const ok = { username: 'arin', password: 'x'.repeat(12) };
    expect(SetupUserBodySchema.safeParse(ok).success).toBe(true);
    expect(SetupUserBodySchema.safeParse({ ...ok, password: 'x'.repeat(11) }).success).toBe(false);
    expect(SetupUserBodySchema.safeParse({ ...ok, password: 'x'.repeat(257) }).success).toBe(false);
  });

  it('user body accepts a mixed-case name (the API normalizes it) and rejects a bad shape', () => {
    const password = 'x'.repeat(12);
    expect(SetupUserBodySchema.safeParse({ username: ' Arin ', password }).success).toBe(true);
    expect(SetupUserBodySchema.safeParse({ username: 'ab', password }).success).toBe(false);
    expect(SetupUserBodySchema.safeParse({ username: 'a'.repeat(40), password }).success).toBe(false);
  });

  it('totp body needs exactly 6 digits', () => {
    expect(SetupTotpBodySchema.safeParse({ code: '123456' }).success).toBe(true);
    expect(SetupTotpBodySchema.safeParse({ code: '12345' }).success).toBe(false);
    expect(SetupTotpBodySchema.safeParse({ code: '12345a' }).success).toBe(false);
  });

  it('address needs a known tls mode', () => {
    expect(SetupAddressSchema.safeParse({ address: 'vigia.example.org', tlsMode: 'tailscale' }).success).toBe(true);
    expect(SetupAddressSchema.safeParse({ address: 'a', tlsMode: 'cloudflare' }).success).toBe(true);
    expect(SetupAddressSchema.safeParse({ address: 'a', tlsMode: 'none' }).success).toBe(false);
  });
});
