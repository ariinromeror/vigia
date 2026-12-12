import { useTranslation } from 'react-i18next';
import type { NotifySettings } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { formatAgo } from './format-ago.ts';

/** External watchdog line: last signal, not configured, or a plain-words problem (never the raw error). */
export function HeartbeatStatus({ heartbeat }: { heartbeat: NotifySettings['heartbeat'] }) {
  const { t, i18n } = useTranslation();
  if (heartbeat.lastError)
    return (
      <span className="small status-text status-text--bad">
        <Icon name="bad" small />
        {t('settings.heartbeat.failed')}
      </span>
    );
  if (heartbeat.lastOkAt)
    return (
      <span className="small status-text status-text--ok">
        <Icon name="ok" small />
        {t('settings.heartbeat.lastSignal', { ago: formatAgo(heartbeat.lastOkAt, i18n.language) })}
      </span>
    );
  return (
    <span className="small status-text status-text--none">
      <Icon name="info" small />
      {t('settings.heartbeat.notConfigured')}
    </span>
  );
}
