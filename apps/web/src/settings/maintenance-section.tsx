import { useTranslation } from 'react-i18next';
import { useAppsSnapshot } from '../apps/use-apps-snapshot.ts';
import { MaintenanceActive } from './maintenance-active.tsx';
import { MaintenanceForm } from './maintenance-form.tsx';
import { useMaintenance } from './use-maintenance.ts';

/** Settings > Mantenimiento: silence alerts for one app or everything, for a chosen time. */
export function MaintenanceSection() {
  const { t } = useTranslation();
  const { apps } = useAppsSnapshot();
  const { windows, failed, failure, start, change } = useMaintenance();
  const running = windows ?? [];
  const taken = new Set(running.map((w) => w.scope));
  const scopes = ['all', ...(apps ?? []).map((a) => a.name).sort()].filter((s) => !taken.has(s));

  return (
    <section className="set-section" aria-labelledby="h-maintenance">
      <h2 className="chart-title" id="h-maintenance">
        {t('settings.maintenance.title')}
      </h2>
      <p>{t('settings.maintenance.intro')}</p>
      <p>{t('settings.maintenance.security')}</p>
      {failed && (
        <p className="field-error" role="alert">
          {t('settings.loadFailed')}
        </p>
      )}
      {running.map((w) => (
        <MaintenanceActive
          key={w.id}
          window={w}
          onEnd={() => void change(w.id, 'end')}
          onExtend={() => void change(w.id, 'extend')}
        />
      ))}
      {failure && failure !== 'start' && (
        <p className="field-error" role="alert">
          {t(`settings.maintenance.${failure}Failed`)}
        </p>
      )}
      {windows !== null && scopes.length > 0 && (
        <MaintenanceForm scopes={scopes} failed={failure === 'start'} onStart={start} />
      )}
    </section>
  );
}
