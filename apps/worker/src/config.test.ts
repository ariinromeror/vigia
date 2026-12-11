import { describe, expect, it } from 'vitest';
import { WorkerConfigError, loadConfig } from './config.ts';

describe('worker config', () => {
  it('reads DATABASE_URL', () => {
    expect(loadConfig({ DATABASE_URL: 'postgres://u:p@h/db' }).databaseUrl).toBe('postgres://u:p@h/db');
  });

  it('fails with a named error when DATABASE_URL is missing or blank', () => {
    expect(() => loadConfig({ DATABASE_URL: '' })).toThrow(WorkerConfigError);
    expect(() => loadConfig({})).toThrow('DATABASE_URL is missing');
  });
});
