import { verifyActionCode } from '../auth/verify-action-code.ts';
import type { AuditDeps } from '../audit/audit-request.ts';
import type { CodeLock } from '../actions/code-lock.ts';
import { auditConnection, notifyConnection } from './audit-connection.ts';
import { ConnectionError } from './connection-errors.ts';
import type { FastifyRequest } from 'fastify';

export interface ConfirmDeps extends AuditDeps {
  masterKey: Buffer;
  lock: CodeLock;
}

type Who = Pick<FastifyRequest, 'session' | 'headers'>;

/**
 * Fresh 6-digit code before a key is changed or removed. Same protections as the app actions:
 * wrong codes are audited and counted, 5 in 10 minutes lock the user, a repeated code is not a guess.
 */
export async function confirmCode(
  deps: ConfirmDeps,
  who: Who & { session: NonNullable<Who['session']> },
  provider: string,
  code: string,
): Promise<void> {
  const { userId } = who.session;
  if (deps.lock.isLocked(userId, deps.now())) {
    throw new ConnectionError('CONNECTION_CODE_LOCKED', 'connections are locked after wrong codes');
  }
  const verdict = await verifyActionCode(
    { db: deps.db, masterKey: deps.masterKey, now: deps.now() },
    userId,
    code,
  );
  if (verdict === 'ok') return;
  await auditConnection(deps, who, 'action.code-rejected', provider, 'rejected', {
    scope: 'connection',
    reason: verdict,
  });
  if (verdict === 'invalid' && deps.lock.recordFailure(userId, deps.now())) {
    await auditConnection(deps, who, 'action.code-locked', provider, 'rejected', { scope: 'connection' });
    await notifyConnection(deps, { rule: 'login-failed', subject: 'connection-code', app: null, vars: {}, url: '/' });
  }
  throw new ConnectionError(
    verdict === 'used' ? 'CONNECTION_CODE_USED' : 'CONNECTION_CODE_INVALID',
    `connection code is ${verdict}`,
  );
}
