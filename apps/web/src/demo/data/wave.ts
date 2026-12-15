/**
 * A smooth up-and-down for the demo charts: one slow swing over the whole range plus two softer, faster ones.
 * `position` goes from 0 (oldest point) to 1 (now). It is always 0 at 1, so a chart ends at the current reading.
 */
export function wave(position: number, phase: number): number {
  return swing(position, phase) - swing(1, phase);
}

function swing(position: number, phase: number): number {
  const turn = 2 * Math.PI * position;
  return 0.6 * Math.sin(turn + phase) + 0.25 * Math.sin(turn * 3.7 + phase * 2) + 0.1 * Math.sin(turn * 9.3 + phase * 3);
}
