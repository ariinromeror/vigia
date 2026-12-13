import type { Scenario } from './scenario.ts';

const PATTERN = ['/health', '/chaos/error', '/orders', '/chaos/db'];

export const errors: Scenario = {
  name: 'errors',
  path: (i) => PATTERN[i % PATTERN.length] ?? '/health',
};
