export interface FailureWindow {
  /** Notes one failure at `nowMs` and returns how many are inside the window, this one included. */
  record: (nowMs: number) => number;
}

/** Sliding window of failures kept in memory (a restart starts it empty). */
export function createFailureWindow(windowMin: number): FailureWindow {
  let times: number[] = [];
  return {
    record(nowMs) {
      const from = nowMs - windowMin * 60_000;
      times = times.filter((t) => t > from);
      times.push(nowMs);
      return times.length;
    },
  };
}
