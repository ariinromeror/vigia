import { useEffect, useRef, type SyntheticEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import { AddWebFields } from './add-web-form.tsx';
import { useWebForm } from './use-web-form.ts';

/** Side form to watch a new web. Escape closes it and focus returns to what opened it. */
export function AddWebDrawer({
  containers,
  onClose,
  onAdded,
}: {
  containers: string[];
  onClose: () => void;
  onAdded: () => void;
}) {
  const { t } = useTranslation();
  const form = useWebForm(onAdded);
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    firstRef.current?.focus();
    return () => {
      opener?.focus();
    };
  }, []);

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onClose();
  }

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    void form.submit();
  }

  return (
    <>
      <div className="drawer-scrim" onClick={onClose} />
      <form
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="h-add-web"
        noValidate
        onKeyDown={handleKeyDown}
        onSubmit={handleSubmit}
      >
        <div className="drawer-head">
          <h2 id="h-add-web">{t('webChecks.add.title')}</h2>
          <button
            type="button"
            className="btn btn-icon"
            aria-label={t('webChecks.add.close')}
            onClick={onClose}
          >
            <Icon name="x" />
          </button>
        </div>
        <div className="drawer-body">
          <AddWebFields form={form} containers={containers} firstRef={firstRef} />
          {form.saveError && (
            <p className="field-error" role="alert">
              <Icon name="bad" small />
              {t(`webChecks.saveErrors.${form.saveError}`)}
            </p>
          )}
        </div>
        <div className="drawer-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t('webChecks.add.cancel')}
          </button>
          <button type="submit" className="btn btn-primary" disabled={form.saving}>
            {form.saving ? t('webChecks.add.saving') : t('webChecks.add.save')}
          </button>
        </div>
      </form>
    </>
  );
}
