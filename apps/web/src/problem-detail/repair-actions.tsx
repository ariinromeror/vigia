import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { repairCommand, repairLink } from '@vigia/shared';
import type { ProblemStatus, RepairState } from '@vigia/shared';
import { isDemo } from '../api/network.ts';
import { Icon } from '../icons/icon.tsx';
import { CommandNotice } from '../repairs/command-notice.tsx';
import { useCommandCopy } from '../repairs/use-command-copy.ts';
import type { CopyNotice } from '../repairs/use-command-copy.ts';
import { useTouchScreen } from '../repairs/use-touch-screen.ts';
import { useProblemRepair } from './use-problem-repair.ts';

const STATE_TEXT: Partial<Record<RepairState, string>> = {
  'to-repair': 'repairs.todo.todo',
  'in-progress': 'repairs.todo.doing',
  waiting: 'repairs.waiting.title',
  watching: 'repairs.history.watching',
};

/** The repair buttons of an open problem: repair with Claude, copy the text, leave it for repair. */
export function RepairActions({ problemId, status }: { problemId: string; status: ProblemStatus }) {
  const { t } = useTranslation();
  const touch = useTouchScreen();
  const open = status === 'open';
  const { load, repair, repo, leave, leaveFailed } = useProblemRepair(problemId, open);
  const { notice, copy, demoOpen } = useCommandCopy();
  if (!open || load === 'loading') return null;

  const command = repairCommand({ problemId });
  const copyButton = (
    <button
      type="button"
      className="btn btn-secondary"
      onClick={() => {
        copy(command);
      }}
    >
      <Icon name="copy" />
      {t('repairs.command.copy')}
    </button>
  );
  // Without the state we cannot tell what is true: only the copy stays, so nothing wrong is offered.
  if (load === 'failed')
    return (
      <Bar label={t('problemDetail.repair.bar')} notice={notice}>
        {copyButton}
      </Bar>
    );

  const fix = (
    <a
      className="btn btn-primary"
      href={isDemo() ? '#' : repairLink({ problemId }, repo)}
      onClick={(event) => {
        if (!isDemo()) return;
        event.preventDefault();
        demoOpen();
      }}
    >
      <Icon name="wrench" />
      {t('problemDetail.repair.fix')}
    </a>
  );
  const leaveButton = (
    <button
      type="button"
      className={`btn ${touch ? 'btn-primary' : 'btn-secondary'}`}
      onClick={leave}
    >
      <Icon name="clock" />
      {t('problemDetail.repair.leave')}
    </button>
  );
  const stateKey = repair ? STATE_TEXT[repair.state] : undefined;
  const queued = repair && (
    <div className="repair-queued">
      <span className="badge badge--info">
        <Icon name="wrench" small />
        {t('problemDetail.repair.queued', { state: stateKey ? t(stateKey) : '' })}
      </span>
      <Link className="btn btn-quiet" to="/repairs">
        {t('problemDetail.repair.queuedLink')}
        <Icon name="chevron-right" />
      </Link>
    </div>
  );
  const below = (
    <>
      {leaveFailed && (
        <p className="field-error" role="alert">
          <Icon name="bad" small />
          {t('problemDetail.repair.leaveFailed')}
        </p>
      )}
      {repo === null && (
        <p className="notice">
          <Icon name="info" small />
          <span>{t('problemDetail.repair.noRepo')}</span>
        </p>
      )}
    </>
  );
  const hint = repair
    ? ''
    : t(touch ? 'problemDetail.repair.touchHint' : 'problemDetail.repair.hint');
  return (
    <Bar label={t('problemDetail.repair.bar')} notice={notice} hint={hint} below={below}>
      {queued}
      {touch ? (
        <>
          {!repair && leaveButton}
          {copyButton}
        </>
      ) : (
        <>
          {fix}
          {copyButton}
          {!repair && leaveButton}
        </>
      )}
    </Bar>
  );
}

interface BarProps {
  label: string;
  notice: CopyNotice;
  hint?: string;
  below?: React.ReactNode;
  children: React.ReactNode;
}

function Bar(props: BarProps) {
  return (
    <section className="card repair-bar" aria-label={props.label}>
      <div className="repair-bar-row">{props.children}</div>
      {props.hint !== undefined && props.hint !== '' && (
        <p className="repair-bar-hint">{props.hint}</p>
      )}
      <CommandNotice notice={props.notice} />
      {props.below}
    </section>
  );
}
