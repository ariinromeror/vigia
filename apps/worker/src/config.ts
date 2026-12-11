import { z } from 'zod';

export class WorkerConfigError extends Error {
  override name = 'WorkerConfigError';
}

export interface WorkerConfig {
  databaseUrl: string;
}

const blankIsMissing = (v: unknown): unknown => (v === '' ? undefined : v);

const schema = z.object({
  DATABASE_URL: z.preprocess(blankIsMissing, z.string({ error: 'DATABASE_URL is missing' })),
});

export function loadConfig(env: NodeJS.ProcessEnv): WorkerConfig {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Built only from the variable name and our own text, never from input values.
    const issues = result.error.issues.map((i) => i.message);
    throw new WorkerConfigError(`worker config: ${issues.join('; ')}`);
  }
  return { databaseUrl: result.data.DATABASE_URL };
}
