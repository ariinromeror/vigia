import { createContext, useContext } from 'react';
import type { VisitRecap } from '@vigia/shared';

/** What happened while the person was away, or null when there is nothing to show. */
export const VisitContext = createContext<VisitRecap | null>(null);

export function useVisit(): VisitRecap | null {
  return useContext(VisitContext);
}
