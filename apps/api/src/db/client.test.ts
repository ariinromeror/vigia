import { describe, it, expect } from 'vitest';
import { testEnv } from '../../test/env.ts';
import { loadConfig } from '../config.ts';
import { DatabaseError, createDb } from './client.ts';

describe('createDb', () => {
  it('refuses production without DATABASE_URL', async () => {
    const config = { ...loadConfig(testEnv()), nodeEnv: 'production' as const };
    const result = createDb(config);
    await expect(result).rejects.toBeInstanceOf(DatabaseError);
    await expect(result).rejects.toThrow('DATABASE_URL');
  });
});
