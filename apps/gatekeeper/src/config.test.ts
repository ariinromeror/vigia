import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';
import { GatekeeperError } from './errors.ts';

const SECRET_B64 = Buffer.alloc(32, 9).toString('base64');
const valid = {
  VIGIA_GATEKEEPER_SECRET: SECRET_B64,
  VIGIA_API_IP: '172.30.0.10',
  VIGIA_API_URL: 'http://172.30.0.10:3000',
};

function failure(env: Record<string, string | undefined>): GatekeeperError {
  try {
    loadConfig(env);
  } catch (e) {
    return e as GatekeeperError;
  }
  throw new Error('loadConfig did not throw');
}

describe('loadConfig', () => {
  it('applies the defaults', () => {
    const cfg = loadConfig(valid);
    expect(cfg).toMatchObject({
      port: 4000,
      apiIp: '172.30.0.10',
      apiUrl: 'http://172.30.0.10:3000',
      hostProc: '/host/proc',
      hostSys: '/host/sys',
      hostRoot: '/host/root',
      smartFile: '/host/vigia/smart.json',
      factsFile: '/host/vigia-run/host-facts.json',
      dockerSocket: '/var/run/docker.sock',
      journalSocket: '/host/vigia-run/journal.sock',
      backupNowSocket: '/host/vigia-run/backup-now.sock',
      imagesInUseSocket: '/host/vigia-run/images-in-use.sock',
    });
    expect(cfg.secret.equals(Buffer.alloc(32, 9))).toBe(true);
  });

  it('reads overrides', () => {
    const cfg = loadConfig({ ...valid, GATEKEEPER_PORT: '4100', HOST_PROC: '/proc', DOCKER_SOCKET: '/x.sock', JOURNAL_SOCKET: '/j.sock', BACKUP_NOW_SOCKET: '/b.sock', IMAGES_IN_USE_SOCKET: '/i.sock' });
    expect(cfg).toMatchObject({ port: 4100, hostProc: '/proc', dockerSocket: '/x.sock', journalSocket: '/j.sock', backupNowSocket: '/b.sock', imagesInUseSocket: '/i.sock' });
  });

  it.each(['VIGIA_GATEKEEPER_SECRET', 'VIGIA_API_IP', 'VIGIA_API_URL'])('%s is required', (name) => {
    for (const value of [undefined, '']) {
      const err = failure({ ...valid, [name]: value });
      expect(err.code).toBe('GK_CONFIG');
      expect(err.message).toContain(name);
    }
  });

  it('rejects a secret that is not 32 bytes without revealing it', () => {
    const bad = Buffer.alloc(16, 1).toString('base64');
    const err = failure({ ...valid, VIGIA_GATEKEEPER_SECRET: bad });
    expect(err.code).toBe('GK_CONFIG');
    expect(err.message).toContain('VIGIA_GATEKEEPER_SECRET');
    expect(err.message).not.toContain(bad);
  });

  it('rejects a bad ip, url or port naming the variable but not the value', () => {
    for (const [name, value] of [
      ['VIGIA_API_IP', 'not-an-ip'],
      ['VIGIA_API_URL', 'no url here'],
      ['GATEKEEPER_PORT', '99999'],
      ['GATEKEEPER_PORT', 'abc'],
    ] as const) {
      const err = failure({ ...valid, [name]: value });
      expect(err.code).toBe('GK_CONFIG');
      expect(err.message).toContain(name);
      expect(err.message).not.toContain(value);
    }
  });
});
