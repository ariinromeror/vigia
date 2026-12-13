import type { Scenario } from './scenario.ts';

export const normal: Scenario = {
  name: 'normal',
  path: (i) => (i % 2 === 0 ? '/health' : '/orders'),
};
