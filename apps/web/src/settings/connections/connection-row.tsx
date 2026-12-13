import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CodeDialog } from '../../code-dialog/code-dialog.tsx';
import type { Connection, Provider } from '../../api/connections.ts';
import { ConnectionForm } from './connection-form.tsx';
import type { TestState } from './use-connections.ts';

interface Props {
  provider: Provider;
  connection: Connection | undefined;
  test: TestState;
  onSave: (key: string, code: string) => Promise<void>;
  onRemove: (code: string) => Promise<void>;
  onTest: () => void;
}

/** One AI provider: connected (last 4, test, change, remove) or empty (paste a key). */
export function ConnectionRow({ provider, connection, test, onSave, onRemove, onTest }: Props) {
  const { t } = useTranslation();
  const [changing, setChanging] = useState(false);
  const [removing, setRemoving] = useState(false);
  const name = t(`settings.connections.${provider}.name`);

  return (
    <div className="set-row">
      <span className="set-row-text">
        <span className="set-row-title">{name}</span>
        <span className="small">{t(`settings.connections.${provider}.about`)}</span>
        {connection && (
          <span className="small" data-testid={`last4-${provider}`}>
            {t('settings.connections.saved', { last4: connection.last4 })}
          </span>
        )}
        {test !== 'idle' && (
          <span className="small test-result" role="status">
            {t(`settings.connections.test.${test}`)}
          </span>
        )}
        {(!connection || changing) && (
          <ConnectionForm
            provider={provider}
            replacing={connection !== undefined}
            onSave={async (key, code) => {
              await onSave(key, code);
              setChanging(false);
            }}
          />
        )}
      </span>
      {connection && (
        <div className="set-row-actions">
          <button type="button" className="btn btn-secondary" disabled={test === 'testing'} onClick={onTest}>
            {t('settings.connections.testButton')}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => { setChanging(!changing); }}>
            {t('settings.connections.change')}
          </button>
          <button type="button" className="btn btn-danger" onClick={() => { setRemoving(true); }}>
            {t('settings.connections.remove')}
          </button>
        </div>
      )}
      {removing && (
        <CodeDialog
          title={t('settings.connections.removeTitle', { name })}
          text={t('settings.connections.removeText')}
          confirmLabel={t('settings.connections.remove')}
          danger
          onConfirm={onRemove}
          onClose={() => { setRemoving(false); }}
        />
      )}
    </div>
  );
}
