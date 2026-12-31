import { describe, expect, it } from 'vitest';
import { answerLine, refusal } from './answer.ts';
import { InstallerError } from './errors.ts';

describe('answer', () => {
  it('names a known failure and adds what the caller may know', () => {
    const locked = new InstallerError('CODE_LOCKED', { lockedUntil: '2026-01-01T00:00:00.000Z' });
    expect(refusal(locked)).toEqual({ ok: false, error: 'CODE_LOCKED', lockedUntil: '2026-01-01T00:00:00.000Z' });
  });

  it('says nothing about an unexpected failure', () => {
    expect(refusal(new Error('/etc/secret 123456'))).toEqual({ ok: false, error: 'UNEXPECTED' });
  });

  it('is a single JSON line', () => {
    expect(answerLine({ ok: false, error: 'NOT_READY' })).toBe('{"ok":false,"error":"NOT_READY"}\n');
  });
});
