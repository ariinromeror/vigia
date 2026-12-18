import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readAiSettings, type AiSettings } from '../api/connections.ts';

/** The daily AI summary, only when the switch is on and one exists. Shown as plain text. */
export function SummaryCard() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<AiSettings | null>(null);

  useEffect(() => {
    let active = true;
    readAiSettings()
      .then((body) => {
        if (active) setSettings(body);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!settings?.summary || !settings.latest) return null;
  return (
    <section className="card summary-card" aria-labelledby="h-summary">
      <h2 className="chart-title" id="h-summary">
        {t('home.summary.title')}
      </h2>
      <p>{settings.latest.text}</p>
      {settings.latest.access && (
        <p className="meta">{t('home.summary.access', settings.latest.access)}</p>
      )}
      <p className="meta">
        {t('home.summary.foot', { provider: settings.latest.provider, day: settings.latest.day })}
      </p>
    </section>
  );
}
