import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SetupAddress } from '@vigia/shared';
import { fetchSetupAddress } from './setup-api.ts';
import { FieldError } from './field-error.tsx';
import { isLocked, setupErrorKey } from './setup-errors.ts';
import { StepForm } from './step-form.tsx';

interface Props {
  onNext: () => void;
  onLocked: () => void;
}

/** Step 1: shows the address chosen in the terminal. Nothing to type here. */
export function StepAddress({ onNext, onLocked }: Props) {
  const { t } = useTranslation();
  const [address, setAddress] = useState<SetupAddress | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    fetchSetupAddress().then(setAddress, (error: unknown) => {
      if (isLocked(error)) onLocked();
      else setErrorKey(setupErrorKey(error));
    });
  }, [onLocked]);

  if (!address && !errorKey)
    return (
      <p className="wizard-body" role="status">
        {t('session.checking')}
      </p>
    );
  return (
    <StepForm
      id="setup-address"
      title={t('setup.address.title')}
      intro={t('setup.address.intro')}
      submitLabel={t('setup.address.submit')}
      onSubmit={onNext}
    >
      {address && (
        <dl className="address-card">
          <dt className="field-label">{t('setup.address.label')}</dt>
          <dd className="secret">{address.address}</dd>
          <dd className="small muted">{t(`setup.address.mode.${address.tlsMode}`)}</dd>
        </dl>
      )}
      {errorKey && <FieldError id="setup-address-error">{t(errorKey)}</FieldError>}
    </StepForm>
  );
}
