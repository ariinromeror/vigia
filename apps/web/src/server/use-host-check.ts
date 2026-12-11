import { useState } from 'react';
import { apiFetch } from '../api/api-fetch.ts';

export type HostCheck = 'idle' | 'received' | 'none';

/** "Comprobar ahora": asks GET /api/host/status once; 200 means a measurement exists, 503 means not yet. */
export function useHostCheck(): { check: HostCheck; recheck: () => void } {
  const [check, setCheck] = useState<HostCheck>('idle');
  function recheck() {
    apiFetch('/api/host/status')
      .then(() => {
        setCheck('received');
      })
      .catch(() => {
        setCheck('none');
      });
  }
  return { check, recheck };
}
