import { alertOutbox, servers, users } from '@vigia/db';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { auditRows } from '../../test/audit-rows.ts';
import { codeAt } from '../../test/user.ts';
import { createCodeLock } from '../actions/code-lock.ts';
import { SecurityCodeError, confirmSecurityCode } from './confirm-security-code.ts';
import type { SessionContext } from './sessions.ts';

let t: TestApp;
let who: { session: SessionContext; headers: Record<string, string> };
let deps: Parameters<typeof confirmSecurityCode>[0];
const errors: unknown[] = [];

beforeEach(async () => {
  t = await buildTestApp();
  const [user] = await t.db.select().from(users);
  const [server] = await t.db.select().from(servers);
  if (!user || !server) throw new Error('test: seed missing');
  who = {
    session: {
      tokenHash: 'h',
      userId: user.id,
      username: user.username,
      csrfToken: 'c',
      expiresAt: new Date(t.clock.now + 1000),
      kind: 'password',
      passkeyId: null,
    },
    headers: {},
  };
  deps = {
    db: t.db,
    serverId: server.id,
    now: () => t.clock.now,
    log: { error: (obj) => errors.push(obj) },
    masterKey: t.config.masterKey,
    lock: createCodeLock(),
  };
});
afterEach(async () => {
  await t.close();
});

/** Each code moves the clock one TOTP step so it is fresh. */
const freshCode = () => {
  t.clock.now += 30_000;
  return codeAt(t.secret, t.clock.now);
};
const refused = (code: string) =>
  confirmSecurityCode(deps, who, code).then(() => undefined, (e: unknown) => e);

describe('confirmSecurityCode', () => {
  it('a good code passes', async () => {
    await expect(confirmSecurityCode(deps, who, freshCode())).resolves.toBeUndefined();
  });

  it('a wrong code answers 401 SECURITY_CODE_INVALID and leaves an audit line', async () => {
    const err = await refused('000000');
    expect(err).toBeInstanceOf(SecurityCodeError);
    expect(err).toMatchObject({ code: 'SECURITY_CODE_INVALID', status: 401 });
    const [row] = await auditRows(t.db, 'action.code-rejected');
    expect(row).toMatchObject({ target: 'security', result: 'rejected', detail: { scope: 'security', reason: 'invalid' } });
    expect(JSON.stringify({ ...row, id: 0 })).not.toContain('000000');
  });

  it('a repeated code answers SECURITY_CODE_USED and does not count toward the lock', async () => {
    const code = freshCode();
    await confirmSecurityCode(deps, who, code);
    for (let i = 0; i < 6; i += 1) {
      expect(await refused(code)).toMatchObject({ code: 'SECURITY_CODE_USED', status: 401 });
    }
    expect(deps.lock.isLocked(who.session.userId, t.clock.now)).toBe(false);
    await expect(confirmSecurityCode(deps, who, freshCode())).resolves.toBeUndefined();
  });

  it('five wrong codes lock it with 423 and raise one alert', async () => {
    for (let i = 0; i < 5; i += 1) {
      expect(await refused('000000')).toMatchObject({ code: 'SECURITY_CODE_INVALID' });
    }
    expect(await refused(freshCode())).toMatchObject({ code: 'SECURITY_CODE_LOCKED', status: 423 });
    expect(await auditRows(t.db, 'action.code-locked')).toHaveLength(1);
    const alerts = (await t.db.select().from(alertOutbox)).filter((r) => r.ruleId === 'login-failed');
    expect(alerts).toHaveLength(1);
  });

  it('shares its lock with the other screens', async () => {
    deps.lock.recordFailure(who.session.userId, t.clock.now);
    for (let i = 0; i < 3; i += 1) deps.lock.recordFailure(who.session.userId, t.clock.now);
    expect(await refused('000000')).toMatchObject({ code: 'SECURITY_CODE_INVALID' });
    expect(await refused(freshCode())).toMatchObject({ code: 'SECURITY_CODE_LOCKED' });
  });
});
