import type { Db } from '@vigia/db';
import type { CodeLock } from '../../actions/code-lock.ts';
import type { PieceDeps } from '../kinds/index.ts';

export type CodeVerdict = 'ok' | 'invalid' | 'used';

/** What proposing, approving and rejecting need. `verifyCode` is a hook so a test can race two approvals. */
export interface ProposalDeps {
  db: Db;
  serverId: string;
  masterKey: Buffer;
  pieces: PieceDeps;
  lock: CodeLock;
  now: () => number;
  log: { error: (obj: object, msg: string) => void };
  verifyCode?: (userId: string, code: string) => Promise<CodeVerdict>;
}

export type ProposeDeps = ProposalDeps;
export type ApproveDeps = ProposalDeps;
