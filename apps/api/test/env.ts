import { randomBytes } from 'node:crypto';

export function testEnv(overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    VIGIA_MASTER_KEY: randomBytes(32).toString('base64'),
    VIGIA_GATEKEEPER_SECRET: randomBytes(32).toString('base64'),
    VIGIA_GATEKEEPER_IP: '172.30.0.20',
    VIGIA_GATEKEEPER_URL: 'http://172.30.0.20:4000',
    VIGIA_DOMAIN: 'panel.example.test',
    ...overrides,
  };
}
