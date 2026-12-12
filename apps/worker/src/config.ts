import { z } from 'zod';
import { readVapidConfig } from './push/vapid-config.ts';
import type { VapidConfig } from './push/vapid-config.ts';

export class WorkerConfigError extends Error {
  override name = 'WorkerConfigError';
}

export interface WorkerConfig {
  databaseUrl: string;
  /** Set only when all three VAPID variables are present. */
  vapid?: VapidConfig;
  /** Healthchecks-style URL pinged every minute; undefined means off. */
  heartbeatUrl?: string;
  /** Public domain of the panel; undefined means the expiry check is skipped. */
  domain?: string;
}

const blankIsMissing = (v: unknown): unknown => (v === '' ? undefined : v);

const schema = z.object({
  DATABASE_URL: z.preprocess(blankIsMissing, z.string({ error: 'DATABASE_URL is missing' })),
  VIGIA_HEARTBEAT_URL: z.preprocess(blankIsMissing, z.string().optional()),
  VIGIA_DOMAIN: z.preprocess(blankIsMissing, z.string().optional()),
});

export function loadConfig(env: NodeJS.ProcessEnv): WorkerConfig {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Built only from the variable name and our own text, never from input values.
    const issues = result.error.issues.map((i) => i.message);
    throw new WorkerConfigError(`worker config: ${issues.join('; ')}`);
  }
  const vapid = readVapidConfig(env);
  return {
    databaseUrl: result.data.DATABASE_URL,
    ...(vapid ? { vapid } : {}),
    ...(result.data.VIGIA_DOMAIN ? { domain: result.data.VIGIA_DOMAIN } : {}),
    ...(result.data.VIGIA_HEARTBEAT_URL ? { heartbeatUrl: result.data.VIGIA_HEARTBEAT_URL } : {}),
  };
}
