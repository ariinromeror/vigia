import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { closeOtherSessions } from '../../api/sessions.ts';
import { CodeDialog } from '../../code-dialog/code-dialog.tsx';

/** Settings > Entrada: close every session but this one. Asks for the code; says what it closed. */
export function CloseSessions({ hasDevices, listId }: { hasDevices: boolean; listId: string }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [closed, setClosed] = useState<number | null>(null);

  // Runs after the dialog is gone, so the focus is not taken back by the button that opened it.
  useEffect(() => {
    if (closed !== null) document.getElementById(listId)?.focus();
  }, [closed, listId]);

  return (
    <>
      <div className="set-row">
        <span className="set-row-text">
          {closed !== null && (
            <>
              <span role="status">
                {closed === 0 ? t('settings.access.closeNone') : t('settings.access.closeDone', { count: closed })}
              </span>
              {hasDevices && <span className="small">{t('settings.access.closeLost')}</span>}
            </>
          )}
        </span>
        <div className="set-row-actions">
          <button type="button" className="btn btn-secondary" onClick={() => { setAsking(true); }}>
            {t('settings.access.close')}
          </button>
        </div>
      </div>
      {asking && (
        <CodeDialog
          title={t('settings.access.close')}
          text={t('settings.access.closeText')}
          confirmLabel={t('settings.access.close')}
          danger
          onConfirm={async (code) => {
            setClosed(await closeOtherSessions(code));
          }}
          onClose={() => { setAsking(false); }}
        />
      )}
    </>
  );
}
