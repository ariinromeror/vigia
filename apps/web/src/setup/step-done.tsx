import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { StatusLight } from '../status-light/status-light.tsx';
import { reasonText } from '../status-light/reason-params.ts';
import { useTrafficLight } from '../status-light/use-traffic-light.ts';
import { finishSetup } from './setup-api.ts';
import { FieldError } from './field-error.tsx';
import { errorCode, setupErrorKey } from './setup-errors.ts';
import { StepForm } from './step-form.tsx';

/** Step 7: shows the traffic light as it is (green or not) and closes the wizard for good. */
export function StepDone({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { light, lastKnownAt, loading } = useTrafficLight();
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const notGreen = light !== null && light.level !== 'green';
  // The card already says the first reason; the list adds the others.
  const others = light?.reasons.slice(1) ?? [];

  function finish() {
    setBusy(true);
    finishSetup().then(
      () => void navigate('/', { replace: true }),
      (error: unknown) => {
        // Already finished (another tab, or a second press): the panel is open to them anyway.
        if (errorCode(error) === 'SETUP_ALREADY_DONE') {
          void navigate('/', { replace: true });
          return;
        }
        setErrorKey(setupErrorKey(error));
        setBusy(false);
      },
    );
  }

  return (
    <StepForm
      id="setup-done"
      title={t('setup.done.title')}
      intro={t(notGreen ? 'setup.done.introNotGreen' : 'setup.done.intro')}
      submitLabel={t('setup.done.submit')}
      busy={busy}
      onSubmit={finish}
      onBack={onBack}
    >
      {loading && <p role="status">{t('setup.done.checking')}</p>}
      {light && <StatusLight light={light} lastKnownAt={lastKnownAt} />}
      {notGreen && others.length > 0 && (
        <ul className="steps-text steps-text--bullets">
          {others.map((reason) => {
            const { key, params } = reasonText(reason, lastKnownAt);
            return (
              <li key={`${reason.code}-${key}-${JSON.stringify(params)}`}>{t(key, params)}</li>
            );
          })}
        </ul>
      )}
      {errorKey && <FieldError id="setup-done-error">{t(errorKey)}</FieldError>}
    </StepForm>
  );
}
