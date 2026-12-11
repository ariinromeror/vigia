import { Icon, type IconName } from '../icons/icon.tsx';
import type { Tone } from './build-app-rows.ts';

/** Filled status label for the "Estado" column: icon + word, so colour is never the only signal. */
export function StatusBadge({ tone, icon, label }: { tone: Tone; icon: IconName; label: string }) {
  return (
    <span className={tone === 'none' ? 'badge' : `badge badge--${tone}`}>
      <Icon name={icon} small />
      {label}
    </span>
  );
}

const TEXT_ICON: Record<'ok' | 'bad' | 'info', IconName> = { ok: 'ok', bad: 'bad', info: 'pause' };

/** Plain status word for the "Comprobación" column. */
export function CheckText({
  tone,
  label,
}: {
  tone: 'ok' | 'bad' | 'info' | 'none';
  label: string;
}) {
  const icon = tone === 'none' ? 'info' : TEXT_ICON[tone];
  return (
    <span className={`status-text status-text--${tone === 'info' ? 'none' : tone}`}>
      <Icon name={icon} small />
      {label}
    </span>
  );
}
