import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '../session/session-context.ts';
import { confirmSetupTotp, fetchSetupTotp, type TotpEnrolment } from './setup-api.ts';
import { FieldError } from './field-error.tsx';
import { isLocked, setupErrorKey } from './setup-errors.ts';
import { StepForm } from './step-form.tsx';

interface Props {
  onBack: () => void;
  onNext: () => void;
  onLocked: () => void;
}

const groups = (secret: string) => secret.replace(/\s/g, '').replace(/(.{4})(?=.)/g, '$1 ');

/** Step 3: scan the QR, type the 6 digits. Confirming creates the user and opens the first session. */
export function StepTotp({ onBack, onNext, onLocked }: Props) {
  const { t } = useTranslation();
  const { adopt } = useSession();
  const id = useId();
  const [enrolment, setEnrolment] = useState<TotpEnrolment | null>(null);
  const [code, setCode] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchSetupTotp().then(setEnrolment, (error: unknown) => {
      if (isLocked(error)) onLocked();
      else setErrorKey(setupErrorKey(error));
    });
  }, [onLocked]);

  function copy() {
    if (!enrolment) return;
    navigator.clipboard.writeText(enrolment.secret).then(
      () => {
        setCopied(true);
      },
      () => undefined,
    );
  }

  function submit() {
    if (!/^\d{6}$/.test(code)) {
      setErrorKey('setup.totp.errors.format');
      document.getElementById(`${id}-code`)?.focus();
      return;
    }
    setBusy(true);
    confirmSetupTotp(code).then(
      (session) => {
        adopt(session);
        onNext();
      },
      (error: unknown) => {
        if (isLocked(error)) {
          onLocked();
          return;
        }
        setErrorKey(setupErrorKey(error));
        setCode('');
        setBusy(false);
        document.getElementById(`${id}-code`)?.focus();
      },
    );
  }

  return (
    <StepForm
      id="setup-totp"
      title={t('setup.totp.title')}
      intro={t('setup.totp.intro')}
      submitLabel={t('setup.totp.submit')}
      busy={busy}
      onSubmit={submit}
      onBack={onBack}
    >
      <div className="qr-block">
        <div className="qr" role="img" aria-label={t('setup.totp.qrLabel')}>
          {enrolment && <span dangerouslySetInnerHTML={{ __html: enrolment.qrSvg }} />}
        </div>
        <ol className="steps-text">
          <li>{t('setup.totp.how1')}</li>
          <li>{t('setup.totp.how2')}</li>
          <li>{t('setup.totp.how3')}</li>
        </ol>
      </div>
      {enrolment && (
        <div className="secret-row">
          <p className="small">{t('setup.totp.manual')}</p>
          <div className="secret-line">
            <span className="secret">{groups(enrolment.secret)}</span>
            <button type="button" className="btn btn-quiet" onClick={copy}>
              {t(copied ? 'setup.totp.copied' : 'setup.totp.copy')}
            </button>
          </div>
        </div>
      )}
      <div className="field field--narrow">
        <label className="field-label" htmlFor={`${id}-code`}>
          {t('setup.totp.label')}
        </label>
        <input
          id={`${id}-code`}
          className="input input--code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          aria-invalid={errorKey ? true : undefined}
          aria-describedby={errorKey ? `${id}-error` : `${id}-hint`}
          onChange={(event) => {
            setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
            setErrorKey(null);
          }}
        />
        {errorKey ? (
          <FieldError id={`${id}-error`}>{t(errorKey)}</FieldError>
        ) : (
          <p className="field-hint" id={`${id}-hint`}>
            {t('setup.totp.hint')}
          </p>
        )}
      </div>
    </StepForm>
  );
}
