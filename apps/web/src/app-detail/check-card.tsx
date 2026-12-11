import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { WebCheck } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { CheckText } from '../apps/status-badge.tsx';
import { CHECK_LOOK } from './check-status.ts';
import { UptimeBars } from './uptime-bars.tsx';
import type { Uptime } from './use-uptime.ts';

/** 38 000 ms reads as "38 s"; under a second stays in ms. */
function duration(ms: number | null, language: string): string {
  if (ms === null) return '—';
  if (ms < 1000) return `${String(Math.round(ms))} ms`;
  return `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(ms / 1000)} s`;
}

function pct(value: number | null | undefined, language: string, none: string): string {
  if (value === null || value === undefined) return none;
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value);
  return `${number} %`;
}

function useEvery(seconds: number): string {
  const { t } = useTranslation();
  if (seconds < 60) return t('appDetail.check.everySeconds', { count: seconds });
  if (seconds % 3600 === 0) return t('appDetail.check.everyHours', { count: seconds / 3600 });
  return t('appDetail.check.everyMinutes', { count: Math.round(seconds / 60) });
}

/**
 * Web check of an app: address, last result, percentages and the 30 daily bars.
 * `actions` is the slot for the "Borrar web" button (step C).
 */
export function CheckCard({
  check,
  uptime,
  actions,
}: {
  check: WebCheck;
  uptime: Uptime | null;
  actions?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const none = t('apps.none');
  const every = useEvery(check.intervalS);
  const last = uptime?.last ?? null;
  const when = last
    ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'medium' }).format(
        new Date(last.at),
      )
    : none;
  return (
    <section className="card section" aria-labelledby="h-check">
      <div className="section-head">
        <h2 className="chart-title" id="h-check">
          {t('appDetail.check.title')}
        </h2>
        {actions}
      </div>
      <dl className="facts">
        <div className="fact-wide">
          <dt>{t('appDetail.check.url')}</dt>
          <dd className="mono">{check.url}</dd>
        </div>
        <div>
          <dt>{t('appDetail.check.kind')}</dt>
          <dd>{t(`appDetail.check.kinds.${check.kind}`)}</dd>
        </div>
        <div>
          <dt>{t('appDetail.check.every')}</dt>
          <dd>{every}</dd>
        </div>
        <div className="fact-wide">
          <dt>{t('appDetail.check.last')}</dt>
          <dd>
            {last ? (
              <>
                <CheckText
                  tone={CHECK_LOOK[last.status].tone}
                  label={t(`appDetail.checkStatus.${last.status}`)}
                />
                {last.httpCode !== null && ` · HTTP ${String(last.httpCode)}`}
                {` · ${duration(last.durationMs, i18n.language)} · ${when}`}
              </>
            ) : (
              <span className="muted">
                <Icon name="info" small /> {t('apps.check.unchecked')}
              </span>
            )}
          </dd>
        </div>
      </dl>
      <dl className="facts">
        {(['24h', '7d', '30d'] as const).map((range) => (
          <div key={range}>
            <dt>{t(`appDetail.uptime.range.${range}`)}</dt>
            <dd>{pct(uptime?.[`pct${range}`], i18n.language, none)}</dd>
          </div>
        ))}
      </dl>
      {uptime && <UptimeBars days={uptime.days} />}
    </section>
  );
}
