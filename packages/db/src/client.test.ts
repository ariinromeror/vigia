import { describe, it, expect } from 'vitest';
import { DatabaseError, createDb } from './client.ts';

describe('createDb', () => {
  it('refuses production without DATABASE_URL', async () => {
    const result = createDb({ nodeEnv: 'production' });
    await expect(result).rejects.toBeInstanceOf(DatabaseError);
    await expect(result).rejects.toThrow('DATABASE_URL');
  });
});
