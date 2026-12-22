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

  it('reads VIGIA_TLS_MODE and defaults to cloudflare', () => {
    expect(loadConfig(testEnv()).tlsMode).toBe('cloudflare');
    expect(loadConfig(testEnv({ VIGIA_TLS_MODE: '' })).tlsMode).toBe('cloudflare');
    expect(loadConfig(testEnv({ VIGIA_TLS_MODE: 'tailscale' })).tlsMode).toBe('tailscale');
    expect(messageOf(() => loadConfig(testEnv({ VIGIA_TLS_MODE: 'nginx' })))).toContain('VIGIA_TLS_MODE');
  });

  it('reads the VAPID public key and treats blank as unset', () => {
    expect(loadConfig(testEnv({ VAPID_PUBLIC_KEY: 'BPublicKey' })).vapidPublicKey).toBe('BPublicKey');
    expect(loadConfig(testEnv({ VAPID_PUBLIC_KEY: '' })).vapidPublicKey).toBeUndefined();
  });

  it('leaves gatekeeper settings unset in test when they are missing', () => {
    const env = testEnv({ VIGIA_GATEKEEPER_SECRET: '', VIGIA_GATEKEEPER_IP: '', VIGIA_GATEKEEPER_URL: '' });
    const config = loadConfig(env);
    expect(config.gatekeeperSecret).toBeUndefined();
    expect(config.gatekeeperIp).toBeUndefined();
    expect(config.gatekeeperUrl).toBeUndefined();
  });

  it('reads the gatekeeper secret as a 32 byte buffer, ip and url', () => {
    const config = loadConfig(testEnv());
    expect(config.gatekeeperSecret?.length).toBe(32);
    expect(config.gatekeeperIp).toBe('172.30.0.20');
    expect(config.gatekeeperUrl).toBe('http://172.30.0.20:4000');
  });

  it('rejects a gatekeeper secret that is not 32 bytes without echoing it', () => {
    const bad = randomBytes(8).toString('base64');
    const message = messageOf(() => loadConfig(testEnv({ VIGIA_GATEKEEPER_SECRET: bad })));
    expect(message).toContain('VIGIA_GATEKEEPER_SECRET');
    expect(message).not.toContain(bad);
  });

  it('rejects a gatekeeper url that is not a url', () => {
    const message = messageOf(() => loadConfig(testEnv({ VIGIA_GATEKEEPER_URL: 'nope' })));
    expect(message).toContain('VIGIA_GATEKEEPER_URL');
  });

  it('requires the three gatekeeper variables in production', () => {
    const env = testEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://x',
      VIGIA_GATEKEEPER_SECRET: '',
      VIGIA_GATEKEEPER_IP: '',
      VIGIA_GATEKEEPER_URL: '',
    });
    const message = messageOf(() => loadConfig(env));
    expect(message).toContain('VIGIA_GATEKEEPER_SECRET');
    expect(message).toContain('VIGIA_GATEKEEPER_IP');
    expect(message).toContain('VIGIA_GATEKEEPER_URL');
  });
});

describe('repairer networks', () => {
  it('is empty in production and adds loopback outside it', () => {
    const prod = testEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://x',
    });
    expect(loadConfig(prod).repairerExtraNetworks).toEqual([]);
    expect(loadConfig(testEnv()).repairerExtraNetworks).toEqual(['127.0.0.1/32', '::1/128']);
  });

  it('reads VIGIA_REPAIRER_EXTRA_NETWORKS as a comma list', () => {
    const env = testEnv({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x', VIGIA_REPAIRER_EXTRA_NETWORKS: '10.9.0.0/16, 10.8.0.0/16' });
    expect(loadConfig(env).repairerExtraNetworks).toEqual(['10.9.0.0/16', '10.8.0.0/16']);
  });
});
