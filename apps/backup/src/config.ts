import { z } from 'zod';
import { BackupError } from './errors.ts';

export interface R2Config {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}
export interface BackupConfig {
  databaseUrl: string;
  /** age public key (age1...). The private key never reaches this program except on restore, via stdin. */
  ageRecipient: string;
  /** Absent = no off-site copy: the backup stays local and encrypted. */
  r2?: R2Config;
  backupDir: string;
  jobopsDataDir: string;
  serverId: string;
  /** Folder of the job-ops codex-home volume; skipped when unset. */
  codexHomeDir?: string;
  /** Throwaway PostgreSQL used only by restore-test. */
  restoreDatabaseUrl?: string;
}

const blankIsMissing = (v: unknown): unknown => (v === '' ? undefined : v);
const required = z.preprocess(blankIsMissing, z.string({ error: 'is missing' }));
const optional = z.preprocess(blankIsMissing, z.string().optional());

const R2_KEYS = ['VIGIA_R2_ENDPOINT', 'VIGIA_R2_BUCKET', 'VIGIA_R2_ACCESS_KEY_ID', 'VIGIA_R2_SECRET_ACCESS_KEY'] as const;

const schema = z.object({
  DATABASE_URL: required,
  VIGIA_BACKUP_AGE_RECIPIENT: required,
  VIGIA_R2_ENDPOINT: optional,
  VIGIA_R2_BUCKET: optional,
  VIGIA_R2_ACCESS_KEY_ID: optional,
  VIGIA_R2_SECRET_ACCESS_KEY: optional,
  BACKUP_DIR: required,
  JOBOPS_DATA_DIR: required,
  SERVER_ID: z.preprocess(blankIsMissing, z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, 'must be a uuid')),
  CODEX_HOME_DIR: optional,
  RESTORE_DATABASE_URL: optional,
}).superRefine((e, ctx) => {
  // Either none of the four R2 variables or all of them.
  const missing = R2_KEYS.filter((key) => !e[key]);
  if (missing.length === 0 || missing.length === R2_KEYS.length) return;
  for (const key of missing) ctx.addIssue({ code: 'custom', path: [key], message: 'is missing (set all four R2 variables or none)' });
});

export function loadConfig(env: NodeJS.ProcessEnv): BackupConfig {
  const result = schema.safeParse(env);
  if (!result.success) {
    // Only variable names and our own text: never the values.
    const issues = result.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
    throw new BackupError('BACKUP_CONFIG_INVALID', `backup config: ${issues.join('; ')}`);
  }
  const e = result.data;
  return {
    databaseUrl: e.DATABASE_URL,
    ageRecipient: e.VIGIA_BACKUP_AGE_RECIPIENT,
    ...(e.VIGIA_R2_ENDPOINT && e.VIGIA_R2_BUCKET && e.VIGIA_R2_ACCESS_KEY_ID && e.VIGIA_R2_SECRET_ACCESS_KEY
      ? {
          r2: {
            endpoint: e.VIGIA_R2_ENDPOINT,
            bucket: e.VIGIA_R2_BUCKET,
            accessKeyId: e.VIGIA_R2_ACCESS_KEY_ID,
            secretAccessKey: e.VIGIA_R2_SECRET_ACCESS_KEY,
          },
        }
      : {}),
    backupDir: e.BACKUP_DIR,
    jobopsDataDir: e.JOBOPS_DATA_DIR,
    serverId: e.SERVER_ID,
    ...(e.CODEX_HOME_DIR ? { codexHomeDir: e.CODEX_HOME_DIR } : {}),
    ...(e.RESTORE_DATABASE_URL ? { restoreDatabaseUrl: e.RESTORE_DATABASE_URL } : {}),
  };
}
