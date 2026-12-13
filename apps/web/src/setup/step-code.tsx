import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { unlockSetup } from './setup-api.ts';
import { FieldError } from './field-error.tsx';
import { setupErrorKey } from './setup-errors.ts';
import { StepForm } from './step-form.tsx';

/** Before the seven steps: the one-use code that the terminal printed at install time. */
export function StepCode({ onUnlocked }: { onUnlocked: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const [code, setCode] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function submit() {
    if (code.trim() === '') {
      setErrorKey('setup.code.required');
      return;
    }
    setBusy(true);
    unlockSetup(code).then(onUnlocked, (error: unknown) => {
      setErrorKey(setupErrorKey(error));
      setBusy(false);
    });
  }

  return (
    <StepForm
      id="setup-code"
      title={t('setup.code.title')}
      intro={t('setup.code.intro')}
      submitLabel={t('setup.code.submit')}
      busy={busy}
      onSubmit={submit}
    >
      <div className="field field--narrow-md">
        <label className="field-label" htmlFor={`${id}-code`}>
          {t('setup.code.label')}
        </label>
        <input
          id={`${id}-code`}
          className="input input--code"
          name="setup-code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="XXXX-XXXX-XXXX"
          maxLength={20}
          value={code}
          aria-invalid={errorKey ? true : undefined}
          aria-describedby={errorKey ? `${id}-error` : `${id}-hint`}
          onChange={(event) => {
            setCode(event.target.value);
            setErrorKey(null);
          }}
        />
        {errorKey ? (
          <FieldError id={`${id}-error`}>{t(errorKey)}</FieldError>
        ) : (
          <p className="field-hint" id={`${id}-hint`}>
            {t('setup.code.hint')}
          </p>
        )}
      </div>
    </StepForm>
  );
}
