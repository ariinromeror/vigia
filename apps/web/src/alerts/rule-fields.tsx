import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import type { LimitError } from './field-limits.ts';

interface FieldProps {
  fieldKey: string;
  value: string;
  error: LimitError | null;
  onChange: (text: string) => void;
  onBlur: () => void;
}

/** One number with its visible label and unit. The error shows only after the field was left. */
function NumberField({ fieldKey, value, error, onChange, onBlur }: FieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const errorId = `${id}-err`;
  return (
    <div className="unit-field">
      <label className="field-label" htmlFor={id}>
        {t(`alerts.field.${fieldKey}`)}
      </label>
      <span className="unit-input">
        <input
          id={id}
          className="input input--num"
          inputMode="numeric"
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            onChange(event.target.value);
          }}
          onBlur={onBlur}
        />
        {t(`alerts.unit.${fieldKey}`)}
      </span>
      {error && (
        <p className="field-error" id={errorId}>
          <Icon name="bad" small />
          {t('alerts.limit', { min: error.min, max: error.max })}
        </p>
      )}
    </div>
  );
}

interface Props {
  keys: string[];
  values: Record<string, string>;
  errors: Record<string, LimitError | null>;
  onChange: (key: string, text: string) => void;
  onBlur: (key: string) => void;
}

/** The numbers of one rule, in a row. */
export function RuleFields({ keys, values, errors, onChange, onBlur }: Props) {
  return (
    <div className="rule-fields">
      {keys.map((key) => (
        <NumberField
          key={key}
          fieldKey={key}
          value={values[key] ?? ''}
          error={errors[key] ?? null}
          onChange={(text) => {
            onChange(key, text);
          }}
          onBlur={() => {
            onBlur(key);
          }}
        />
      ))}
    </div>
  );
}
