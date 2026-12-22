import type { LogLine } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import { streamLogs } from './stream-logs.ts';

const READ_TIMEOUT_MS = 10_000;

/** Reads the last `tail` lines of one container once, without following. Gives up after 10 s. */
export async function readLogs(socket: string, name: string, tail: number): Promise<LogLine[]> {
  const signal = AbortSignal.timeout(READ_TIMEOUT_MS);
  const lines: LogLine[] = [];
  try {
    for await (const line of streamLogs(socket, name, tail, signal, undefined, false)) lines.push(line);
  } catch (cause) {
    if (signal.aborted && !(cause instanceof GatekeeperError)) {
      throw new GatekeeperError('GK_DOCKER', `docker: reading the logs of ${name} timed out`, { cause });
    }
    throw cause;
  }
  return lines;
}
