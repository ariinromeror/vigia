import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../icons/icon.tsx';

/** Confirmation that names the rule. Focus starts on Cancelar; Escape cancels. */
export function RemoveNoiseDialog({
  pattern,
  busy,
  failed,
  onCancel,
  onConfirm,
}: {
  pattern: string;
  busy: boolean;
  failed: boolean;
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
        aria-labelledby="h-remove-noise"
        aria-describedby="d-remove-noise"
        onKeyDown={handleKeyDown}
      >
        <h2 id="h-remove-noise">{t('settings.noise.removeTitle')}</h2>
        <p id="d-remove-noise">{t('settings.noise.removeConfirm', { pattern })}</p>
        {failed && (
          <p className="field-error" role="alert">
            <Icon name="bad" small />
            {t('settings.noise.failed')}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" ref={cancelRef} onClick={onCancel}>
            {t('settings.noise.cancel')}
          </button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm}>
            {busy ? t('settings.noise.removing') : t('settings.noise.remove')}
          </button>
        </div>
      </div>
    </>
  );
}
