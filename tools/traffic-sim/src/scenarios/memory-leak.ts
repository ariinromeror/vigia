import type { Scenario } from './scenario.ts';

export const memoryLeak: Scenario = { name: 'memory-leak', path: () => '/chaos/memory' };
