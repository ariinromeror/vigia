import { useTranslation } from 'react-i18next';
import type { ProposalView } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { ProposalCard } from './proposal-card.tsx';

/** "Esperando tu sí": first, because it asks for something. */
export function WaitingList({ proposals, now, onChanged }: { proposals: ProposalView[]; now: number; onChanged: () => void }) {
  const { t } = useTranslation();
  return (
    <section className="repairs-part" aria-labelledby="h-waiting">
      <div className="part-head">
        <h2 id="h-waiting">{t('repairs.waiting.title')}</h2>
        <span className={`part-count${proposals.length > 0 ? ' part-count--warn' : ''}`}>{proposals.length}</span>
      </div>
      {proposals.length === 0 ? (
        <div className="card state">
          <Icon name="check" />
          <p className="state-title">{t('repairs.waiting.none')}</p>
          <p>{t('repairs.waiting.noneText')}</p>
        </div>
      ) : (
        <div className="part-list">
          {proposals.map((proposal) => (
            <ProposalCard key={proposal.id} proposal={proposal} now={now} onChanged={onChanged} />
          ))}
        </div>
      )}
    </section>
  );
}
