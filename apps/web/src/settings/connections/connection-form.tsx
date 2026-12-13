import { useId, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CodeDialog } from '../../code-dialog/code-dialog.tsx';
import type { Provider } from '../../api/connections.ts';

interface Props {
  provider: Provider;
  replacing: boolean;
  onSave: (key: string, code: string) => Promise<void>;
}

/** Paste a key, then confirm with the 6-digit code. The field is emptied as soon as the key is saved. */
export function ConnectionForm({ provider, replacing, onSave }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [key, setKey] = useState('');
  const [asking, setAsking] = useState(false);

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (key.trim() !== '') setAsking(true);
  }

  return (
    <>
      <form className="field" onSubmit={submit}>
        <label className="field-label" htmlFor={id}>
          {t(replacing ? 'settings.connections.newKey' : 'settings.connections.key')}
        </label>
        <input
          className="input"
          id={id}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(event) => {
            setKey(event.target.value.trim());
          }}
        />
        <p className="field-hint">{t(`settings.connections.${provider}.hint`)}</p>
        <button type="submit" className="btn btn-primary" disabled={key === ''}>
          {t('settings.connections.save')}
        </button>
      </form>
      {asking && (
        <CodeDialog
          title={t('settings.connections.saveTitle', {
            name: t(`settings.connections.${provider}.name`),
          })}
          text={t('settings.connections.saveText')}
          confirmLabel={t('settings.connections.save')}
          onConfirm={async (code) => {
            await onSave(key, code);
            setKey('');
          }}
          onClose={() => {
            setAsking(false);
          }}
        />
      )}
    </>
  );
}
