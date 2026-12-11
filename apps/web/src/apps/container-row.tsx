import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon, type IconName } from '../icons/icon.tsx';
import { formatUptime } from '../server/uptime-format.ts';
import type { CheckKey, ContainerRow, ContainerStatusKey } from './build-app-rows.ts';
import { formatMemory } from './format-memory.ts';
import { CheckText, StatusBadge } from './status-badge.tsx';

export const CONTAINER_STATUS_ICON: Record<ContainerStatusKey, IconName> = {
  running: 'ok',
  restarting: 'refresh',
  stopped: 'stop',
  unhealthy: 'bad',
};
const CHECK_TONE = { up: 'ok', down: 'bad', asleep: 'info', none: 'none' } as const;
const CHECK_LABEL: Record<CheckKey, string> = {
  up: 'responds',
  down: 'noResponse',
  asleep: 'asleep',
  none: 'unchecked',
};

function useRunningFor(startedAt: string | null, running: boolean): string {
  const { t } = useTranslation();
  if (!running || startedAt === null) return t('apps.none');
  const { unit, count } = formatUptime((Date.now() - Date.parse(startedAt)) / 1000);
  return t(`apps.uptime.${unit}`, { count });
}

export function ContainerAppRow({ row }: { row: ContainerRow }) {
  const { t, i18n } = useTranslation();
  const running = row.statusKey === 'running' || row.statusKey === 'unhealthy';
  const since = useRunningFor(row.startedAt, running);
  const memory = row.memBytes === null ? t('apps.none') : formatMemory(row.memBytes, i18n.language);
  return (
    <tr>
      <td>
        <Link className="row-link cell-main" to={`/apps/${encodeURIComponent(row.linkName)}`}>
          {row.name}
        </Link>
        <span className="cell-img mono" title={row.image}>
          {row.image}
        </span>
        <span className="cell-sub">{t('apps.memorySub', { memory })}</span>
      </td>
      <td>
        <StatusBadge
          tone={row.tone}
          icon={CONTAINER_STATUS_ICON[row.statusKey]}
          label={t(`apps.status.${row.statusKey}`)}
        />
      </td>
      <td className="col-opt">
        <CheckText
          tone={CHECK_TONE[row.checkKey]}
          label={t(`apps.check.${CHECK_LABEL[row.checkKey]}`)}
        />
      </td>
      <td className="num mono col-opt">
        {row.cpuPct === null ? t('apps.none') : `${String(Math.round(row.cpuPct))} %`}
      </td>
      <td className="num mono col-opt">{memory}</td>
      <td className="num mono col-opt">{row.restartCount}</td>
      <td className="col-opt">{since}</td>
      <td className="cell-go">
        <Icon name="chevron-right" small />
      </td>
    </tr>
  );
}
