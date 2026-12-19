import { useTranslation } from 'react-i18next';
import { CodeDialog } from '../../code-dialog/code-dialog.tsx';
import { getPasskeyClient } from '../../passkeys/passkey-client.ts';
import { CloseSessions } from './close-sessions.tsx';
import { ConfirmPasskeyDialog } from './confirm-passkey-dialog.tsx';
import { DEVICES_ID, PasskeysList } from './passkeys-list.tsx';
import { useAddPasskey } from './use-add-passkey.ts';
import { usePasskeys } from './use-passkeys.ts';

/** Settings > Entrada: the devices that sign in with face or fingerprint. Adding one asks for a fresh code. */
export function AccessSection() {
  const { t } = useTranslation();
  const { items, failed, reload } = usePasskeys();
  const add = useAddPasskey(reload);
  const supported = getPasskeyClient().supported();

  return (
    <section className="set-section" aria-labelledby="h-access">
      <h2 className="chart-title" id="h-access">
        {t('settings.access.title')}
      </h2>
      <p>{t('settings.access.intro')}</p>
      <div className="card set-list">
        <div className="set-row">
          <span className="set-row-text">
            {items && <PasskeysList items={items} onRemoved={reload} />}
            {failed && (
              <span className="field-error" role="alert">
                {t('settings.access.loadFailed')}
              </span>
            )}
            {add.notice && (
              <span className="field-error" role="alert">
                {t(
                  add.notice === 'exists' ? 'settings.access.exists' : 'settings.access.addFailed',
                )}
              </span>
            )}
            {!supported && <span className="small">{t('settings.access.unsupported')}</span>}
          </span>
          {supported && (
            <div className="set-row-actions">
              <button type="button" className="btn btn-secondary" onClick={add.open}>
                {t('settings.access.add')}
              </button>
            </div>
          )}
        </div>
        <CloseSessions hasDevices={(items?.length ?? 0) > 0} listId={DEVICES_ID} />
      </div>
      {add.step === 'code' && (
        <CodeDialog
          title={t('settings.access.add')}
          text={t('settings.access.codeText')}
          confirmLabel={t('settings.access.add')}
          onConfirm={add.askOptions}
          onClose={add.closeCodeStep}
        />
      )}
      {add.step === 'confirm' && (
        <ConfirmPasskeyDialog
          busy={add.busy}
          cancelled={add.cancelled}
          onCancel={add.close}
          onConfirm={() => void add.confirm()}
        />
      )}
    </section>
  );
}
