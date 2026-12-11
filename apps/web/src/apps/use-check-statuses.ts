import { useEffect, useState } from 'react';
import type { CheckStatus } from '@vigia/shared';
import { apiFetch } from '../api/api-fetch.ts';
import type { CheckStatuses } from './build-app-rows.ts';

async function lastStatus(name: string): Promise<CheckStatus | null> {
  try {
    const body = (await apiFetch(`/api/apps/${encodeURIComponent(name)}/uptime`)) as {
      last: { status: CheckStatus } | null;
    };
    return body.last?.status ?? null;
  } catch {
    return null; // a failing request is shown as "not checked", never as an error
  }
}

/** Last check status of each distinct app name, from GET /api/apps/<name>/uptime. */
export function useCheckStatuses(names: string[]): CheckStatuses {
  const [statuses, setStatuses] = useState<CheckStatuses>({});
  const key = [...new Set(names)].sort().join('\n');

  useEffect(() => {
    let active = true;
    const distinct = key === '' ? [] : key.split('\n');
    void Promise.all(distinct.map(async (name) => [name, await lastStatus(name)] as const)).then(
      (pairs) => {
        if (active) setStatuses(Object.fromEntries(pairs));
      },
    );
    return () => {
      active = false;
    };
  }, [key]);

  return statuses;
}
