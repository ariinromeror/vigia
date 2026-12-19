import { raiseAlert } from '@vigia/db';
import type { FastifyRequest } from 'fastify';
import type { CodeLock } from '../actions/code-lock.ts';
import { auditFrom, safeAudit } from '../audit/audit-request.ts';
import type { AuditDeps } from '../audit/audit-request.ts';
import { verifyActionCode } from './verify-action-code.ts';

type SecurityCodeErrorCode = 'SECURITY_CODE_INVALID' | 'SECURITY_CODE_USED' | 'SECURITY_CODE_LOCKED';

/** A refused security step. `code` is the name the web shows; `status` is the HTTP answer. */
export class SecurityCodeError extends Error {
  override name = 'SecurityCodeError';
  readonly code: SecurityCodeErrorCode;
  readonly status: 401 | 423;

  constructor(code: SecurityCodeErrorCode, message: string) {
    super(message);
    this.code = code;
    this.status = code === 'SECURITY_CODE_LOCKED' ? 423 : 401;
  }
}

export interface ConfirmSecurityCodeDeps extends AuditDeps {
  masterKey: Buffer;
  lock: CodeLock;
}

type Who = Pick<FastifyRequest, 'session' | 'headers'>;

/**
 * Fresh 6-digit code before a security step (adding a key). Same protections as the app actions
 * and the noise rules: wrong codes are audited and counted, 5 in 10 minutes lock the user (the
 * same lock as every other screen), a repeated code is not a guess.
 */
export async function confirmSecurityCode(
  deps: ConfirmSecurityCodeDeps,
  who: Who & { session: NonNullable<Who['session']> },
  code: string,
): Promise<void> {
  const { userId } = who.session;
  if (deps.lock.isLocked(userId, deps.now())) {
    throw new SecurityCodeError('SECURITY_CODE_LOCKED', 'security steps are locked after wrong codes');
  }
  const verdict = await verifyActionCode({ db: deps.db, masterKey: deps.masterKey, now: deps.now() }, userId, code);
  if (verdict === 'ok') return;
  const line = { ...auditFrom(who), target: 'security', result: 'rejected' as const };
  await safeAudit(deps, { ...line, event: 'action.code-rejected', detail: { scope: 'security', reason: verdict } });
  if (verdict === 'invalid' && deps.lock.recordFailure(userId, deps.now())) {
    await safeAudit(deps, { ...line, event: 'action.code-locked', detail: { scope: 'security' } });
    await notifyLocked(deps);
  }
  throw new SecurityCodeError(
    verdict === 'used' ? 'SECURITY_CODE_USED' : 'SECURITY_CODE_INVALID',
    `security code is ${verdict}`,
  );
}

/** Same push alert as the other lock-outs; a failure is logged, never thrown. */
async function notifyLocked(deps: AuditDeps): Promise<void> {
  try {
    await raiseAlert(
      deps.db,
      deps.serverId,
      { rule: 'login-failed', subject: 'security-code', app: null, vars: {}, url: '/' },
      new Date(deps.now()),
    );
  } catch (err) {
    deps.log.error({ err }, 'security: alert failed');
  }
}
