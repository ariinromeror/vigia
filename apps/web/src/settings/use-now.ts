import { useEffect, useState } from 'react';

const TICK_MS = 30_000;

/** Current time in ms, refreshed every 30 s so "ends at HH:MM" never goes stale. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}
