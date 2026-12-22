import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ProposalView, RepairKind } from '@vigia/shared';
import { ApiRequestError } from '../api/api-fetch.ts';
import { approveProposal, rejectProposal } from '../api/repairs.ts';
import { CodeDialog } from '../code-dialog/code-dialog.tsx';
import { formatGb } from '../home/format-bytes.ts';
import { Icon, type IconName } from '../icons/icon.tsx';
import { expiresIn } from './repairs-format.ts';

const ICON: Record<RepairKind, IconName> = {
  restart: 'refresh',
  stop: 'stop',
  start: 'check',
  backup: 'archive',
  'free-space': 'archive',
};
/** A refused approval that leaves the list out of date: it is read again. */
const STALE_CODES = ['REPAIR_PROPOSAL_TAKEN', 'REPAIR_PROPOSAL_EXPIRED', 'REPAIR_PROPOSAL_STALE', 'REPAIR_FAILED'];

interface Props {
  proposal: ProposalView;
  now: number;
  onChanged: () => void;
}

/** One proposal waiting for the person's yes: what, why, when it expires, and Aprobar / Descartar. */
export function ProposalCard({ proposal, now, onChanged }: Props) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [more, setMore] = useState(false);
  const [asking, setAsking] = useState(false);
  const [discardFailed, setDiscardFailed] = useState(false);
  const left = expiresIn(proposal.expiresAt, now);
  const names = { app: proposal.app ?? '' };
  const preview = proposal.preview;

  async function approve(code: string) {
    try {
      await approveProposal(proposal.id, code);
    } catch (failure) {
      if (failure instanceof ApiRequestError && failure.code !== undefined && STALE_CODES.includes(failure.code)) onChanged();
      throw failure;
    }
    onChanged();
  }

  async function discard() {
    setDiscardFailed(false);
    try {
      await rejectProposal(proposal.id);
      onChanged();
    } catch {
      setDiscardFailed(true);
    }
  }

  return (
    <article className={`card proposal${left === null ? ' proposal--expired' : ''}`}>
      <div className="proposal-head">
        <h3 className="proposal-title">
          <Icon name={ICON[proposal.kind]} />
          {t(`repairs.kind.${proposal.kind}`, names)}
        </h3>
        {left === null ? (
          <span className="badge">
            <Icon name="clock" small />
            {t('repairs.expired')}
          </span>
        ) : (
          <span className="badge badge--warn">
            <Icon name="clock" small />
            {t(`repairs.expires.${left.unit}`, { count: left.value })}
          </span>
        )}
      </div>
      {left === null ? (
        <p className="proposal-why">{t('repairs.expiredText')}</p>
      ) : (
        <>
          <p className="proposal-for">
            {t('repairs.forProblem')} <Link to={`/problems/${proposal.problemId}`}>{proposal.problemTitle}</Link>
          </p>
          <p className={`proposal-why${more ? '' : ' is-clamped'}`} id={`${id}-why`}>
            {proposal.reason}
          </p>
          <button
            type="button"
            className="btn btn-quiet why-more"
            aria-expanded={more}
            aria-controls={`${id}-why`}
            onClick={() => {
              setMore(!more);
            }}
          >
            {t(more ? 'repairs.less' : 'repairs.more')}
          </button>
          {preview && (
            <p className="proposal-estimate">
              <Icon name="archive" />
              {t('repairs.estimate', { size: formatGb(preview.bytes, i18n.language), count: preview.images })}
            </p>
          )}
        </>
      )}
      {discardFailed && (
        <p className="field-error" role="alert">
          <Icon name="bad" small />
          {t('repairs.discardFailed')}
        </p>
      )}
      <div className="proposal-actions">
        {left !== null && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setAsking(true);
            }}
          >
            <Icon name="check" />
            {t('repairs.approve')}
          </button>
        )}
        <button type="button" className="btn btn-secondary" onClick={() => void discard()}>
          {t('repairs.discard')}
        </button>
      </div>
      {asking && (
        <CodeDialog
          title={t('repairs.dialog.title', { what: t(`repairs.kind.${proposal.kind}`, names) })}
          text={t(`repairs.dialog.${proposal.kind}`, names)}
          confirmLabel={t(`repairs.confirm.${proposal.kind}`, names)}
          onConfirm={approve}
          onClose={() => {
            setAsking(false);
          }}
        />
      )}
    </article>
  );
}
