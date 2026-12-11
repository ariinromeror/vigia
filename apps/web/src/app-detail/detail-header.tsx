import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { CONTAINER_STATUS_ICON } from '../apps/container-row.tsx';
import type { AppRow } from '../apps/build-app-rows.ts';
import { RENDER_STATUS_ICON } from '../apps/render-row.tsx';
import { StatusBadge } from '../apps/status-badge.tsx';

/** Back link, app name and its status badge. `row` is null while the state is still unknown. */
export function DetailHeader({ name, row }: { name: string; row: AppRow | null }) {
  const { t } = useTranslation();
  return (
    <div className="page-head">
      <div className="page-head-text">
        <nav className="crumbs" aria-label={t('appDetail.crumbs')}>
          <Link to="/apps">{t('appDetail.back')}</Link>
        </nav>
        <div className="title-row">
          <h1>{name}</h1>
          {row?.kind === 'container' && (
            <StatusBadge
              tone={row.tone}
              icon={CONTAINER_STATUS_ICON[row.statusKey]}
              label={t(`apps.status.${row.statusKey}`)}
            />
          )}
          {row?.kind === 'render' && (
            <StatusBadge
              tone={row.tone}
              icon={RENDER_STATUS_ICON[row.statusKey]}
              label={t(`apps.renderStatus.${row.statusKey}`)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
