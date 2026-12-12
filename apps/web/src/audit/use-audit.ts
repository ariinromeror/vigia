import { useCallback, useEffect, useState } from 'react';
import type { AuditQuery } from '@vigia/shared';
import { fetchAudit, type AuditPageData } from '../api/audit.ts';

/** One page of the audit log for a query. Keeps the previous page on screen while the next one loads. */
export function useAudit({ kind, range, page }: AuditQuery) {
  const [data, setData] = useState<AuditPageData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchAudit({ kind, range, page })
      .then((body) => {
        if (!active) return;
        setData(body);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [kind, range, page, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);
  return { data, failed, retry };
}
