import { useCallback, useEffect, useState } from 'react';
import type { SetupPhase } from '@vigia/shared';
import { ApiRequestError } from '../api/api-fetch.ts';
import { fetchSetupPhase } from './setup-api.ts';

export type PhaseState =
  | { status: 'loading' }
  | { status: 'ready'; phase: SetupPhase }
  | { status: 'failed'; notPrivate: boolean };

/** Where the first-time setup stands. Reload after something changes it (a code accepted, Done pressed). */
export function useSetupPhase() {
  const [state, setState] = useState<PhaseState>({ status: 'loading' });
  const reload = useCallback(() => {
    setState({ status: 'loading' });
    fetchSetupPhase().then(
      (phase) => {
        setState({ status: 'ready', phase });
      },
      (error: unknown) => {
        const notPrivate = error instanceof ApiRequestError && error.code === 'SETUP_NOT_PRIVATE';
        setState({ status: 'failed', notPrivate });
      },
    );
  }, []);
  useEffect(reload, [reload]);
  return { state, reload };
}
