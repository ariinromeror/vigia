import { useEffect, useState } from 'react';
import { apiFetch } from '../api/api-fetch.ts';

export interface MemoryHistory {
  /** Epoch seconds. */
  times: number[];
  /** Memory used in bytes; null where a bucket has no reading. */
  usedBytes: (number | null)[];
}

type Point = { t?: unknown; mem?: unknown };

function parse(body: unknown): MemoryHistory {
  const points = (body as { points?: Point[] } | undefined)?.points;
  if (!Array.isArray(points)) throw new Error('use-memory-history: unexpected response shape');
  const valid = points.filter((point) => typeof point.t === 'string');
  return {
    times: valid.map((point) => Date.parse(point.t as string) / 1000),
    usedBytes: valid.map((point) => (typeof point.mem === 'number' ? point.mem : null)),
  };
}

/** Memory used over the last 24 h from GET /api/metrics/host. */
export function useMemoryHistory(): { history: MemoryHistory | null; failed: boolean } {
  const [history, setHistory] = useState<MemoryHistory | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    apiFetch('/api/metrics/host?range=24h')
      .then((body) => {
        if (active) setHistory(parse(body));
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return { history, failed };
}
