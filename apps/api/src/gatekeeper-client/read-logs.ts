import { LogLine } from '@vigia/shared';
import { z } from 'zod';
import { callGatekeeper } from './call-op.ts';
import type { GatekeeperDeps } from './post-op.ts';

const ReadLogsAnswer = z.object({ lines: z.array(LogLine) });
const READ_LOGS_TIMEOUT_MS = 10_000;

/** Asks the gatekeeper for the last `tail` lines of an app, once, without following. */
export async function readGatekeeperLogs(deps: GatekeeperDeps, name: string, tail: number): Promise<LogLine[]> {
  const answer = await callGatekeeper({ ...deps, timeoutMs: READ_LOGS_TIMEOUT_MS }, 'readLogs', { name, tail }, ReadLogsAnswer);
  return answer.lines;
}
