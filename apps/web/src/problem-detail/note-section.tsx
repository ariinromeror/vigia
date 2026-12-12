import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NoteCard } from './note-card.tsx';
import { NoteEditor } from './note-editor.tsx';
import { NoteEmptyCard } from './note-empty-card.tsx';
import { useNote } from './use-note.ts';

interface Props {
  problemId: string;
  hasNote: boolean;
  cameBack: boolean;
}

/** Chooses what the note area shows: the note, the editor or the empty card. */
export function NoteSection({ problemId, hasNote, cameBack }: Props) {
  const { t } = useTranslation();
  const { note, load, save, remove } = useNote(problemId, hasNote);
  const [editing, setEditing] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);

  if (load === 'loading') return <p role="status">{t('problemDetail.note.loading')}</p>;
  if (load === 'failed') return <p role="alert">{t('problemDetail.note.loadFailed')}</p>;
  if (editing) {
    return (
      <NoteEditor
        initial={note?.body ?? ''}
        onSave={async (body) => {
          await save(body);
          setEditing(false);
        }}
        onCancel={() => {
          setEditing(false);
        }}
      />
    );
  }
  if (note === null) {
    return (
      <NoteEmptyCard
        onWrite={() => {
          setEditing(true);
        }}
      />
    );
  }
  return (
    <>
      <NoteCard
        note={note}
        cameBack={cameBack}
        onEdit={() => {
          setEditing(true);
        }}
        onDelete={() => {
          setRemoveFailed(false);
          remove().catch(() => {
            setRemoveFailed(true);
          });
        }}
      />
      {removeFailed && <p role="alert">{t('problemDetail.note.deleteFailed')}</p>}
    </>
  );
}
