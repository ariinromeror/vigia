import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppAction, AppInfo } from '@vigia/shared';
import { postAppAction } from '../api/actions.ts';
import { CodeDialog } from '../code-dialog/code-dialog.tsx';
import { Icon } from '../icons/icon.tsx';

const BUTTON_CLASS: Record<AppAction, string> = {
  restart: 'btn-primary',
  stop: 'btn-danger',
  start: 'btn-secondary',
};
const STOPPED = ['exited', 'created', 'dead'];

/** Restart / Stop (running) or Start (stopped), each behind the 6-digit code dialog. */
export function AppActions({ app, onDone }: { app: AppInfo; onDone: () => void }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState<AppAction | null>(null);
  const [done, setDone] = useState<AppAction | null>(null);

  if (!app.manageable) {
    return <p className="field-hint">{t('actions.notManageable')}</p>;
  }
  const actions: AppAction[] = STOPPED.includes(app.state) ? ['start'] : ['restart', 'stop'];

  async function confirm(action: AppAction, code: string) {
    await postAppAction(app.name, action, code);
    setDone(action);
    onDone();
  }

  return (
    <div className="app-actions">
      <div className="dialog-actions">
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            className={`btn ${BUTTON_CLASS[action]}`}
            onClick={() => {
              setDone(null);
              setAsking(action);
            }}
          >
            {action === 'restart' && <Icon name="refresh" small />}
            {t(`actions.${action}.button`)}
          </button>
        ))}
      </div>
      <p role="status" className="field-hint">
        {done && t(`actions.${done}.done`, { app: app.name })}
      </p>
      {asking && (
        <CodeDialog
          title={t(`actions.${asking}.title`, { app: app.name })}
          text={t(`actions.${asking}.text`, { app: app.name })}
          confirmLabel={t(`actions.${asking}.confirm`, { app: app.name })}
          danger={asking === 'stop'}
          onConfirm={(code) => confirm(asking, code)}
          onClose={() => {
            setAsking(null);
          }}
        />
      )}
    </div>
  );
}
