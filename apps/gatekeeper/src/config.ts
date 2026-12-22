import { isIP } from 'node:net';
import { GatekeeperError } from './errors.ts';

export interface GatekeeperConfig {
  port: number;
  secret: Buffer;
  apiIp: string;
  apiUrl: string;
  hostProc: string;
  hostSys: string;
  hostRoot: string;
  smartFile: string;
  factsFile: string;
  dockerSocket: string;
  journalSocket: string;
  backupNowSocket: string;
  imagesInUseSocket: string;
}

type Env = Record<string, string | undefined>;

// Messages name the variable and never its value: the value may be a secret.
const fail = (name: string, problem: string): never => {
  throw new GatekeeperError('GK_CONFIG', `${name}: ${problem}`);
};

function required(env: Env, name: string): string {
  const value = env[name];
  return value === undefined || value === '' ? fail(name, 'is required') : value;
}

function optional(env: Env, name: string, fallback: string): string {
  const value = env[name];
  return value === undefined || value === '' ? fallback : value;
}

function parseSecret(value: string): Buffer {
  const secret = Buffer.from(value, 'base64');
  return secret.length === 32 && secret.toString('base64') === value
    ? secret
    : fail('VIGIA_GATEKEEPER_SECRET', 'must be base64 of exactly 32 bytes');
}

function parsePort(value: string): number {
  const port = Number(value);
  return /^\d+$/.test(value) && port >= 1 && port <= 65535 ? port : fail('GATEKEEPER_PORT', 'must be a port number');
}

function parseUrl(value: string): string {
  return URL.canParse(value) ? value : fail('VIGIA_API_URL', 'must be a valid URL');
}

/** Reads and validates the process environment. Throws GatekeeperError GK_CONFIG on the first bad variable. */
export function loadConfig(env: Env): GatekeeperConfig {
  const apiIp = required(env, 'VIGIA_API_IP');
  if (isIP(apiIp) === 0) fail('VIGIA_API_IP', 'must be a valid IP address');
  return {
    port: parsePort(optional(env, 'GATEKEEPER_PORT', '4000')),
    secret: parseSecret(required(env, 'VIGIA_GATEKEEPER_SECRET')),
    apiIp,
    apiUrl: parseUrl(required(env, 'VIGIA_API_URL')),
    hostProc: optional(env, 'HOST_PROC', '/host/proc'),
    hostSys: optional(env, 'HOST_SYS', '/host/sys'),
    hostRoot: optional(env, 'HOST_ROOT', '/host/root'),
    smartFile: optional(env, 'SMART_FILE', '/host/vigia/smart.json'),
    factsFile: optional(env, 'HOST_FACTS_FILE', '/host/vigia-run/host-facts.json'),
    dockerSocket: optional(env, 'DOCKER_SOCKET', '/var/run/docker.sock'),
    journalSocket: optional(env, 'JOURNAL_SOCKET', '/host/vigia-run/journal.sock'),
    backupNowSocket: optional(env, 'BACKUP_NOW_SOCKET', '/host/vigia-run/backup-now.sock'),
    imagesInUseSocket: optional(env, 'IMAGES_IN_USE_SOCKET', '/host/vigia-run/images-in-use.sock'),
  };
}
