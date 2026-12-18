import { raiseAlert } from '@vigia/db';
import type { FastifyRequest } from 'fastify';
import type { CodeLock } from '../actions/code-lock.ts';
import { auditFrom, safeAudit } from '../audit/audit-request.ts';
import type { AuditDeps } from '../audit/audit-request.ts';
import { verifyActionCode } from '../auth/verify-action-code.ts';
import { NoiseError } from './noise-errors.ts';

export interface ConfirmNoiseDeps extends AuditDeps {
  masterKey: Buffer;
  lock: CodeLock;
}

type Who = Pick<FastifyRequest, 'session' | 'headers'>;

/**
 * Fresh 6-digit code before rules start to mute errors. Same protections as the app actions and
 * the connections: wrong codes are audited and counted, 5 in 10 minutes lock the user (the same
 * lock as every other screen), a repeated code is not a guess.
 */
export async function confirmNoiseCode(
  deps: ConfirmNoiseDeps,
  who: Who & { session: NonNullable<Who['session']> },
  code: string,
): Promise<void> {
  const { userId } = who.session;
  if (deps.lock.isLocked(userId, deps.now())) {
    throw new NoiseError('NOISE_CODE_LOCKED', 'noise rules are locked after wrong codes');
  }
  const verdict = await verifyActionCode({ db: deps.db, masterKey: deps.masterKey, now: deps.now() }, userId, code);
  if (verdict === 'ok') return;
  const line = { ...auditFrom(who), target: 'noise-rules', result: 'rejected' as const };
  await safeAudit(deps, { ...line, event: 'action.code-rejected', detail: { scope: 'noise', reason: verdict } });
  if (verdict === 'invalid' && deps.lock.recordFailure(userId, deps.now())) {
    await safeAudit(deps, { ...line, event: 'action.code-locked', detail: { scope: 'noise' } });
    await notifyLocked(deps);
  }
  throw new NoiseError(verdict === 'used' ? 'NOISE_CODE_USED' : 'NOISE_CODE_INVALID', `noise code is ${verdict}`);
}

/** Same push alert as the other lock-outs; a failure is logged, never thrown. */
async function notifyLocked(deps: AuditDeps): Promise<void> {
  try {
    await raiseAlert(
      deps.db,
      deps.serverId,
      { rule: 'login-failed', subject: 'noise-code', app: null, vars: {}, url: '/' },
      new Date(deps.now()),
    );
  } catch (err) {
    deps.log.error({ err }, 'noise: alert failed');
  }
}
