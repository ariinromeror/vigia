import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import type { VisitRecap } from '@vigia/shared';
import { sendVisit } from '../api/visit.ts';
import { VisitContext } from './visit-context.ts';

/** At most one call a minute, counted from the last one that worked. */
const MIN_BETWEEN_CALLS_MS = 60_000;

/**
 * Tells the server the person is here: when the panel opens, when they come back to it and when they
 * change screen. A failed call shows nothing and keeps the last recap; the next move tries again.
 */
export function VisitProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [recap, setRecap] = useState<VisitRecap | null>(null);
  const lastOkAt = useRef<number | null>(null);
  const inFlight = useRef(false);

  const touch = useCallback(async () => {
    const tooSoon = lastOkAt.current !== null && Date.now() - lastOkAt.current < MIN_BETWEEN_CALLS_MS;
    if (inFlight.current || tooSoon) return;
    inFlight.current = true;
    try {
      setRecap(await sendVisit());
      lastOkAt.current = Date.now();
    } catch {
      // Nothing to show: the next move tries again.
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    void touch();
  }, [pathname, touch]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void touch();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [touch]);

  return <VisitContext value={recap}>{children}</VisitContext>;
}
