import { randomBytes } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { testEnv } from '../test/env.ts';
import { ConfigError, loadConfig } from './config.ts';

function withoutKey(): NodeJS.ProcessEnv {
  const env = testEnv();
  delete env['VIGIA_MASTER_KEY'];
  return env;
}

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(ConfigError);
    return (err as Error).message;
  }
  throw new Error('expected loadConfig to throw');
}

describe('loadConfig', () => {
  it('loads a valid env with defaults', () => {
    const config = loadConfig(testEnv());
    expect(config.masterKey.length).toBe(32);
    expect(config.port).toBe(3000);
    expect(config.host).toBe('127.0.0.1');
    expect(config.sessionCookieName).toBe('__Host-vigia_session');
    expect(config.trustProxy).toBe(false);
    expect(config.nodeEnv).toBe('test');
    expect(config.domain).toBe('panel.example.test');
    expect('databaseUrl' in config).toBe(false);
  });

  it('names VIGIA_MASTER_KEY when it is missing, without leaking other values', () => {
    const message = messageOf(() => loadConfig(withoutKey()));
    expect(message).toContain('VIGIA_MASTER_KEY');
    expect(message).not.toContain('panel.example.test');
  });

  it('rejects a master key that is not 32 bytes without echoing it', () => {
    const bad = randomBytes(31).toString('base64');
    const message = messageOf(() => loadConfig(testEnv({ VIGIA_MASTER_KEY: bad })));
    expect(message).toContain('VIGIA_MASTER_KEY');
    expect(message).not.toContain(bad);
  });

  it('requires DATABASE_URL in production', () => {
    const message = messageOf(() => loadConfig(testEnv({ NODE_ENV: 'production' })));
    expect(message).toContain('DATABASE_URL');
  });

  it('reads PORT and TRUST_PROXY overrides', () => {
    const config = loadConfig(testEnv({ PORT: '8080', TRUST_PROXY: '172.30.0.1' }));
    expect(config.port).toBe(8080);
    expect(config.trustProxy).toBe('172.30.0.1');
  });
});
