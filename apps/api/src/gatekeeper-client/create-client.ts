import type { LogLine, OpName } from '@vigia/shared';
import type { ZodType } from 'zod';
import type { Config } from '../config.ts';
import { callGatekeeper } from './call-op.ts';
import { GatekeeperUnavailableError } from './errors.ts';
import type { GatekeeperDeps } from './post-op.ts';
import { readGatekeeperLogs } from './read-logs.ts';
import { streamGatekeeperLogs } from './stream-logs.ts';

export interface GatekeeperClient {
  call: <T>(op: OpName, body: object, schema: ZodType<T>) => Promise<T>;
  streamLogs: (name: string, tail: number, signal: AbortSignal) => AsyncIterable<LogLine>;
  /** The last `tail` lines of an app, read once without following. */
  readLogs: (name: string, tail: number) => Promise<LogLine[]>;
}

/** Url and secret are checked at call time, so the api can boot without a gatekeeper. */
export function createGatekeeperClient(config: Config): GatekeeperClient {
  const deps = (): GatekeeperDeps => {
    if (config.gatekeeperUrl === undefined || config.gatekeeperSecret === undefined) {
      throw new GatekeeperUnavailableError('gatekeeper is not configured (url or secret missing)');
    }
    return { url: config.gatekeeperUrl, secret: config.gatekeeperSecret };
  };
  return {
    call: async (op, body, schema) => callGatekeeper(deps(), op, body, schema),
    readLogs: async (name, tail) => readGatekeeperLogs(deps(), name, tail),
    streamLogs: async function* (name, tail, signal) {
      yield* streamGatekeeperLogs(deps(), name, tail, signal);
    },
  };
}
