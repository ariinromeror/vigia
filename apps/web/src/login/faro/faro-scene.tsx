import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Theme } from '../../theme/pick-theme.ts';
import { FaroLamp } from './faro-lamp.tsx';

interface Props {
  theme: Theme;
  /** True after the first flip: the hint fades out. */
  used: boolean;
  onFlip: () => void;
  /** Goes in the top bar, next to the hint (the language button). */
  children?: ReactNode;
}

const VIEW_BOX = '-60 -56 120 336';
const STARS: readonly (readonly [number, number])[] = [
  [6, 120],
  [14, 210],
  [23, 90],
  [8, 262],
  [42, 40],
  [58, 28],
  [90, 250],
  [76, 80],
  [84, 220],
  [93, 130],
];

/** The sky, the sea and the lighthouse. The lamp on top is the theme switch. */
export function FaroScene({ theme, used, onFlip, children }: Props) {
  const { t } = useTranslation();
  return (
    <div className="faro-scene">
      <div className="faro-bar">
        <p className={used ? 'faro-hint faro-hint--gone' : 'faro-hint'}>{t('login.lampHint')}</p>
        {children}
      </div>
      <svg className="faro-stars" aria-hidden="true">
        {STARS.map(([x, y], i) => (
          <circle key={i} cx={String(x) + '%'} cy={y} r={i % 3 ? 1.2 : 1.8} />
        ))}
      </svg>
      <div className="faro-sea" />
      <svg
        className="faro-far"
        viewBox={VIEW_BOX}
        preserveAspectRatio="xMidYMax meet"
        aria-hidden="true"
      >
        <path className="faro-ray" d="M0 0L-1500 -170V210Z" />
        <path className="faro-ray" d="M0 0L1500 -170V210Z" />
      </svg>
      <svg className="faro-near" viewBox={VIEW_BOX} preserveAspectRatio="xMidYMax meet">
        <path className="faro-fill-tower" d="M-36 280L-22 30H22L36 280Z" />
        <path
          className="faro-fill-band"
          d="M-32.600 220L-29.300 160H29.300L32.600 220ZM-25.900 100L-22.600 40H22.600L25.900 100Z"
        />
        <path className="faro-fill-iron" d="M-9 280V248a9 9 0 0 1 18 0V280Z" />
        <path className="faro-fill-iron" d="M-36 20H36V31H-36ZM-24 -20H24V22H-24Z" />
        <path className="faro-fill-band" d="M-27 -18L0 -44L27 -18ZM-1.500 -55H1.500V-40H-1.500Z" />
        <FaroLamp theme={theme} onFlip={onFlip} />
      </svg>
    </div>
  );
}
