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
  gatekeeperSecret?: Buffer;
  gatekeeperIp?: string;
  gatekeeperUrl?: string;
  domain: string;
  tlsMode: 'tailscale' | 'cloudflare';
  sessionCookieName: string;
  trustProxy: string | false;
  vapidPublicKey?: string;
  /** Extra networks (address/bits) that may use the repairer key, besides the private network. */
  repairerExtraNetworks: string[];
}

const blankIsMissing = (v: unknown): unknown => (v === '' ? undefined : v);

function required(name: string): z.ZodString {
  return z.string({ error: `${name} is missing` });
}

function key32(name: string) {
  return required(name)
    .refine((v) => Buffer.from(v, 'base64').toString('base64') === v, {
      error: `${name} must be 32 bytes in base64`,
    })
    .transform((v) => Buffer.from(v, 'base64'))
    .refine((b) => b.length === 32, { error: `${name} must be 32 bytes in base64` });
}

const masterKey = z.preprocess(blankIsMissing, key32('VIGIA_MASTER_KEY'));
const gatekeeperSecret = z.preprocess(blankIsMissing, key32('VIGIA_GATEKEEPER_SECRET').optional());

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
    VIGIA_GATEKEEPER_SECRET: gatekeeperSecret,
    VIGIA_GATEKEEPER_IP: z.preprocess(blankIsMissing, z.string().optional()),
    VIGIA_GATEKEEPER_URL: z.preprocess(
      blankIsMissing,
      z.url({ error: 'VIGIA_GATEKEEPER_URL must be a url' }).optional(),
    ),
    VIGIA_DOMAIN: z.preprocess(blankIsMissing, required('VIGIA_DOMAIN')),
    VIGIA_TLS_MODE: z.preprocess(
      blankIsMissing,
      z
        .enum(['tailscale', 'cloudflare'], { error: 'VIGIA_TLS_MODE must be tailscale or cloudflare' })
        .default('cloudflare'),
    ),
    SESSION_COOKIE_NAME: z.preprocess(blankIsMissing, z.string().default('__Host-vigia_session')),
    TRUST_PROXY: z.preprocess(blankIsMissing, z.string().optional()),
    VAPID_PUBLIC_KEY: z.preprocess(blankIsMissing, z.string().optional()),
    VIGIA_REPAIRER_EXTRA_NETWORKS: z.preprocess(blankIsMissing, z.string().optional()),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    const needed = {
      DATABASE_URL: env.DATABASE_URL,
      VIGIA_GATEKEEPER_SECRET: env.VIGIA_GATEKEEPER_SECRET,
      VIGIA_GATEKEEPER_IP: env.VIGIA_GATEKEEPER_IP,
      VIGIA_GATEKEEPER_URL: env.VIGIA_GATEKEEPER_URL,
    };
    for (const [name, value] of Object.entries(needed)) {
      if (value === undefined) {
        ctx.addIssue({ code: 'custom', path: [name], message: `${name} is required in production` });
      }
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
  const extraNetworks = (e.VIGIA_REPAIRER_EXTRA_NETWORKS ?? '')
    .split(',')
    .map((n) => n.trim())
    .filter((n) => n !== '');
  // Loopback is how tests and local development reach the API; production never gets it.
  if (e.NODE_ENV !== 'production') extraNetworks.push('127.0.0.1/32', '::1/128');
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    host: e.HOST,
    ...(e.DATABASE_URL !== undefined && { databaseUrl: e.DATABASE_URL }),
    masterKey: e.VIGIA_MASTER_KEY,
    ...(e.VIGIA_GATEKEEPER_SECRET !== undefined && { gatekeeperSecret: e.VIGIA_GATEKEEPER_SECRET }),
    ...(e.VIGIA_GATEKEEPER_IP !== undefined && { gatekeeperIp: e.VIGIA_GATEKEEPER_IP }),
    ...(e.VIGIA_GATEKEEPER_URL !== undefined && { gatekeeperUrl: e.VIGIA_GATEKEEPER_URL }),
    domain: e.VIGIA_DOMAIN,
    tlsMode: e.VIGIA_TLS_MODE,
    sessionCookieName: e.SESSION_COOKIE_NAME,
    repairerExtraNetworks: extraNetworks,
    ...(e.VAPID_PUBLIC_KEY !== undefined && { vapidPublicKey: e.VAPID_PUBLIC_KEY }),
    trustProxy: e.TRUST_PROXY === undefined || e.TRUST_PROXY === 'false' ? false : e.TRUST_PROXY,
  };
}
