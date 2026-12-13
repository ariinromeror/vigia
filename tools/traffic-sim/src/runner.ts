export interface RunResult {
  sent: number;
  ok: number;
  failed: number;
}

export interface RunOptions {
  /** Path to request for the i-th request (0-based). */
  path: (i: number) => string;
  target: string;
  durationS: number;
  /** Requests per second. */
  rate: number;
  fetchFn: (url: string) => Promise<Response>;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

/** Sends requests at a fixed rate until the duration has passed, then waits for the replies. */
export async function runScenario(opts: RunOptions): Promise<RunResult> {
  const result: RunResult = { sent: 0, ok: 0, failed: 0 };
  const end = opts.now() + opts.durationS * 1000;
  const interval = 1000 / opts.rate;
  const inFlight: Promise<void>[] = [];
  while (opts.now() < end) {
    const url = `${opts.target}${opts.path(result.sent)}`;
    result.sent += 1;
    inFlight.push(
      opts.fetchFn(url).then(
        (res) => { if (res.ok) result.ok += 1; else result.failed += 1; },
        () => { result.failed += 1; },
      ),
    );
    await opts.sleep(interval);
  }
  await Promise.all(inFlight);
  return result;
}
