import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PushStatus } from '../pwa/use-push.ts';
import { subscribeToPush } from '../pwa/subscribe.ts';

interface Props {
  status: PushStatus;
  /** Called after this phone was activated, so the list and the status refresh. */
  onActivated: () => void;
}

/** What this phone must do to receive alerts: install, allow, or press "Activar en este móvil". */
export function PushGuide({ status, onActivated }: Props) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);

  function activate() {
    setFailed(false);
    subscribeToPush().then(onActivated, () => {
      setFailed(true);
    });
  }

  if (status === 'needs-install') return <p className="small">{t('settings.push.needsInstall')}</p>;
  if (status === 'denied') return <p className="small">{t('settings.push.denied')}</p>;
  if (status === 'unsupported') return <p className="small">{t('settings.push.unsupported')}</p>;
  if (status !== 'off') return null;
  return (
    <>
      <div className="set-row-actions">
        <button type="button" className="btn btn-primary" onClick={activate}>
          {t('settings.push.activate')}
        </button>
      </div>
      {failed && (
        <p className="field-error" role="alert">
          {t('settings.push.activateFailed')}
        </p>
      )}
    </>
  );
}
