import { useEffect, useState } from 'react';
import type { HostStatus } from '@vigia/shared';

const STALE_AFTER_MS = 30_000;

/** True when no live host message has arrived for 30 s (counted from page load if none yet). */
export function useLiveStale(host: HostStatus | null): boolean {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    setStale(false);
    const timer = setTimeout(() => {
      setStale(true);
    }, STALE_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [host]);
  return stale;
}
