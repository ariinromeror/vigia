import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';
import { BackupError } from './errors.ts';

const env = {
  DATABASE_URL: 'postgres://u:p@db/vigia',
  VIGIA_BACKUP_AGE_RECIPIENT: 'age1testonly',
  VIGIA_R2_ENDPOINT: 'https://acct.r2.example.test',
  VIGIA_R2_BUCKET: 'b',
  VIGIA_R2_ACCESS_KEY_ID: 'R2_TESTONLY_ID',
  VIGIA_R2_SECRET_ACCESS_KEY: 'R2_TESTONLY_SECRET',
  BACKUP_DIR: '/var/backups/vigia',
  SERVER_ID: '00000000-0000-0000-0000-000000000001',
};

describe('backup config', () => {
  it('reads every variable', () => {
    const cfg = loadConfig(env);
    expect(cfg.r2?.bucket).toBe('b');
    expect(cfg.backupDir).toBe('/var/backups/vigia');
  });

  it('reads the optional variables', () => {
    const cfg = loadConfig({ ...env, RESTORE_DATABASE_URL: 'postgres://r' });
    expect(cfg.restoreDatabaseUrl).toBe('postgres://r');
  });

  it('an old .env that still has JOBOPS_DATA_DIR loads the same', () => {
    expect(loadConfig({ ...env, JOBOPS_DATA_DIR: '/data/old' })).toEqual(loadConfig(env));
  });

  it('R2 is optional: with the four variables empty there is no off-site copy', () => {
    const cfg = loadConfig({
      ...env, VIGIA_R2_ENDPOINT: '', VIGIA_R2_BUCKET: '', VIGIA_R2_ACCESS_KEY_ID: '', VIGIA_R2_SECRET_ACCESS_KEY: '',
    });
    expect(cfg.r2).toBeUndefined();
  });

  it('only some R2 variables fail with BACKUP_CONFIG_INVALID naming the missing ones', () => {
    try {
      loadConfig({ ...env, VIGIA_R2_BUCKET: '', VIGIA_R2_ACCESS_KEY_ID: '' });
      expect.unreachable();
    } catch (err) {
      const e = err as BackupError;
      expect(e.code).toBe('BACKUP_CONFIG_INVALID');
      expect(e.message).toContain('VIGIA_R2_BUCKET');
      expect(e.message).toContain('VIGIA_R2_ACCESS_KEY_ID');
      expect(e.message).not.toContain('R2_TESTONLY_SECRET');
    }
  });

  it('fails with BACKUP_CONFIG_INVALID naming the variable but not leaking values', () => {
    const rest: Record<string, string | undefined> = { ...env };
    delete rest.VIGIA_R2_SECRET_ACCESS_KEY;
    try {
      loadConfig({ ...rest, SERVER_ID: 'not-a-uuid' });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(BackupError);
      const e = err as BackupError;
      expect(e.code).toBe('BACKUP_CONFIG_INVALID');
      expect(e.message).toContain('VIGIA_R2_SECRET_ACCESS_KEY');
      expect(e.message).toContain('SERVER_ID');
      expect(e.message).not.toContain('R2_TESTONLY_ID');
    }
  });
});
