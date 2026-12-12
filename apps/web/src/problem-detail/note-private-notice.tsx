import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

/** Fixed reminder: the note never leaves Vigía, so private details are safe in it. */
export function NotePrivateNotice() {
  const { t } = useTranslation();
  return (
    <p className="notice">
      <Icon name="lock" small />
      <span>{t('problemDetail.note.private')}</span>
    </p>
  );
}
