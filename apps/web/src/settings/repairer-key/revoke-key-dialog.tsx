import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../icons/icon.tsx';

/** Names the key to revoke (its prefix). Focus starts on "Mantener llave", the safe choice. */
export function RevokeKeyDialog({
  prefix,
  busy,
  failed,
  onCancel,
  onConfirm,
}: {
  prefix: string;
  busy: boolean;
  failed: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    keepRef.current?.focus();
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
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        onKeyDown={handleKeyDown}
      >
        <h2 id={`${id}-title`}>{t('settings.repairerKey.revokeTitle', { prefix })}</h2>
        <p id={`${id}-text`}>{t('settings.repairerKey.revokeText')}</p>
        {failed && (
          <p className="field-error" role="alert">
            <Icon name="bad" small />
            {t('settings.repairerKey.revokeFailed')}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" ref={keepRef} onClick={onCancel}>
            {t('settings.repairerKey.keep')}
          </button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm}>
            {t('settings.repairerKey.revokeConfirm')}
          </button>
        </div>
      </div>
    </>
  );
}
