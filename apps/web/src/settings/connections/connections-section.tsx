import { useTranslation } from 'react-i18next';
import type { Provider } from '../../api/connections.ts';
import { SegmentedControl } from '../../preferences/segmented-control.tsx';
import { Switch } from '../switch.tsx';
import { ConnectionRow } from './connection-row.tsx';
import { useAiSettings } from './use-ai-settings.ts';
import { useConnections } from './use-connections.ts';

const PROVIDERS: Provider[] = ['groq', 'claude'];

/** Settings > Conexiones: the AI keys, the language of explanations and the daily summary. */
export function ConnectionsSection() {
  const { t } = useTranslation();
  const { items, failed, tests, save, remove, test } = useConnections();
  const ai = useAiSettings();

  return (
    <section className="set-section" aria-labelledby="h-connections">
      <h2 className="chart-title" id="h-connections">
        {t('settings.connections.title')}
      </h2>
      <p>{t('settings.connections.intro')}</p>
      <div className="card set-list">
        {failed && (
          <div className="set-row">
            <p className="field-error" role="alert">
              {t('settings.loadFailed')}
            </p>
          </div>
        )}
        {items &&
          PROVIDERS.map((provider) => (
            <ConnectionRow
              key={provider}
              provider={provider}
              connection={items.find((c) => c.provider === provider)}
              test={tests[provider] ?? 'idle'}
              onSave={(key, code) => save(provider, key, code)}
              onRemove={(code) => remove(provider, code)}
              onTest={() => { test(provider); }}
            />
          ))}
        {ai.settings && (
          <>
            <div className="set-row">
              <span className="set-row-text">
                <SegmentedControl
                  label={t('settings.connections.language')}
                  value={ai.settings.language}
                  options={[
                    { value: 'es', label: 'Español', lang: 'es' },
                    { value: 'en', label: 'English', lang: 'en' },
                  ]}
                  onChange={(language) => { ai.change({ language: language === 'en' ? 'en' : 'es' }); }}
                />
              </span>
            </div>
            <Switch
              label={t('settings.connections.summary')}
              hint={t('settings.connections.summaryHint')}
              checked={ai.settings.summary}
              onChange={(summary) => { ai.change({ summary }); }}
            />
            {ai.saveFailed && (
              <p className="field-error" role="alert">
                {t('settings.notifications.saveFailed')}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
