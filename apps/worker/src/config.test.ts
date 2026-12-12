import { describe, expect, it } from 'vitest';
import { WorkerConfigError, loadConfig } from './config.ts';

describe('worker config', () => {
  it('reads DATABASE_URL', () => {
    expect(loadConfig({ DATABASE_URL: 'postgres://u:p@h/db' }).databaseUrl).toBe(
      'postgres://u:p@h/db',
    );
  });

  it('fails with a named error when DATABASE_URL is missing or blank', () => {
    expect(() => loadConfig({ DATABASE_URL: '' })).toThrow(WorkerConfigError);
    expect(() => loadConfig({})).toThrow('DATABASE_URL is missing');
  });
});

describe('worker config push and heartbeat', () => {
  const base = { DATABASE_URL: 'postgres://u:p@h/db' };

  it('leaves heartbeatUrl undefined when blank or missing', () => {
    expect(loadConfig(base).heartbeatUrl).toBeUndefined();
    expect(loadConfig({ ...base, VIGIA_HEARTBEAT_URL: '' }).heartbeatUrl).toBeUndefined();
  });

  it('reads heartbeatUrl and the vapid fields', () => {
    const cfg = loadConfig({
      ...base,
      VIGIA_HEARTBEAT_URL: 'https://hc.example/ping',
      VAPID_PUBLIC_KEY: 'pub',
      VAPID_PRIVATE_KEY: 'priv',
      VAPID_SUBJECT: 'mailto:a@b.c',
    });
    expect(cfg.heartbeatUrl).toBe('https://hc.example/ping');
    expect(cfg.vapid).toEqual({ publicKey: 'pub', privateKey: 'priv', subject: 'mailto:a@b.c' });
  });

  it('vapid is undefined when a field is missing', () => {
    expect(loadConfig({ ...base, VAPID_PUBLIC_KEY: 'pub' }).vapid).toBeUndefined();
  });
});

describe('worker config domain', () => {
  const base = { DATABASE_URL: 'postgres://u:p@h/db' };

  it('reads VIGIA_DOMAIN and leaves it undefined when blank or missing', () => {
    expect(loadConfig({ ...base, VIGIA_DOMAIN: 'vigia.example.com' }).domain).toBe(
      'vigia.example.com',
    );
    expect(loadConfig({ ...base, VIGIA_DOMAIN: '' }).domain).toBeUndefined();
    expect(loadConfig(base).domain).toBeUndefined();
  });
});

describe('master key', () => {
  it('is optional and read as 32 bytes', () => {
    const key = Buffer.alloc(32, 1).toString('base64');
    expect(
      loadConfig({ DATABASE_URL: 'postgres://x', VIGIA_MASTER_KEY: key }).masterKey?.length,
    ).toBe(32);
    expect(loadConfig({ DATABASE_URL: 'postgres://x' }).masterKey).toBeUndefined();
  });

  it('rejects a key of the wrong size', () => {
    expect(() => loadConfig({ DATABASE_URL: 'postgres://x', VIGIA_MASTER_KEY: 'AAAA' })).toThrow(
      /32 bytes/,
    );
  });
});
