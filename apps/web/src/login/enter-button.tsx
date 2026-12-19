import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface Props {
  busy: boolean;
  icon: ReactNode;
  /** A second line under the label (the face button of Step 5). */
  detail?: string | undefined;
  type: 'submit' | 'button';
  /** Marks the button that starts the face or fingerprint check. */
  face?: boolean;
  onClick?: (() => void) | undefined;
}

/**
 * The yellow button. While busy it says "Entrando" and is marked aria-busy; it is not
 * `disabled`, because the form already ignores a second send and a disabled button loses focus.
 */
export function EnterButton({ busy, icon, detail, type, face = false, onClick }: Props) {
  const { t } = useTranslation();
  return (
    <button
      type={type}
      className="faro-enter"
      aria-busy={busy}
      data-face={face ? '' : undefined}
      onClick={onClick}
    >
      <span className="faro-cell">{icon}</span>
      <span>
        <strong>{busy ? t('login.submitting') : t('login.submit')}</strong>
        {detail && <small>{detail}</small>}
      </span>
    </button>
  );
}
