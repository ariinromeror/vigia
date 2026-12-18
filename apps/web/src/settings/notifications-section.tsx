import { useTranslation } from 'react-i18next';
import { usePush } from '../pwa/use-push.ts';
import { DevicesList } from './devices-list.tsx';
import { HeartbeatStatus } from './heartbeat-status.tsx';
import { PushGuide } from './push-guide.tsx';
import { Switch } from './switch.tsx';
import { useNotifySettings } from './use-notify-settings.ts';
import { usePushDevices } from './use-push-devices.ts';
import { useTestNotification } from './use-test-notification.ts';

/** Settings > Notificaciones: master switch, where alerts arrive, test button and the watchdog. */
export function NotificationsSection() {
  const { t } = useTranslation();
  const notify = useNotifySettings();
  const { devices, failed, reload } = usePushDevices();
  const push = usePush();
  const test = useTestNotification();
  const noPhones = devices !== null && devices.length === 0;

  return (
    <section className="set-section" aria-labelledby="h-notifications">
      <h2 className="chart-title" id="h-notifications">
        {t('settings.notifications.title')}
      </h2>
      <p>{t('settings.notifications.intro')}</p>
      <div className="card set-list">
        {notify.settings && (
          <div>
            <Switch
              label={t('settings.notifications.switch')}
              hint={t('settings.notifications.switchHint')}
              checked={notify.settings.enabled}
              onChange={notify.setEnabled}
            />
            {notify.saveFailed && (
              <p className="field-error" role="alert">
                {t('settings.notifications.saveFailed')}
              </p>
            )}
          </div>
        )}
        {(notify.failed || failed) && (
          <div className="set-row">
            <p className="field-error" role="alert">
              {t('settings.loadFailed')}
            </p>
          </div>
        )}
        <div className="set-row">
          <span className="set-row-text">
            <span className="set-row-title">{t('settings.devices.title')}</span>
            {devices && <DevicesList devices={devices} onRemoved={reload} />}
            <PushGuide
              status={push.status}
              onActivated={() => {
                push.refresh();
                reload();
              }}
            />
          </span>
          <div className="set-row-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={noPhones}
              onClick={test.send}
            >
              {t('settings.test.button')}
            </button>
          </div>
          <TestResult state={test.state} />
        </div>
        <div className="set-row">
          <span className="set-row-text">
            <span className="set-row-title">{t('settings.heartbeat.title')}</span>
            <span className="small">{t('settings.heartbeat.explain')}</span>
            {notify.settings && <HeartbeatStatus heartbeat={notify.settings.heartbeat} />}
          </span>
        </div>
      </div>
    </section>
  );
}

function TestResult({ state }: { state: ReturnType<typeof useTestNotification>['state'] }) {
  const { t } = useTranslation();
  if (state === 'idle') return null;
  return (
    <p className="small test-result" role="status">
      {t(`settings.test.${state}`)}
    </p>
  );
}
