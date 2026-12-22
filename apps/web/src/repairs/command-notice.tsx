import { useTranslation } from 'react-i18next';
import type { CopyNotice } from './use-command-copy.ts';

/** The short «Copiado» / «En la demo no se abre nada» line. Always on the page, so a screen reader announces it. */
export function CommandNotice({ notice }: { notice: CopyNotice }) {
  const { t } = useTranslation();
  return (
    <p className="repair-bar-hint" aria-live="polite">
      {notice === 'copied' && t('repairs.command.copied')}
      {notice === 'demo' && t('repairs.command.demo')}
    </p>
  );
}
