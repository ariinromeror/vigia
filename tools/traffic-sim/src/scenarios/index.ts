import { crash } from './crash.ts';
import { errors } from './errors.ts';
import { memoryLeak } from './memory-leak.ts';
import { normal } from './normal.ts';
import type { Scenario } from './scenario.ts';
import { slow } from './slow.ts';

const SEQUENCE: Scenario[] = [normal, errors, slow, memoryLeak, crash];

/** The scenarios a name stands for: one, or all of them in order. Undefined if unknown. */
export function resolveScenarios(name: string): Scenario[] | undefined {
  if (name === 'all') return SEQUENCE;
  const found = SEQUENCE.find((s) => s.name === name);
  return found ? [found] : undefined;
}

export const SCENARIO_NAMES = ['all', ...SEQUENCE.map((s) => s.name)];
