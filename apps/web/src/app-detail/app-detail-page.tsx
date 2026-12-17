import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { buildAppRows } from '../apps/build-app-rows.ts';
import { useAppsSnapshot } from '../apps/use-apps-snapshot.ts';
import { useChecks } from '../apps/use-checks.ts';
import { DeleteWeb } from '../web-checks/delete-web.tsx';
import { AppActions } from './app-actions.tsx';
import { CardFacts } from './card-facts.tsx';
import { CheckCard } from './check-card.tsx';
import { matchingChecks } from './check-status.ts';
import { ContainerCard } from './container-card.tsx';
import { DetailHeader } from './detail-header.tsx';
import { LogView } from './log-view.tsx';
import { AppNotFound } from './not-found.tsx';
import { ProblemCard } from './problem-card.tsx';
import { useUptime } from './use-uptime.ts';

/** Detail of one app: a container, a Render web, or a container with a web check. */
export function AppDetailPage() {
  const { t } = useTranslation();
  const { name = '' } = useParams();
  const { apps, failed, retry } = useAppsSnapshot();
  const { checks, reload } = useChecks();
  const container = apps?.find((app) => app.name === name) ?? null;
  const mine = useMemo(() => matchingChecks(name, checks ?? []), [name, checks]);
  const check = mine[0] ?? null;
  const uptime = useUptime(name, check !== null);
  const known = (apps !== null || failed) && checks !== null;
  const row = useMemo(() => {
    const statuses = { [name]: uptime?.last?.status ?? null };
    const renderChecks = container ? [] : mine.filter((c) => c.kind === 'render');
    return buildAppRows(container ? [container] : [], renderChecks, statuses)[0] ?? null;
  }, [name, container, mine, uptime]);

  if (known && container === null && check === null) {
    return (
      <>
        <DetailHeader name={name} row={null} />
        <AppNotFound name={name} />
      </>
    );
  }
  return (
    <>
      <DetailHeader name={name} row={row} />
      {!known && <p role="status">{t('appDetail.loading')}</p>}
      {container && <CardFacts card={container.card} />}
      {container && <ContainerCard app={container} />}
      {container && <AppActions app={container} onDone={retry} />}
      {check && (
        <CheckCard
          check={check}
          uptime={uptime}
          actions={<DeleteWeb check={check} onDeleted={reload} />}
        />
      )}
      {container && <ProblemCard name={name} />}
      {container && <LogView name={name} />}
    </>
  );
}
