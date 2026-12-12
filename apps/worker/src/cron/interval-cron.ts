export interface IntervalCronOptions {
  run: () => Promise<unknown>;
  intervalMs: number;
  /** Short name used in the error log line. */
  label: string;
}

/** Runs `run` every `intervalMs`, never overlapping; logs only the error name. Returns a stop function. */
export function startIntervalCron({ run, intervalMs, label }: IntervalCronOptions): () => void {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    run()
      .catch((error: unknown) => {
        console.error(`worker: ${label} failed (${error instanceof Error ? error.name : 'error'})`);
      })
      .finally(() => {
        running = false;
      });
  }, intervalMs);
  return () => {
    clearInterval(timer);
  };
}
