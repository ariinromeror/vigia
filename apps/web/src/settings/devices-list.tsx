import { useTranslation } from 'react-i18next';
import { formatAgo, formatDay } from './format-ago.ts';
import type { PushDevice } from './use-push-devices.ts';

/** One line per phone: name, day it was activated and the last delivery result. */
export function DevicesList({ devices }: { devices: PushDevice[] }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  if (devices.length === 0) return <span className="small">{t('settings.devices.none')}</span>;
  return (
    <ul className="device-list">
      {devices.map((device) => (
        <li key={device.id} className="small">
          <span className="device-name">{device.label}</span>
          {' · '}
          {t('settings.devices.addedOn', { date: formatDay(device.createdAt, lang) })}
          {' · '}
          {device.lastError
            ? t('settings.devices.lastFailed')
            : device.lastOkAt
              ? t('settings.devices.lastSent', { ago: formatAgo(device.lastOkAt, lang) })
              : t('settings.devices.neverSent')}
        </li>
      ))}
    </ul>
  );
}
