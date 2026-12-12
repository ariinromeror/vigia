import { beforeEach, describe, expect, it } from 'vitest';
import { readVapidConfig, resetVapidWarning } from './vapid-config.ts';

beforeEach(() => {
  resetVapidWarning();
});

describe('vapid config', () => {
  it('missing key returns null and logs once', () => {
    const logs: string[] = [];
    const log = (m: string) => {
      logs.push(m);
    };
    expect(readVapidConfig({ VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: ' ' }, log)).toBeNull();
    expect(readVapidConfig({}, log)).toBeNull();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toContain('PUSH_NOT_CONFIGURED');
  });

  it('returns the three values when all are set', () => {
    const env = { VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv', VAPID_SUBJECT: 'mailto:a@b.c' };
    expect(readVapidConfig(env)).toEqual({ publicKey: 'pub', privateKey: 'priv', subject: 'mailto:a@b.c' });
  });
});
