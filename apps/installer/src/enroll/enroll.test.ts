import { existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import { totpUri } from '@vigia/shared/totp';
import QRCode from 'qrcode';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkCode, MAX_FAILURES } from '../code/check-code.ts';
import { readCodeState } from '../code/code-state.ts';
import { InstallerError } from '../errors.ts';
import { codeAt, enrolled, NOW, wrongCodeAt } from '../test-support/code-fixture.ts';
import { confirmEnrolment, discardEnrolment, enrolmentStatus, startEnrolment } from './enroll.ts';

type Fixture = ReturnType<typeof enrolled>;

/** A server where nobody has enrolled yet. */
function fresh(): Fixture {
  const fx = enrolled();
  rmSync(fx.keyPath);
  rmSync(fx.statePath);
  return fx;
}
const paths = (fx: Fixture) => ({ key: fx.keyPath, state: fx.statePath });
const pendingPath = (fx: Fixture) => `${fx.keyPath}.new`;
const pendingSecret = (fx: Fixture) => (JSON.parse(readFileSync(pendingPath(fx), 'utf8')) as { secret: string }).secret;
const keyOf = (fx: Fixture) => readFileSync(fx.keyPath, 'utf8').trim();
const check = (fx: Fixture, secret: string, now = NOW) => {
  try {
    checkCode({ code: codeAt(secret, now), now, keyPath: fx.keyPath, statePath: fx.statePath });
  } catch (error) {
    return (error as InstallerError).code;
  }
  return 'PASSED';
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('startEnrolment', () => {
  it('new does not touch the key in use', async () => {
    const fx = enrolled({ version: 1, confirmed: true, lastStep: 7, failures: 2, lockedUntil: null });
    const before = [readFileSync(fx.keyPath, 'utf8'), readFileSync(fx.statePath, 'utf8')];
    await startEnrolment(paths(fx));
    expect([readFileSync(fx.keyPath, 'utf8'), readFileSync(fx.statePath, 'utf8')]).toEqual(before);
    expect(pendingSecret(fx)).toMatch(/^[A-Z2-7]{32}$/);
    expect(pendingSecret(fx)).not.toBe(fx.secret);
    expect(statSync(pendingPath(fx)).mode & 0o777).toBe(0o600);
  });

  it('the image is the code of the new key, under the name Vigía instalar', async () => {
    const fx = fresh();
    const image = await startEnrolment(paths(fx));
    const uri = totpUri(pendingSecret(fx), 'servidor', 'Vigía instalar');
    expect(uri).toContain('Vig%C3%ADa%20instalar:servidor');
    expect(image.equals(await QRCode.toBuffer(uri, { scale: 6 }))).toBe(true);
  });

  it('a key that is not confirmed does not open the installer', async () => {
    const first = fresh();
    await startEnrolment(paths(first));
    expect(check(first, pendingSecret(first))).toBe('CODE_NOT_ENROLLED');

    const again = enrolled();
    await startEnrolment(paths(again));
    expect(check(again, pendingSecret(again))).toBe('CODE_WRONG');
    expect(check(again, again.secret)).toBe('PASSED');
  });
});

describe('confirmEnrolment', () => {
  it('confirm swaps the key and resets the failures', async () => {
    const fx = enrolled({ version: 1, confirmed: true, lastStep: 1, failures: 5, lockedUntil: NOW + 60_000 });
    await startEnrolment(paths(fx));
    const secret = pendingSecret(fx);
    expect(confirmEnrolment(codeAt(secret, NOW), NOW, paths(fx))).toBe('CONFIRMED');
    expect(keyOf(fx)).toBe(secret);
    expect(statSync(fx.keyPath).mode & 0o777).toBe(0o600);
    expect(existsSync(pendingPath(fx))).toBe(false);
    expect(readCodeState(fx.statePath)).toEqual({ version: 1, confirmed: true, lastStep: Math.floor(NOW / 30_000), failures: 0, lockedUntil: null });
    // The code that confirmed it cannot be used again.
    expect(check(fx, secret)).toBe('CODE_WRONG');
    expect(check(fx, secret, NOW + 30_000)).toBe('PASSED');
  });

  it('a first enrolment opens the installer', async () => {
    const fx = fresh();
    await startEnrolment(paths(fx));
    const secret = pendingSecret(fx);
    expect(confirmEnrolment(codeAt(secret, NOW), NOW, paths(fx))).toBe('CONFIRMED');
    expect(check(fx, secret, NOW + 30_000)).toBe('PASSED');
  });

  it('five wrong codes throw the new key away and keep the old one', async () => {
    const fx = enrolled();
    await startEnrolment(paths(fx));
    const wrong = wrongCodeAt(pendingSecret(fx), NOW);
    const answers = Array.from({ length: MAX_FAILURES }, () => confirmEnrolment(wrong, NOW, paths(fx)));
    expect(answers).toEqual(['WRONG', 'WRONG', 'WRONG', 'WRONG', 'DISCARDED']);
    expect(existsSync(pendingPath(fx))).toBe(false);
    expect(keyOf(fx)).toBe(fx.secret);
    expect(check(fx, fx.secret)).toBe('PASSED');
  });

  it('there is nothing to confirm without a new key', () => {
    const fx = enrolled();
    expect(confirmEnrolment(codeAt(fx.secret, NOW), NOW, paths(fx))).toBe('DISCARDED');
    expect(keyOf(fx)).toBe(fx.secret);
  });
});

describe('discardEnrolment and enrolmentStatus', () => {
  it('says where the enrolment is', async () => {
    const fx = fresh();
    expect(enrolmentStatus(paths(fx))).toBe('NONE');
    await startEnrolment(paths(fx));
    expect(enrolmentStatus(paths(fx))).toBe('PENDING');
    confirmEnrolment(codeAt(pendingSecret(fx), NOW), NOW, paths(fx));
    expect(enrolmentStatus(paths(fx))).toBe('ENROLLED');
    await startEnrolment(paths(fx));
    discardEnrolment(paths(fx));
    expect(enrolmentStatus(paths(fx))).toBe('ENROLLED');
    expect(existsSync(pendingPath(fx))).toBe(false);
  });

  it('a key that was never confirmed counts as none', () => {
    const fx = enrolled({ version: 1, confirmed: false, lastStep: null, failures: 0, lockedUntil: null });
    expect(enrolmentStatus(paths(fx))).toBe('NONE');
  });
});
