import { useTranslation } from 'react-i18next';
import type { AlertRuleId } from '@vigia/shared';
import { Switch } from '../settings/switch.tsx';
import type { LimitError } from './field-limits.ts';
import { RuleFields } from './rule-fields.tsx';
import { fieldsOfRule } from './rule-sections.ts';

interface Props {
  id: AlertRuleId;
  enabled: boolean;
  values: Record<string, string>;
  errors: Record<string, LimitError | null>;
  onToggle: (enabled: boolean) => void;
  onChange: (key: string, text: string) => void;
  onBlur: (key: string) => void;
}

/** One rule: its switch (saves at once) and, only while it is on, its numbers. */
export function RuleRow({ id, enabled, values, errors, onToggle, onChange, onBlur }: Props) {
  const { t } = useTranslation();
  const keys = fieldsOfRule(id);
  return (
    <div className="rule" role="group" aria-label={t(`alerts.rules.${id}.title`)}>
      <Switch
        label={t(`alerts.rules.${id}.title`)}
        hint={t(`alerts.rules.${id}.text`)}
        checked={enabled}
        onChange={onToggle}
      />
      {enabled && keys.length > 0 && (
        <RuleFields
          keys={keys}
          values={values}
          errors={errors}
          onChange={onChange}
          onBlur={onBlur}
        />
      )}
    </div>
  );
}
