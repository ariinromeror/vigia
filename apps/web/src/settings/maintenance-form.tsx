import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MaintenanceInput } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { SegmentedControl } from '../preferences/segmented-control.tsx';
import { formatClock } from './format-ago.ts';
import { validateScope } from './scope-validation.ts';
import { useNow } from './use-now.ts';

const MINUTES = [30, 60, 120, 240] as const;

interface Props {
  /** "all" first, then the apps that have no running maintenance yet. */
  scopes: string[];
  failed: boolean;
  onStart: (input: MaintenanceInput) => Promise<void>;
}

/** "Empezar el mantenimiento": what to silence, for how long. Keeps its values when the server fails. */
export function MaintenanceForm({ scopes, failed, onStart }: Props) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const now = useNow();
  const [scope, setScope] = useState('all');
  const [minutes, setMinutes] = useState<MaintenanceInput['minutes']>(60);
  const [scopeError, setScopeError] = useState(false);
  const [busy, setBusy] = useState(false);
  const endsAt = formatClock(new Date(now + minutes * 60_000), i18n.language);

  async function submit() {
    if (busy) return;
    const invalid = validateScope(scope, scopes) !== null;
    setScopeError(invalid);
    if (invalid) return;
    setBusy(true);
    await onStart({ scope, minutes });
    setBusy(false);
  }

  return (
    <div className="card set-list">
      <div className="set-row set-row--fields">
        <div className="field">
          <label className="field-label" htmlFor={`${id}-scope`}>
            {t('settings.maintenance.scopeLabel')}
          </label>
          <select
            id={`${id}-scope`}
            className="input"
            value={scope}
            aria-invalid={scopeError ? true : undefined}
            aria-describedby={scopeError ? `${id}-scope-err` : undefined}
            onChange={(event) => {
              setScope(event.target.value);
              setScopeError(false);
            }}
          >
            {!scopes.includes(scope) && (
              <option value={scope}>{t('settings.maintenance.pick')}</option>
            )}
            {scopes.map((value) => (
              <option key={value} value={value}>
                {value === 'all' ? t('settings.maintenance.scopeAll') : value}
              </option>
            ))}
          </select>
          {scopeError && (
            <p className="field-error" id={`${id}-scope-err`}>
              <Icon name="bad" small />
              {t('settings.maintenance.pickApp')}
            </p>
          )}
        </div>
        <SegmentedControl
          label={t('settings.maintenance.spanLabel')}
          value={String(minutes)}
          options={MINUTES.map((m) => ({
            value: String(m),
            label: t(`settings.maintenance.span.${String(m)}`),
          }))}
          onChange={(value) => {
            setMinutes(Number(value) as MaintenanceInput['minutes']);
          }}
        />
      </div>
      {failed && (
        <div className="set-row">
          <div className="notice notice--bad" role="alert">
            <Icon name="bad" />
            <p>{t('settings.maintenance.startFailed')}</p>
          </div>
        </div>
      )}
      <div className="set-foot">
        <button type="button" className="btn btn-primary" onClick={() => void submit()}>
          <Icon name="wrench" />
          {t('settings.maintenance.start')}
        </button>
        <span className="meta">{t('settings.maintenance.endsAt', { time: endsAt })}</span>
      </div>
    </div>
  );
}
