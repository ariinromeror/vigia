import { useTranslation } from 'react-i18next';
import { usePush } from '../pwa/use-push.ts';
import { PushGuide } from '../settings/push-guide.tsx';
import { useTestNotification } from '../settings/use-test-notification.ts';
import { StepForm } from './step-form.tsx';

interface Props {
  onBack: () => void;
  onNext: () => void;
}

/** Step 5: alerts on this phone. Optional: the main button says Skip until the phone is active. */
export function StepPhone({ onBack, onNext }: Props) {
  const { t } = useTranslation();
  const push = usePush();
  const test = useTestNotification();
  const active = push.status === 'on';
  return (
    <StepForm
      id="setup-phone"
      title={t('setup.phone.title')}
      intro={t('setup.phone.intro')}
      submitLabel={t(active ? 'setup.actions.next' : 'setup.actions.skip')}
      onSubmit={onNext}
      onBack={onBack}
    >
      {active && <p className="small status-text status-text--ok">{t('setup.phone.active')}</p>}
      <PushGuide status={push.status} onActivated={push.refresh} />
      {active && (
        <div className="set-row-actions">
          <button type="button" className="btn btn-secondary" onClick={test.send}>
            {t('settings.test.button')}
          </button>
        </div>
      )}
      {test.state !== 'idle' && (
        <p className="small" role="status">
          {t(`settings.test.${test.state}`)}
        </p>
      )}
    </StepForm>
  );
}
