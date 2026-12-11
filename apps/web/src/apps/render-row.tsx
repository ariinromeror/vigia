import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, type IconName } from '../icons/icon.tsx';
import type { RenderRow, RenderStatusKey } from './build-app-rows.ts';
import { StatusBadge } from './status-badge.tsx';

export const RENDER_STATUS_ICON: Record<RenderStatusKey, IconName> = {
  up: 'ok',
  asleep: 'pause',
  down: 'bad',
  unknown: 'info',
};

/** A web hosted on Render: no CPU, memory or restarts, so those cells stay empty. */
export function RenderAppRow({ row }: { row: RenderRow }) {
  const { t } = useTranslation();
  const host = row.url.replace(/^https?:\/\//, '');
  return (
    <tr>
      <td>
        <Link className="row-link cell-main" to={`/apps/${encodeURIComponent(row.linkName)}`}>
          {row.name}
        </Link>
        <span className="badge badge--info render-tag">
          <Icon name="cloud" small />
          {t('apps.onRender')}
        </span>
        <span className="cell-img mono" title={host}>
          {host}
        </span>
        <span className="cell-sub">{t(`apps.renderSub.${row.statusKey}`)}</span>
      </td>
      <td>
        <StatusBadge
          tone={row.tone}
          icon={RENDER_STATUS_ICON[row.statusKey]}
          label={t(`apps.renderStatus.${row.statusKey}`)}
        />
      </td>
      <td className="col-opt">{t('apps.none')}</td>
      <td className="num col-opt">{t('apps.none')}</td>
      <td className="num col-opt">{t('apps.none')}</td>
      <td className="num col-opt">{t('apps.none')}</td>
      <td className="col-opt">{t('apps.none')}</td>
      <td className="cell-go">
        <Icon name="chevron-right" small />
      </td>
    </tr>
  );
}
