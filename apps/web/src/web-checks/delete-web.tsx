import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { WebCheck } from '@vigia/shared';
import { apiFetch, ApiRequestError } from '../api/api-fetch.ts';
import { DeleteWebDialog } from './delete-web-dialog.tsx';

export type DeleteError = 'network' | 'generic';

/** "Borrar web" button with its confirmation. After deleting, goes back to /apps. */
export function DeleteWeb({ check, onDeleted }: { check: WebCheck; onDeleted: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DeleteError | null>(null);
  const opener = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    setError(null);
    queueMicrotask(() => opener.current?.focus());
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/checks/${encodeURIComponent(check.id)}`, { method: 'DELETE' });
      onDeleted();
      void navigate('/apps');
    } catch (failure) {
      setError(failure instanceof ApiRequestError && failure.status === 0 ? 'network' : 'generic');
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        ref={opener}
        onClick={() => {
          setOpen(true);
        }}
      >
        {t('webChecks.delete.button')}
      </button>
      {open && (
        <DeleteWebDialog
          name={check.name}
          busy={busy}
          error={error}
          onCancel={close}
          onConfirm={() => void confirm()}
        />
      )}
    </>
  );
}
