import { useTranslation } from 'react-i18next';
import type { AppInfo } from '@vigia/shared';

/** The same four steps the person follows on the app's page. Apps the panel cannot manage have none. */
export function RestartSteps({ app }: { app: AppInfo }) {
  const { t } = useTranslation();
  if (!app.manageable) return <p className="field-hint">{t('actions.notManageable')}</p>;
  const button = t('actions.restart.button');
  return (
    <>
      <h2 id="h-info-restart">{t('info.restart')}</h2>
      <ol aria-labelledby="h-info-restart">
        <li>{t('info.restartSteps.open')}</li>
        <li>{t('info.restartSteps.press', { button })}</li>
        <li>{t('info.restartSteps.code')}</li>
        <li>{t('info.restartSteps.wait')}</li>
      </ol>
    </>
  );
}
