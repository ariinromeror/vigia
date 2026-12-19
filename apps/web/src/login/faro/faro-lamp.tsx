import { useTranslation } from 'react-i18next';
import type { Theme } from '../../theme/pick-theme.ts';

interface Props {
  theme: Theme;
  onFlip: () => void;
}

/** The lighthouse lamp: a button drawn inside the SVG. It switches light and dark. */
export function FaroLamp({ theme, onFlip }: Props) {
  const { t } = useTranslation();
  return (
    <g
      className="faro-lamp"
      role="button"
      tabIndex={0}
      aria-label={t(theme === 'dark' ? 'login.toLight' : 'login.toDark')}
      onClick={onFlip}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onFlip();
      }}
    >
      <circle className="faro-hit" r="46" />
      <path className="faro-glass" d="M-19 -15H19V17H-19Z" />
      <circle className="faro-ring" r="43" />
    </g>
  );
}
