import { useTranslation } from 'react-i18next';
import type { TrafficLight } from '@vigia/shared';
import { Icon, type IconName } from '../icons/icon.tsx';
import { reasonText } from './reason-params.ts';

const LOOK = {
  green: { className: 'signal signal--ok', icon: 'ok' },
  yellow: { className: 'signal signal--warn', icon: 'warn' },
  red: { className: 'signal signal--bad', icon: 'bad' },
} as const satisfies Record<TrafficLight['level'], { className: string; icon: IconName }>;

interface Props {
  light: TrafficLight;
  /** ISO time of the last measurement the server received, if known. */
  lastKnownAt: string | null;
}

/** The traffic light card: icon + word (never colour alone) + the first reason in a phrase. */
export function StatusLight({ light, lastKnownAt }: Props) {
  const { t } = useTranslation();
  const look = LOOK[light.level];
  const first = light.reasons[0];
  const extra = light.reasons.length - 1;
  const phrase = first
    ? (() => {
        const { key, params } = reasonText(first, lastKnownAt);
        return t(key, params);
      })()
    : t('trafficLight.allFine');
  return (
    <section className={look.className} aria-labelledby="signal-word">
      <span className="signal-icon">
        <Icon name={look.icon} />
      </span>
      <div className="signal-body">
        <p className="signal-word" id="signal-word">
          {t(`trafficLight.level.${light.level}`)}
        </p>
        <p className="signal-text">
          {phrase}
          {extra > 0 && ` ${t('trafficLight.more', { count: extra })}`}
        </p>
      </div>
    </section>
  );
}
