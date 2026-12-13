import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';

export const STEP_KEYS = ['address', 'user', 'totp', 'ai', 'phone', 'watcher', 'done'] as const;
export type StepKey = (typeof STEP_KEYS)[number];

/** The seven dots. `current` is 0-based; on a phone only "Paso N de 7" is shown. */
export function SetupStepper({ current }: { current: number }) {
  const { t } = useTranslation();
  const name = t(`setup.steps.${STEP_KEYS[current] ?? 'address'}`);
  return (
    <nav className="stepper" aria-label={t('setup.stepper.label')}>
      <ol className="stepper-list">
        {STEP_KEYS.map((key, index) => {
          const state = index < current ? 'is-done' : index === current ? 'is-current' : '';
          return (
            <li
              key={key}
              className={`step ${state}`}
              {...(index === current ? { 'aria-current': 'step' as const } : {})}
            >
              <span className="step-dot">
                {index < current ? <Icon name="check" small /> : String(index + 1)}
              </span>
              <span className="step-label">
                {index < current && <span className="sr-only">{t('setup.stepper.done')} </span>}
                {t(`setup.steps.${key}`)}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="stepper-compact" aria-hidden="true">
        {t('setup.stepper.compact', { n: current + 1, total: STEP_KEYS.length, name })}
      </p>
    </nav>
  );
}
