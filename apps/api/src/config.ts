import { z } from 'zod';

export class ConfigError extends Error {
  override name = 'ConfigError';
}

export interface Config {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  host: string;
  databaseUrl?: string;
  masterKey: Buffer;
  domain: string;
  sessionCookieName: string;
  trustProxy: string | false;
}

const blankIsMissing = (v: unknown): unknown => (v === '' ? undefined : v);

function required(name: string): z.ZodString {
  return z.string({ error: `${name} is missing` });
}

const masterKey = z.preprocess(
  blankIsMissing,
  required('VIGIA_MASTER_KEY')
    .refine((v) => Buffer.from(v, 'base64').toString('base64') === v, {
      error: 'VIGIA_MASTER_KEY must be 32 bytes in base64',
    })
    .transform((v) => Buffer.from(v, 'base64'))
    .refine((b) => b.length === 32, { error: 'VIGIA_MASTER_KEY must be 32 bytes in base64' }),
);

const port = z.preprocess(
  blankIsMissing,
  z
    .string()
    .regex(/^\d+$/, { error: 'PORT must be an integer from 1 to 65535' })
    .transform(Number)
    .refine((n) => n >= 1 && n <= 65535, { error: 'PORT must be an integer from 1 to 65535' })
    .default(3000),
);

const schema = z
  .object({
    NODE_ENV: z.preprocess(
      blankIsMissing,
      z
        .enum(['development', 'test', 'production'], {
          error: 'NODE_ENV must be development, test or production',
        })
        .default('development'),
    ),
    PORT: port,
    HOST: z.preprocess(blankIsMissing, z.string().default('127.0.0.1')),
    DATABASE_URL: z.preprocess(blankIsMissing, z.string().optional()),
    VIGIA_MASTER_KEY: masterKey,
    VIGIA_DOMAIN: z.preprocess(blankIsMissing, required('VIGIA_DOMAIN')),
    SESSION_COOKIE_NAME: z.preprocess(blankIsMissing, z.string().default('__Host-vigia_session')),
    TRUST_PROXY: z.preprocess(blankIsMissing, z.string().optional()),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.DATABASE_URL === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required in production',
      });
    }
  });

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Built only from the variable name and our own text, never from input values.
    const issues = result.error.issues.map((i) => {
      const name = i.path.join('.');
      return i.message.startsWith(name) ? i.message : `${name}: ${i.message}`;
    });
    throw new ConfigError(`config: ${issues.join('; ')}`);
  }
  const e = result.data;
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    host: e.HOST,
    ...(e.DATABASE_URL !== undefined && { databaseUrl: e.DATABASE_URL }),
    masterKey: e.VIGIA_MASTER_KEY,
    domain: e.VIGIA_DOMAIN,
    sessionCookieName: e.SESSION_COOKIE_NAME,
    trustProxy: e.TRUST_PROXY === undefined || e.TRUST_PROXY === 'false' ? false : e.TRUST_PROXY,
  };
}
