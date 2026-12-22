import { raiseAlert } from '@vigia/db';
import { ActionError } from '../../actions/action-errors.ts';
import { verifyActionCode } from '../../auth/verify-action-code.ts';
import type { CodeVerdict, ProposalDeps } from './proposal-deps.ts';
import { auditAs } from './proposal-audit.ts';
import type { Who } from './proposal-audit.ts';

/** Checks the fresh 6-digit code, or answers like the app actions do. The lock is shared with them. */
export async function checkCode(deps: ProposalDeps, who: Who & { userId: string }, proposalId: string, code: string): Promise<void> {
  if (deps.lock.isLocked(who.userId, deps.now())) throw new ActionError('ACTION_CODE_LOCKED', 'codes are locked');
  const verify =
    deps.verifyCode ??
    ((userId: string, c: string): Promise<CodeVerdict> =>
      verifyActionCode({ db: deps.db, masterKey: deps.masterKey, now: deps.now() }, userId, c));
  const verdict = await verify(who.userId, code);
  if (verdict === 'ok') return;
  const line = { target: proposalId, result: 'rejected' as const };
  await auditAs(deps, who, { ...line, event: 'action.code-rejected', detail: { action: 'approve', reason: verdict } });
  // A repeated code is a double tap, not a guess: only wrong codes count towards the lock.
  if (verdict === 'invalid' && deps.lock.recordFailure(who.userId, deps.now())) {
    await auditAs(deps, who, { ...line, event: 'action.code-locked', detail: { action: 'approve' } });
    await raiseAlert(
      deps.db,
      deps.serverId,
      { rule: 'login-failed', subject: 'action-code', app: null, vars: {}, url: '/' },
      new Date(deps.now()),
    ).catch((err: unknown) => {
      deps.log.error({ err }, 'repairs: WRONG_CODE_ALERT_FAILED');
    });
  }
  throw new ActionError(verdict === 'used' ? 'ACTION_CODE_USED' : 'ACTION_CODE_INVALID', `code is ${verdict}`);
}
