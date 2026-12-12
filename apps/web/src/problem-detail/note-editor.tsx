import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import { NotePrivateNotice } from './note-private-notice.tsx';

export const NOTE_MAX = 4000;

interface Props {
  initial: string;
  onSave: (body: string) => Promise<void>;
  onCancel: () => void;
}

/** Textarea with a visible label and a counter. Too long or blank text is never sent. */
export function NoteEditor({ initial, onSave, onCancel }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const tooLong = text.length > NOTE_MAX;
  const message = tooLong ? t('problemDetail.note.tooLong', { max: NOTE_MAX }) : error;

  const submit = () => {
    if (tooLong) return;
    if (text.trim() === '') {
      setError(t('problemDetail.note.blank'));
      return;
    }
    setError(null);
    onSave(text).catch(() => {
      setError(t('problemDetail.note.saveFailed'));
    });
  };

  return (
    <section className="card note">
      <div className="field">
        <label className="field-label" htmlFor={id}>
          {t('problemDetail.note.title')}
        </label>
        <textarea
          id={id}
          className="input input--area"
          rows={6}
          value={text}
          aria-invalid={tooLong}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
        />
        <p className="field-hint">{`${String(text.length)} / ${String(NOTE_MAX)}`}</p>
        {message !== null && (
          <p className="field-error" role="alert">
            <Icon name="bad" small />
            {message}
          </p>
        )}
      </div>
      <div className="page-actions">
        <button type="button" className="btn btn-primary" onClick={submit}>
          {t('problemDetail.note.save')}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          {t('problemDetail.note.cancel')}
        </button>
      </div>
      <NotePrivateNotice />
    </section>
  );
}
