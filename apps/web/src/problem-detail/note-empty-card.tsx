import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

/** No note yet: says what a note is for and offers to write one. */
export function NoteEmptyCard({ onWrite }: { onWrite: () => void }) {
  const { t } = useTranslation();
  return (
    <aside className="card note" aria-labelledby="h-note">
      <h2 className="chart-title" id="h-note">
        {t('problemDetail.note.emptyTitle')}
      </h2>
      <p>{t('problemDetail.note.emptyText')}</p>
      <div>
        <button type="button" className="btn btn-secondary" onClick={onWrite}>
          <Icon name="pencil" />
          {t('problemDetail.note.write')}
        </button>
      </div>
    </aside>
  );
}
