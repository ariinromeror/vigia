import { randomBytes } from 'node:crypto';

export function testEnv(overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    VIGIA_MASTER_KEY: randomBytes(32).toString('base64'),
    VIGIA_DOMAIN: 'panel.example.test',
    ...overrides,
  };
}
