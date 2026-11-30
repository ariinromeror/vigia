import { Secret, TOTP } from 'otpauth';

export type TotpCheck = { ok: true; step: number } | { ok: false };

const PERIOD_S = 30;

export function createTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

function buildTotp(secret: string, label: string, issuer: string): TOTP {
  return new TOTP({
    issuer,
    label,
    algorithm: 'SHA1',
    digits: 6,
    period: PERIOD_S,
    secret: Secret.fromBase32(secret),
  });
}

export function totpUri(secret: string, username: string, issuer = 'Vigía'): string {
  return buildTotp(secret, username, issuer).toString();
}

export function checkTotp(
  secret: string,
  code: string,
  now: number,
  lastStep: number | null,
): TotpCheck {
  if (!/^\d{6}$/.test(code)) return { ok: false };
  const delta = buildTotp(secret, 'check', 'check').validate({
    token: code,
    timestamp: now,
    window: 1,
  });
  if (delta === null) return { ok: false };
  const step = Math.floor(now / (PERIOD_S * 1000)) + delta;
  if (lastStep !== null && step <= lastStep) return { ok: false };
  return { ok: true, step };
}
