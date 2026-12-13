import { useTranslation } from 'react-i18next';
import type { Provider } from '../api/connections.ts';
import { ConnectionRow } from '../settings/connections/connection-row.tsx';
import { useConnections } from '../settings/connections/use-connections.ts';
import { StepForm } from './step-form.tsx';

const PROVIDERS: Provider[] = ['groq', 'claude'];

/** Step 4: optional AI key. Reuses the settings rows; the main button says Skip until a key is saved. */
export function StepAiKey({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation();
  const { items, failed, tests, save, remove, test } = useConnections();
  const saved = (items?.length ?? 0) > 0;
  return (
    <StepForm
      id="setup-ai"
      bare
      title={t('setup.ai.title')}
      intro={t('setup.ai.intro')}
      submitLabel={t(saved ? 'setup.actions.next' : 'setup.actions.skip')}
      onSubmit={onNext}
    >
      <p className="small">{t('setup.ai.codeNote')}</p>
      {failed && (
        <p className="field-error" role="alert">
          {t('settings.loadFailed')}
        </p>
      )}
      <div className="set-list">
        {items &&
          PROVIDERS.map((provider) => (
            <ConnectionRow
              key={provider}
              provider={provider}
              connection={items.find((c) => c.provider === provider)}
              test={tests[provider] ?? 'idle'}
              onSave={(key, code) => save(provider, key, code)}
              onRemove={(code) => remove(provider, code)}
              onTest={() => {
                test(provider);
              }}
            />
          ))}
      </div>
    </StepForm>
  );
}
