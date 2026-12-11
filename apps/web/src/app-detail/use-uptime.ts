import { useEffect, useState } from 'react';
import type { CheckResult } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';

export interface UptimeDay {
  date: string;
  status: 'up' | 'down' | 'none';
  downMinutes: number;
}

export interface Uptime {
  pct24h: number | null;
  pct7d: number | null;
  pct30d: number | null;
  days: UptimeDay[];
  last: CheckResult | null;
}

/** Uptime of a watched app from GET /api/apps/<name>/uptime. `null` while loading or if it failed. */
export function useUptime(name: string, enabled: boolean): Uptime | null {
  const [loaded, setLoaded] = useState<{ name: string; uptime: Uptime } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    apiFetch(`/api/apps/${encodeURIComponent(name)}/uptime`)
      .then((body) => {
        if (active) setLoaded({ name, uptime: body as Uptime });
      })
      .catch(() => {
        if (active) setLoaded(null);
      });
    return () => {
      active = false;
    };
  }, [name, enabled]);

  return loaded?.name === name ? loaded.uptime : null;
}
