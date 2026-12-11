import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import type { DeleteError } from './delete-web.tsx';

/** Confirmation that names the web. Focus starts on Cancelar; Escape cancels. */
export function DeleteWebDialog({
  name,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  name: string;
  busy: boolean;
  error: DeleteError | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onCancel();
  }

  return (
    <>
      <div className="dialog-scrim" onClick={onCancel} />
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="h-delete-web"
        aria-describedby="d-delete-web"
        onKeyDown={handleKeyDown}
      >
        <h2 id="h-delete-web">{t('webChecks.delete.title', { name })}</h2>
        <p id="d-delete-web">{t('webChecks.delete.body')}</p>
        {error && (
          <p className="field-error" role="alert">
            <Icon name="bad" small />
            {t(`webChecks.delete.errors.${error}`)}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" ref={cancelRef} onClick={onCancel}>
            {t('webChecks.delete.cancel')}
          </button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm}>
            {busy ? t('webChecks.delete.deleting') : t('webChecks.delete.confirm', { name })}
          </button>
        </div>
      </div>
    </>
  );
}
