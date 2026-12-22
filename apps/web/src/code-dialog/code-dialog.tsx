import { useEffect, useId, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiRequestError } from '../api/api-fetch.ts';
import { Icon } from '../icons/icon.tsx';
import { trapTab } from './trap-tab.ts';

const CODE_LENGTH = 6;

export interface CodeDialogProps {
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  /** Runs the action with the typed code. A thrown ApiRequestError is shown and the dialog stays open. */
  onConfirm: (code: string) => Promise<void>;
  onClose: () => void;
}

/** Asks for the fresh 6-digit code before an action. Focus returns to the opener on close. */
export function CodeDialog({
  title,
  text,
  confirmLabel,
  danger = false,
  onConfirm,
  onClose,
}: CodeDialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const opener = document.activeElement;
    fieldRef.current?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    trapTab(event);
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onClose();
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy || code.length !== CODE_LENGTH) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(code);
      onClose();
    } catch (failure) {
      const known = failure instanceof ApiRequestError ? failure.code : undefined;
      setError(t(`actions.errors.${known ?? 'generic'}`, { defaultValue: t('actions.errors.generic') }));
      setCode('');
      setBusy(false);
      queueMicrotask(() => fieldRef.current?.focus());
    }
  }

  return (
    <>
      <div className="dialog-scrim" onClick={onClose} />
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        onKeyDown={handleKeyDown}
        onSubmit={(event) => void submit(event)}
      >
        <h2 id={`${id}-title`}>{title}</h2>
        <p id={`${id}-text`}>{text}</p>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-code`}>
            {t('actions.codeLabel')}
          </label>
          <input
            className="input input--code"
            id={`${id}-code`}
            ref={fieldRef}
            value={code}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={CODE_LENGTH}
            readOnly={busy}
            aria-invalid={error !== null}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH));
            }}
          />
          <p className="field-hint">{t('actions.codeHint')}</p>
          {error && (
            <p className="field-error" role="alert">
              <Icon name="bad" small />
              {error}
            </p>
          )}
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t('actions.cancel')}
          </button>
          <button
            type="submit"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            disabled={busy || code.length !== CODE_LENGTH}
          >
            {busy ? t('actions.sending') : confirmLabel}
          </button>
        </div>
      </form>
    </>
  );
}
