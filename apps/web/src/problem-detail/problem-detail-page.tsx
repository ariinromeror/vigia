import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { ExplanationSection } from './explanation/explanation-section.tsx';
import { NoteSection } from './note-section.tsx';
import { OccurrencesTable } from './occurrences-table.tsx';
import { ProblemDetailHeader } from './problem-detail-header.tsx';
import { ProblemFacts } from './problem-facts.tsx';
import { ProblemNotFound } from './problem-not-found.tsx';
import { ProblemScopeNote } from './problem-scope-note.tsx';
import { RepairActions } from './repair-actions.tsx';
import { useProblem } from './use-problem.ts';

/** One problem: header, repair buttons, figures, occurrences and the private note. Only composes the parts. */
export function ProblemDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { problem, events, load, saveFailed, changeStatus } = useProblem(id);
  if (load === 'not-found') return <ProblemNotFound />;
  if (load === 'failed' && problem === null) return <p role="alert">{t('problemDetail.loadFailed')}</p>;
  if (problem === null) return <p role="status">{t('problemDetail.loading')}</p>;
  const cameBack = problem.reopenCount > 0;
  const noteFirst = cameBack && problem.hasNote;
  const note = <NoteSection problemId={id} hasNote={problem.hasNote} cameBack={cameBack} />;
  return (
    <>
      <ProblemDetailHeader problem={problem} saveFailed={saveFailed} onStatus={changeStatus} />
      <RepairActions problemId={id} status={problem.status} />
      <ProblemScopeNote problem={problem} />
      {noteFirst && note}
      <ProblemFacts problem={problem} />
      <div className="problem-split">
        <div className="section">
          <ExplanationSection problemId={id} />
          {problem.sample !== '' && <pre className="log-excerpt">{problem.sample}</pre>}
          <OccurrencesTable events={events} />
        </div>
        {!noteFirst && note}
      </div>
    </>
  );
}
