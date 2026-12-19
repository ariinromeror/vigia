import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PasskeyView } from '@vigia/shared';
import { expireSession } from '../../api/api-fetch.ts';
import { removePasskey } from '../../api/passkeys.ts';
import { formatAgo, formatDay } from '../format-ago.ts';
import { RemovePasskeyDialog } from './remove-passkey-dialog.tsx';

export const DEVICES_ID = 'access-devices';

/** One line per device: name, day added, last sign-in, "the one you are using" and Quitar. */
export function PasskeysList({
  items,
  onRemoved,
}: {
  items: PasskeyView[];
  onRemoved: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [removing, setRemoving] = useState<PasskeyView | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const close = () => {
    setRemoving(null);
    setFailed(false);
  };
  const confirm = () => {
    if (!removing || busy) return;
    const wasCurrent = removing.current;
    setBusy(true);
    setFailed(false);
    removePasskey(removing.id)
      .then(() => {
        close();
        // Removing the key of this very session closes it: back to the sign-in screen.
        if (wasCurrent) expireSession();
        else onRemoved();
      })
      .catch(() => {
        setFailed(true);
      })
      .finally(() => {
        setBusy(false);
      });
  };

  if (items.length === 0) return <span className="small">{t('settings.access.none')}</span>;
  return (
    <>
      <ul className="device-list" id={DEVICES_ID} tabIndex={-1}>
        {items.map((item) => (
          <li key={item.id} className="small">
            <span className="device-name">{item.label}</span>
            {' · '}
            {t('settings.access.addedOn', { date: formatDay(item.createdAt, lang) })}
            {' · '}
            {item.lastUsedAt
              ? t('settings.access.lastSignIn', { ago: formatAgo(item.lastUsedAt, lang) })
              : t('settings.access.neverSignedIn')}
            {item.current && ` · ${t('settings.access.current')}`}
            {' · '}
            <button
              type="button"
              className="btn btn-secondary"
              aria-label={t('settings.devices.removeNamed', { label: item.label })}
              onClick={() => {
                setRemoving(item);
              }}
            >
              {t('settings.devices.remove')}
            </button>
          </li>
        ))}
      </ul>
      {removing && (
        <RemovePasskeyDialog
          label={removing.label}
          date={formatDay(removing.createdAt, lang)}
          current={removing.current}
          busy={busy}
          failed={failed}
          onCancel={close}
          onConfirm={confirm}
        />
      )}
    </>
  );
}
