import { INFO_RULES, RED_RULES, YELLOW_RULES, type RuleInput } from './rules.ts';
import type { TrafficLight } from './types.ts';

/** Turns the live state of the lab into one light plus the reasons behind it. */
export function computeTrafficLight(input: RuleInput): TrafficLight {
  const red = RED_RULES.flatMap((rule) => rule(input));
  const yellow = YELLOW_RULES.flatMap((rule) => rule(input));
  const info = INFO_RULES.flatMap((rule) => rule(input));
  const level = red.length > 0 ? 'red' : yellow.length > 0 ? 'yellow' : 'green';
  return { level, reasons: [...red, ...yellow, ...info] };
}
