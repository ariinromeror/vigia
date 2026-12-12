import { useTranslation } from 'react-i18next';
import type { MaintenanceWindow } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { formatClock } from './format-ago.ts';

interface Props {
  window: MaintenanceWindow;
  onEnd: () => void;
  onExtend: () => void;
}

/** A running maintenance: until when, for what, and the two things to do with it. */
export function MaintenanceActive({ window: running, onEnd, onExtend }: Props) {
  const { t, i18n } = useTranslation();
  const scope = running.scope === 'all' ? t('settings.maintenance.scopeAllLower') : running.scope;
  return (
    <div className="card set-list">
      <div className="set-row">
        <div className="notice">
          <Icon name="wrench" />
          <div>
            <p className="notice-title">
              {t('settings.maintenance.runningTitle', {
                time: formatClock(new Date(running.endsAt), i18n.language),
                scope,
              })}
            </p>
            <p>{t('settings.maintenance.runningText')}</p>
          </div>
        </div>
      </div>
      <div className="set-foot">
        <button type="button" className="btn btn-primary" onClick={onEnd}>
          {t('settings.maintenance.end')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onExtend}>
          {t('settings.maintenance.extend')}
        </button>
      </div>
    </div>
  );
}
