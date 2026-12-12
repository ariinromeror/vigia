import { useCallback, useEffect, useState } from 'react';
import type { ProblemNote } from '@vigia/shared';
import { apiFetch, ApiRequestError } from '../api/api-fetch.ts';

export type NoteLoad = 'loading' | 'ready' | 'failed';

/**
 * The private note of a problem. It is only requested when the problem says it has one.
 * A 404 (NOTE_NOT_FOUND) means no note; the status is used because ApiError lists only auth codes.
 */
export function useNote(id: string, hasNote: boolean) {
  const [note, setNote] = useState<ProblemNote | null>(null);
  const [load, setLoad] = useState<NoteLoad>(hasNote ? 'loading' : 'ready');

  useEffect(() => {
    if (!hasNote) return;
    let active = true;
    apiFetch(`/api/problems/${id}/note`)
      .then((body) => {
        if (!active) return;
        setNote(body as ProblemNote);
        setLoad('ready');
      })
      .catch((error: unknown) => {
        if (!active) return;
        const none = error instanceof ApiRequestError && error.status === 404;
        if (none) setNote(null);
        setLoad(none ? 'ready' : 'failed');
      });
    return () => {
      active = false;
    };
  }, [id, hasNote]);

  const save = useCallback(
    async (body: string) => {
      const saved = await apiFetch(`/api/problems/${id}/note`, {
        method: 'PUT',
        body: JSON.stringify({ body }),
      });
      setNote(saved as ProblemNote);
    },
    [id],
  );

  const remove = useCallback(async () => {
    await apiFetch(`/api/problems/${id}/note`, { method: 'DELETE' });
    setNote(null);
  }, [id]);

  return { note, load, save, remove };
}
