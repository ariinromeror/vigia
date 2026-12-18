import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

/** Confirmation that names the phone and the day it was added. Focus starts on Cancelar; Escape cancels. */
export function RemoveDeviceDialog({
  label,
  date,
  busy,
  failed,
  onCancel,
  onConfirm,
}: {
  label: string;
  date: string;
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
        aria-labelledby="h-remove-device"
        aria-describedby="d-remove-device"
        onKeyDown={handleKeyDown}
      >
        <h2 id="h-remove-device">{t('settings.devices.removeTitle')}</h2>
        <p id="d-remove-device">{t('settings.devices.removeConfirm', { label, date })}</p>
        {failed && (
          <p className="field-error" role="alert">
            <Icon name="bad" small />
            {t('settings.devices.removeFailed')}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" ref={cancelRef} onClick={onCancel}>
            {t('settings.devices.cancel')}
          </button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm}>
            {busy ? t('settings.devices.removing') : t('settings.devices.remove')}
          </button>
        </div>
      </div>
    </>
  );
}
