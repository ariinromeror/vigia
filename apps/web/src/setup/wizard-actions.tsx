import { useTranslation } from 'react-i18next';

interface Props {
  formId: string;
  submitLabel: string;
  busy?: boolean;
  onBack?: (() => void) | undefined;
  onSkip?: (() => void) | undefined;
}

/** The bar fixed at the bottom: Back on the left, the main action on the right. It never starts disabled. */
export function WizardActions({ formId, submitLabel, busy = false, onBack, onSkip }: Props) {
  const { t } = useTranslation();
  return (
    <div className="wizard-actions">
      <div className="wizard-actions-inner">
        {onBack && (
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            {t('setup.actions.back')}
          </button>
        )}
        {onSkip && (
          <button type="button" className="btn btn-quiet" onClick={onSkip}>
            {t('setup.actions.skip')}
          </button>
        )}
        <button type="submit" form={formId} className="btn btn-primary" aria-busy={busy}>
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
