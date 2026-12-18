import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiFetch } from '../api/api-fetch.ts';
import { formatAgo, formatDay } from './format-ago.ts';
import { RemoveDeviceDialog } from './remove-device-dialog.tsx';
import type { PushDevice } from './use-push-devices.ts';

/** One line per phone: name, day it was activated, the last delivery result and a Quitar button. */
export function DevicesList({ devices, onRemoved }: { devices: PushDevice[]; onRemoved: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [removing, setRemoving] = useState<PushDevice | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const close = () => {
    setRemoving(null);
    setFailed(false);
  };
  const confirm = () => {
    if (!removing) return;
    setBusy(true);
    setFailed(false);
    apiFetch(`/api/push/subscriptions/${removing.id}`, { method: 'DELETE' })
      .then(() => {
        close();
        onRemoved();
      })
      .catch(() => {
        setFailed(true);
      })
      .finally(() => {
        setBusy(false);
      });
  };

  if (devices.length === 0) return <span className="small">{t('settings.devices.none')}</span>;
  return (
    <>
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
            {' · '}
            <button
              type="button"
              className="btn btn-secondary"
              aria-label={t('settings.devices.removeNamed', { label: device.label })}
              onClick={() => {
                setRemoving(device);
              }}
            >
              {t('settings.devices.remove')}
            </button>
          </li>
        ))}
      </ul>
      {removing && (
        <RemoveDeviceDialog
          label={removing.label}
          date={formatDay(removing.createdAt, lang)}
          busy={busy}
          failed={failed}
          onCancel={close}
          onConfirm={confirm}
        />
      )}
    </>
  );
}
