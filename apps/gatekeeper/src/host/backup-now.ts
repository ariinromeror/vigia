import { GatekeeperError } from '../errors.ts';
import { readRelayAnswer } from './relay-answer.ts';

const ANSWER_TIMEOUT_MS = 15_000;

const fail = (why: string, cause?: unknown): GatekeeperError =>
  new GatekeeperError('GK_BACKUP_NOW', `backup-now: ${why}`, { cause });

/** Asks the host to start a backup now. The host says `busy` when one is already running. */
export async function runBackupNow(socketPath: string): Promise<{ result: 'started' | 'busy' }> {
  const answer = (await readRelayAnswer(socketPath, ANSWER_TIMEOUT_MS, fail)) as { result?: unknown } | null;
  const result = answer?.result;
  if (result === 'failed') throw fail('the host could not start the backup');
  if (result !== 'started' && result !== 'busy') throw fail('the host answer is not one it knows');
  return { result };
}
