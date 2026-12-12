import { useCallback, useState } from 'react';
import { ApiRequestError, apiFetch } from '../api/api-fetch.ts';

export type TestState = 'idle' | 'sending' | 'sent' | 'no-phones' | 'failed';

/** Sends the test notification. The button never locks itself: a second click while sending is ignored. */
export function useTestNotification() {
  const [state, setState] = useState<TestState>('idle');
  const send = useCallback(() => {
    if (state === 'sending') return;
    setState('sending');
    apiFetch('/api/push/test', { method: 'POST' }).then(
      () => {
        setState('sent');
      },
      (error: unknown) => {
        setState(error instanceof ApiRequestError && error.status === 409 ? 'no-phones' : 'failed');
      },
    );
  }, [state]);
  return { state, send };
}
