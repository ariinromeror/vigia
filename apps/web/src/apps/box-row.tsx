import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '../icons/icon.tsx';
import type { AppRow, ContainerRow } from './build-app-rows.ts';
import { formatMemory } from './format-memory.ts';
import { CONTAINER_STATUS_ICON, RENDER_STATUS_ICON } from './status-icons.ts';

/** A stopped or restarting app spends nothing; a working one may not have been measured yet. */
function RowMemory({ row }: { row: ContainerRow }) {
  const { t, i18n } = useTranslation();
  const working = row.statusKey === 'running' || row.statusKey === 'unhealthy';
  if (working && row.memBytes !== null) {
    return <span className="box-row-memory mono">{formatMemory(row.memBytes, i18n.language)}</span>;
  }
  return (
    <span className="box-row-memory">{working ? t('apps.box.measuring') : t('apps.none')}</span>
  );
}

/** One app inside a box. The whole cell is the link to its page. */
export function BoxRow({ row }: { row: AppRow }) {
  const { t } = useTranslation();
  const sub = row.kind === 'container' ? row.name : row.url.replace(/^https?:\/\//, '');
  const same = sub === row.displayName;
  const status =
    row.kind === 'container'
      ? { icon: CONTAINER_STATUS_ICON[row.statusKey], label: t(`apps.status.${row.statusKey}`) }
      : { icon: RENDER_STATUS_ICON[row.statusKey], label: t(`apps.renderStatus.${row.statusKey}`) };
  return (
    <li>
      <Link className="box-row" to={`/apps/${encodeURIComponent(row.linkName)}`}>
        <span className="box-row-id">
          <span className="box-row-name">{row.displayName}</span>
          {row.kind === 'container' && row.appKind === 'test' && (
            <span className="box-tag">{t('apps.kind.test')}</span>
          )}
          <span
            className={same ? 'box-row-sub box-row-sub--same mono' : 'box-row-sub mono'}
            aria-hidden={same || undefined}
          >
            {sub}
          </span>
        </span>
        <span className="box-row-side">
          <span className={`status-text status-text--${row.tone}`}>
            <Icon name={status.icon} small />
            {status.label}
          </span>
          {row.kind === 'container' && <RowMemory row={row} />}
        </span>
        <Icon name="chevron-right" small />
      </Link>
    </li>
  );
}
