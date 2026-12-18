import { alertOutbox, auditLog, raiseAlert, timelineEvents } from '@vigia/db';
import { sql } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { buildActionKit } from '../../test/actions-kit.ts';
import type { ActionKit } from '../../test/actions-kit.ts';
import { codeAt } from '../../test/user.ts';
import { runAction } from './run-action.ts';

let kit: ActionKit;
afterEach(async () => {
  await kit.close();
});

const run = (app: string, code: string, action: 'restart' | 'stop' | 'start' = 'restart') =>
  runAction(kit.deps, { user: 'arin', userId: kit.userId, device: 'Linux', app, action, code });
const good = (offsetMs = 0) => codeAt(kit.secret, kit.clock.now + offsetMs);
const codeOf = async (p: Promise<unknown>): Promise<unknown> => ((await p.catch((e: unknown) => e)) as { code: string }).code;
const events = async () => (await kit.db.select().from(auditLog)).map((r) => `${r.event}:${r.result}`);

describe('runAction', () => {
  it('restart with good code calls gatekeeper and audits requested and done', async () => {
    kit = await buildActionKit();
    expect(await run('test-app', good())).toEqual({ app: 'test-app', action: 'restart', ok: true });
    expect(kit.calls).toEqual(['/v1/ops/restartApp:{"name":"test-app"}']);
    expect(await events()).toEqual(['action.requested:pending', 'action.done:ok']);
  });

  it('wrong code does not call gatekeeper and is audited', async () => {
    kit = await buildActionKit();
    expect(await codeOf(run('test-app', '000000'))).toBe('ACTION_CODE_INVALID');
    expect(kit.calls).toEqual([]);
    expect(await events()).toEqual(['action.code-rejected:rejected']);
  });

  it('same code twice runs the action once', async () => {
    kit = await buildActionKit();
    const code = good();
    await run('test-app', code);
    expect(await codeOf(run('test-app', code))).toBe('ACTION_CODE_USED');
    expect(kit.calls).toHaveLength(1);
  });

  it('vigia containers are not allowed', async () => {
    kit = await buildActionKit();
    for (const app of ['vigia-api-1', 'vigia-worker-1', 'vigia-gatekeeper-1', 'vigia-db-1', 'vigia-caddy-1', 'caddy']) {
      expect(await codeOf(run(app, good()))).toBe('ACTION_NOT_ALLOWED');
    }
    expect(kit.calls).toEqual([]);
    expect(await events()).toEqual([]);
  });

  it('the sample app of the stack can be restarted', async () => {
    kit = await buildActionKit();
    expect(await run('vigia-sample-app-1', good())).toEqual({ app: 'vigia-sample-app-1', action: 'restart', ok: true });
    expect(kit.calls).toHaveLength(1);
  });

  it('app without label is rejected by the gatekeeper', async () => {
    kit = await buildActionKit((_req, res) => {
      res.writeHead(403, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: { code: 'GK_NOT_MANAGEABLE', message: 'x' } }));
    });
    expect(await codeOf(run('postgres', good(), 'stop'))).toBe('ACTION_NOT_ALLOWED');
    expect(await events()).toEqual(['action.requested:pending', 'action.failed:failed']);
    expect((await kit.db.select().from(auditLog))[1]?.detail).toMatchObject({ reason: 'not-manageable' });
  });

  it('action is not run when audit write fails', async () => {
    kit = await buildActionKit();
    await kit.db.execute(sql`drop table audit_log`);
    expect(await codeOf(run('test-app', good()))).toBe('AUDIT_WRITE_FAILED');
    expect(kit.calls).toEqual([]);
  });

  it('gatekeeper timeout is audited as failed', async () => {
    kit = await buildActionKit(() => undefined);
    kit.deps.timeoutMs = 100;
    expect(await codeOf(run('test-app', good()))).toBe('ACTION_FAILED');
    expect(await events()).toEqual(['action.requested:pending', 'action.failed:failed']);
    expect((await kit.db.select().from(auditLog))[1]?.detail).toMatchObject({ reason: 'timeout' });
  });

  it('five wrong codes lock actions for 15 min', async () => {
    kit = await buildActionKit();
    for (let i = 0; i < 5; i += 1) expect(await codeOf(run('test-app', '000000'))).toBe('ACTION_CODE_INVALID');
    expect(await codeOf(run('test-app', good()))).toBe('ACTION_CODE_LOCKED');
    expect(await events()).toContain('action.code-locked:rejected');
    expect(await kit.db.select().from(alertOutbox)).toHaveLength(1);
    kit.clock.now += 15 * 60_000;
    expect(await run('test-app', good())).toMatchObject({ ok: true });
  });

  it('a lock-out still alerts after a failed panel login the same day', async () => {
    kit = await buildActionKit();
    const failedLogin = { rule: 'login-failed', subject: null, app: null, vars: {}, url: '/' } as const;
    await raiseAlert(kit.db, kit.serverId, failedLogin, new Date(kit.clock.now - 60_000));
    for (let i = 0; i < 5; i += 1) await codeOf(run('test-app', '000000'));
    expect(await kit.db.select().from(alertOutbox)).toHaveLength(2);
  });

  it('success adds timeline action and raises action-done', async () => {
    kit = await buildActionKit();
    await run('test-app', good(), 'stop');
    const [event] = await kit.db.select().from(timelineEvents);
    expect(event).toMatchObject({ kind: 'action', appName: 'test-app', subject: 'stop test-app' });
    const [alert] = await kit.db.select().from(alertOutbox);
    expect(alert?.ruleId).toBe('action-done');
    expect(alert?.body).toContain('stop');
    expect(alert?.body).toContain('test-app');
  });

  it('audit rows never contain the code', async () => {
    kit = await buildActionKit();
    const code = good();
    await run('test-app', code);
    await run('test-app', '654321').catch(() => undefined);
    const dump = JSON.stringify(await kit.db.select().from(auditLog), (_k, v: unknown) => (typeof v === 'bigint' ? String(v) : v));
    expect(dump).not.toContain(code);
    expect(dump).not.toContain('654321');
  });
});
