import { useTranslation } from 'react-i18next';
import type { ProblemNote } from '@vigia/shared';
import { Icon } from '../icons/icon.tsx';
import { formatWhen } from '../problems/format-when.ts';
import { NotePrivateNotice } from './note-private-notice.tsx';

interface Props {
  note: ProblemNote;
  /** True when the problem came back: the card then says "what you wrote last time". */
  cameBack: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

/** The note, always painted as plain text (never as HTML). */
export function NoteCard({ note, cameBack, onEdit, onDelete }: Props) {
  const { t, i18n } = useTranslation();
  const when = formatWhen(note.updatedAt, i18n.language, true);
  return (
    <aside className="card note" aria-labelledby="h-note">
      <div className="note-head">
        <h2 className="chart-title" id="h-note">
          {t(cameBack ? 'problemDetail.note.lastTime' : 'problemDetail.note.title')}
        </h2>
        <span className="meta">{t('problemDetail.note.writtenOn', { when })}</span>
      </div>
      <p className="note-text">{note.body}</p>
      <div className="page-actions">
        <button type="button" className="btn btn-secondary" onClick={onEdit}>
          <Icon name="pencil" />
          {t('problemDetail.note.edit')}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onDelete}>
          {t('problemDetail.note.delete')}
        </button>
      </div>
      <NotePrivateNotice />
    </aside>
  );
}
