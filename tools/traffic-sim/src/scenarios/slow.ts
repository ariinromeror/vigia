import type { Scenario } from './scenario.ts';

export const slow: Scenario = { name: 'slow', path: () => '/chaos/slow' };
