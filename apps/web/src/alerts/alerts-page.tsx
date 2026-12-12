import { useTranslation } from 'react-i18next';
import { RuleSection } from './rule-section.tsx';
import { SECTION_ORDER } from './rule-sections.ts';
import { useAlertRules } from './use-alert-rules.ts';

/** The "Alertas y reglas" screen: every alert rule, on/off and its numbers, by section. */
export function AlertsPage() {
  const { t } = useTranslation();
  const { rules, failed, switchFailed, toggle, save } = useAlertRules();
  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <h1>{t('alerts.heading')}</h1>
          <p>{t('alerts.subtitle')}</p>
        </div>
      </div>
      {failed && (
        <p className="field-error" role="alert">
          {t('alerts.loadFailed')}
        </p>
      )}
      {!rules && !failed && <p className="meta">{t('alerts.loading')}</p>}
      {switchFailed && (
        <p className="field-error" role="alert">
          {t('alerts.saveFailed')}
        </p>
      )}
      {rules && (
        <div className="settings-body">
          {SECTION_ORDER.map((section) => (
            <RuleSection
              key={section}
              section={section}
              rules={rules}
              onToggle={toggle}
              onSave={save}
            />
          ))}
        </div>
      )}
    </>
  );
}
