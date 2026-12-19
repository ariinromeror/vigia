import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../icons/icon.tsx';

/** Second tap of adding a device: the phone sees a tap right before its own face check. Escape cancels. */
export function ConfirmPasskeyDialog({
  busy,
  cancelled,
  onCancel,
  onConfirm,
}: {
  busy: boolean;
  cancelled: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const useButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    useButton.current?.focus();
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
        role="dialog"
        aria-modal="true"
        aria-labelledby="h-confirm-passkey"
        onKeyDown={handleKeyDown}
      >
        <h2 id="h-confirm-passkey">{t('settings.access.add')}</h2>
        <p>{t('settings.access.accepted')}</p>
        {cancelled && (
          <p className="field-error" role="alert">
            <Icon name="bad" small />
            {t('settings.access.cancelled')}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            {t('settings.devices.cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            ref={useButton}
            disabled={busy}
            onClick={onConfirm}
          >
            {t('settings.access.use')}
          </button>
        </div>
      </div>
    </>
  );
}
