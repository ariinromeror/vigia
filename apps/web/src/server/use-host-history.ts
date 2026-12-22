import { useEffect, useState } from 'react';
import { apiFetch } from '../api/api-fetch.ts';
import { backgroundInit } from '../api/background-init.ts';
import type { HostRange } from './host-range.ts';
import { parsePoints, type HostPoint } from './series-from-points.ts';

const REFRESH_MS = 60_000;

/**
 * History of the chosen period from GET /api/metrics/host. Ranges already loaded are kept,
 * so switching back is instant; the range on screen is reloaded every 60 s.
 */
export function useHostHistory(range: HostRange): { points: HostPoint[] | null; failed: boolean } {
  const [loaded, setLoaded] = useState<Partial<Record<HostRange, HostPoint[]>>>({});
  const [failedRange, setFailedRange] = useState<HostRange | null>(null);
  const known = loaded[range] !== undefined;

  useEffect(() => {
    let active = true;
    function load(background: boolean) {
      apiFetch(`/api/metrics/host?range=${range}`, backgroundInit(background))
        .then((body) => {
          if (!active) return;
          setLoaded((all) => ({ ...all, [range]: parsePoints(body) }));
          setFailedRange(null);
        })
        .catch(() => {
          if (active) setFailedRange(range);
        });
    }
    if (!known) load(false);
    const timer = setInterval(() => {
      load(true);
    }, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
    // `known` only decides the first load; it must not restart the timer once data arrives.
  }, [range]);

  return { points: loaded[range] ?? null, failed: failedRange === range };
}
