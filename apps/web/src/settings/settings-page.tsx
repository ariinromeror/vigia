import { useTranslation } from 'react-i18next';
import { AccessSection } from './access/access-section.tsx';
import { ConnectionsSection } from './connections/connections-section.tsx';
import { MaintenanceSection } from './maintenance-section.tsx';
import { NoiseRulesSection } from './noise-rules/noise-rules-section.tsx';
import { KeySection } from './repairer-key/key-section.tsx';
import { NotificationsSection } from './notifications-section.tsx';

/** The Ajustes screen: phone alerts, maintenance and noise rules. */
export function SettingsPage() {
  const { t } = useTranslation();
  return (
    <>
      <div className="page-head">
        <div className="page-head-text">
          <h1>{t('settings.heading')}</h1>
          <p>{t('settings.subtitle')}</p>
        </div>
      </div>
      <div className="settings-body">
        <NotificationsSection />
        <AccessSection />
        <ConnectionsSection />
        <KeySection />
        <MaintenanceSection />
        <NoiseRulesSection />
      </div>
    </>
  );
}
