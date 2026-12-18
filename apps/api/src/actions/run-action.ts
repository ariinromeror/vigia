import { AuditWriteError, insertTimelineEvent, raiseAlert, writeAudit } from '@vigia/db';
import type { Db } from '@vigia/db';
import { isPanelContainer } from '@vigia/shared';
import type { ActionResult, AppAction, AuditEntry } from '@vigia/shared';
import type { GatekeeperDeps } from '../gatekeeper-client/index.ts';
import { verifyActionCode } from '../auth/verify-action-code.ts';
import { ActionError } from './action-errors.ts';
import type { CodeLock } from './code-lock.ts';
import { callActionOp } from './gatekeeper-step.ts';

export interface RunActionDeps {
  db: Db;
  serverId: string;
  masterKey: Buffer;
  /** Url and secret of the gatekeeper, resolved at call time. */
  gatekeeper: () => GatekeeperDeps;
  lock: CodeLock;
  now: () => number;
  log: { error: (obj: object, msg: string) => void };
  /** Test hook: how long to wait for the gatekeeper (30 s when missing). */
  timeoutMs?: number;
}

export interface ActionInput {
  user: string;
  userId: string;
  device: string;
  app: string;
  action: AppAction;
  code: string;
}

type Line = Pick<AuditEntry, 'event' | 'result' | 'detail'>;

/** Appends an audit line. `strict` makes a store failure stop the action; otherwise it is only logged. */
async function audit(deps: RunActionDeps, i: ActionInput, line: Line, strict = false): Promise<void> {
  const entry = { actor: i.user, target: i.app, device: i.device, ...line };
  try {
    await writeAudit(deps.db, deps.serverId, entry, new Date(deps.now()));
  } catch (err) {
    if (!strict) {
      deps.log.error({ err }, 'actions: AUDIT_WRITE_FAILED');
      return;
    }
    throw new ActionError('AUDIT_WRITE_FAILED', 'could not write the request to the audit log', {
      cause: err instanceof AuditWriteError ? err : new AuditWriteError('audit: unknown failure', { cause: err }),
    });
  }
}

async function onWrongCode(deps: RunActionDeps, i: ActionInput, why: 'invalid' | 'used'): Promise<never> {
  const detail = { action: i.action, reason: why };
  await audit(deps, i, { event: 'action.code-rejected', result: 'rejected', detail });
  // A repeated code is a double tap, not a guess: only wrong codes count towards the lock.
  if (why === 'invalid' && deps.lock.recordFailure(i.userId, deps.now())) {
    await audit(deps, i, { event: 'action.code-locked', result: 'rejected', detail: { action: i.action } });
    await notify(deps, { rule: 'login-failed', subject: 'action-code', app: null, vars: {}, url: '/' });
  }
  throw new ActionError(why === 'used' ? 'ACTION_CODE_USED' : 'ACTION_CODE_INVALID', `action code is ${why}`);
}

async function notify(deps: RunActionDeps, input: Parameters<typeof raiseAlert>[2]): Promise<void> {
  try {
    await raiseAlert(deps.db, deps.serverId, input, new Date(deps.now()));
  } catch (err) {
    deps.log.error({ err }, 'actions: alert failed');
  }
}

async function afterDone(deps: RunActionDeps, i: ActionInput): Promise<void> {
  await audit(deps, i, { event: 'action.done', result: 'ok', detail: { action: i.action } });
  try {
    await insertTimelineEvent(deps.db, {
      serverId: deps.serverId,
      at: new Date(deps.now()),
      kind: 'action',
      subject: `${i.action} ${i.app}`,
      appName: i.app,
      data: { action: i.action, user: i.user },
    });
  } catch (err) {
    deps.log.error({ err }, 'actions: timeline event failed');
  }
  await notify(deps, {
    rule: 'action-done',
    subject: `${i.action}:${i.app}`,
    app: i.app,
    vars: { user: i.user, action: i.action },
    url: `/apps/${i.app}`,
  });
}

/** Restart, stop or start one app after a fresh code. The order of the checks is the safety of the panel. */
export async function runAction(deps: RunActionDeps, i: ActionInput): Promise<ActionResult> {
  if (isPanelContainer(i.app)) throw new ActionError('ACTION_NOT_ALLOWED', `${i.app} belongs to the panel`);
  if (deps.lock.isLocked(i.userId, deps.now())) throw new ActionError('ACTION_CODE_LOCKED', 'actions are locked');
  const code = await verifyActionCode({ db: deps.db, masterKey: deps.masterKey, now: deps.now() }, i.userId, i.code);
  if (code !== 'ok') return onWrongCode(deps, i, code);
  await audit(deps, i, { event: 'action.requested', result: 'pending', detail: { action: i.action } }, true);
  const failure = await callActionOp(
    () => ({ ...deps.gatekeeper(), ...(deps.timeoutMs === undefined ? {} : { timeoutMs: deps.timeoutMs }) }),
    i.app,
    i.action,
  );
  if (failure) {
    await audit(deps, i, { event: 'action.failed', result: 'failed', detail: { action: i.action, reason: failure.reason } });
    throw failure.error;
  }
  await afterDone(deps, i);
  return { app: i.app, action: i.action, ok: true };
}
