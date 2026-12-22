import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CodeDialog } from '../../code-dialog/code-dialog.tsx';
import { Icon } from '../../icons/icon.tsx';
import { formatAgo, formatDay } from '../format-ago.ts';
import { KeyCreatedDialog } from './key-created-dialog.tsx';
import { RevokeKeyDialog } from './revoke-key-dialog.tsx';
import { useRepairerKey } from './use-repairer-key.ts';

type Dialog = 'create' | 'revoke' | null;

/** Settings > Llave del Reparador: the one key Claude uses on the person's computer. It cannot approve. */
export function KeySection() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const key = useRepairerKey();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [revokeFailed, setRevokeFailed] = useState(false);
  const { active } = key;

  const closeRevoke = () => {
    setDialog(null);
    setRevokeFailed(false);
  };
  const confirmRevoke = () => {
    if (!active || busy) return;
    setBusy(true);
    setRevokeFailed(false);
    key
      .revoke(active.id)
      .then(closeRevoke)
      .catch(() => {
        setRevokeFailed(true);
      })
      .finally(() => {
        setBusy(false);
      });
  };

  return (
    <section className="set-section" aria-labelledby="h-repairer-key">
      <h2 className="chart-title" id="h-repairer-key">
        {t('settings.repairerKey.title')}
      </h2>
      <p>{t('settings.repairerKey.intro')}</p>
      <div className="card set-list">
        <div className="set-row">
          {key.failed && (
            <p className="field-error" role="alert">
              {t('settings.repairerKey.loadFailed')}
            </p>
          )}
          {key.loaded && !active && (
            <>
              <span className="set-row-text">
                <span className="set-row-title">{t('settings.repairerKey.none')}</span>
                <span className="meta">{t('settings.repairerKey.noneText')}</span>
              </span>
              <div className="set-row-actions">
                <button type="button" className="btn btn-primary" onClick={() => { setDialog('create'); }}>
                  <Icon name="key" />
                  {t('settings.repairerKey.create')}
                </button>
              </div>
            </>
          )}
          {active && (
            <>
              <span className="set-row-text">
                <span className="set-row-title">{t('settings.repairerKey.activeName')}</span>
                <span className="mono small">{active.prefix}…</span>
                <span className="meta">
                  {active.lastUsedAt
                    ? t('settings.repairerKey.detailUsed', {
                        created: formatDay(active.createdAt, lang),
                        ago: formatAgo(active.lastUsedAt, lang),
                      })
                    : t('settings.repairerKey.detailUnused', { created: formatDay(active.createdAt, lang) })}
                </span>
              </span>
              <div className="set-row-actions">
                <button type="button" className="btn btn-secondary" onClick={() => { setDialog('create'); }}>
                  {t('settings.repairerKey.create')}
                </button>
                <button type="button" className="btn btn-danger" onClick={() => { setDialog('revoke'); }}>
                  {t('settings.repairerKey.revoke')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      {dialog === 'create' && (
        <CodeDialog
          title={t('settings.repairerKey.createTitle')}
          text={t('settings.repairerKey.createText')}
          confirmLabel={t('settings.repairerKey.create')}
          onConfirm={key.create}
          onClose={() => { setDialog(null); }}
        />
      )}
      {dialog === 'revoke' && active && (
        <RevokeKeyDialog
          prefix={active.prefix}
          busy={busy}
          failed={revokeFailed}
          onCancel={closeRevoke}
          onConfirm={confirmRevoke}
        />
      )}
      {key.shownKey !== null && <KeyCreatedDialog secret={key.shownKey} onClose={key.hideKey} />}
    </section>
  );
}
