import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../icons/icon.tsx';

/** Shows the new key once. Closing it is the only way out, and the key goes with it. */
export function KeyCreatedDialog({ secret, onClose }: { secret: string; onClose: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const doneRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    doneRef.current?.focus();
  }, []);

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onClose();
  }
  function copy() {
    navigator.clipboard.writeText(secret).then(
      () => {
        setCopied(true);
      },
      () => {
        setCopied(false);
      },
    );
  }

  return (
    <>
      <div className="dialog-scrim" aria-hidden="true" />
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        onKeyDown={handleKeyDown}
      >
        <h2 id={`${id}-title`}>{t('settings.repairerKey.madeTitle')}</h2>
        <p id={`${id}-text`}>{t('settings.repairerKey.madeText')}</p>
        <code className="key-box">{secret}</code>
        <p className="notice">
          <Icon name="warn" small />
          <span>{t('settings.repairerKey.madeWarn')}</span>
        </p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={copy} aria-live="polite">
            {copied ? t('settings.repairerKey.copied') : t('settings.repairerKey.copy')}
          </button>
          <button type="button" className="btn btn-primary" ref={doneRef} onClick={onClose}>
            {t('settings.repairerKey.done')}
          </button>
        </div>
      </div>
    </>
  );
}
