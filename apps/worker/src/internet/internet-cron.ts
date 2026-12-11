import type { OutageTracker } from './outages.ts';
import { probeInternet } from './probe.ts';

const PROBE_EVERY_MS = 15_000;

/** Probes the internet every 15 s, outside pg-boss; returns a function that stops it. */
export function startInternetCron(
  tracker: OutageTracker,
  probe: () => Promise<boolean> = probeInternet,
): () => void {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    probe()
      .then((ok) => tracker.onProbe(ok))
      .catch((error: unknown) => {
        console.error(`worker: internet probe failed (${error instanceof Error ? error.name : 'error'})`);
      })
      .finally(() => {
        running = false;
      });
  }, PROBE_EVERY_MS);
  return () => {
    clearInterval(timer);
  };
}
