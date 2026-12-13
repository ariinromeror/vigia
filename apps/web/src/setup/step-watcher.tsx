import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CodeDialog } from '../code-dialog/code-dialog.tsx';
import { Field } from '../login/field.tsx';
import { saveHeartbeatUrl } from './setup-api.ts';
import { StepForm } from './step-form.tsx';
import { useTouched } from './use-touched.ts';

interface Props {
  onBack: () => void;
  onNext: () => void;
}

function isHttps(value: string): boolean {
  try {
    return new URL(value.trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Step 6: optional outside watcher address. Saving asks for a fresh 6-digit code, like in Settings. */
export function StepWatcher({ onBack, onNext }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const touched = useTouched<'url'>();
  const [url, setUrl] = useState('');
  const [asking, setAsking] = useState(false);
  const invalid = url.trim() !== '' && !isHttps(url);

  function submit() {
    if (url.trim() === '') {
      onNext();
      return;
    }
    if (invalid) {
      touched.showAll(['url']);
      document.getElementById(`${id}-url`)?.focus();
      return;
    }
    setAsking(true);
  }

  return (
    <>
      <StepForm
        id="setup-watcher"
        title={t('setup.watcher.title')}
        intro={t('setup.watcher.intro')}
        submitLabel={t(url.trim() === '' ? 'setup.actions.skip' : 'setup.watcher.save')}
        onSubmit={submit}
        onBack={onBack}
      >
        <Field
          id={`${id}-url`}
          label={t('setup.watcher.label')}
          hint={touched.isShown('url') && invalid ? undefined : t('setup.watcher.hint')}
          error={touched.isShown('url') && invalid ? t('setup.watcher.invalid') : undefined}
        >
          {(control) => (
            <input
              {...control}
              className="input"
              name="heartbeat-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={url}
              onChange={(event) => {
                touched.edit('url');
                setUrl(event.target.value);
              }}
              onBlur={() => {
                touched.leave('url');
              }}
            />
          )}
        </Field>
      </StepForm>
      {asking && (
        <CodeDialog
          title={t('setup.watcher.dialogTitle')}
          text={t('settings.connections.saveText')}
          confirmLabel={t('setup.watcher.save')}
          onConfirm={async (code) => {
            await saveHeartbeatUrl(url.trim(), code);
            onNext();
          }}
          onClose={() => {
            setAsking(false);
          }}
        />
      )}
    </>
  );
}
