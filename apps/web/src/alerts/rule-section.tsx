import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AlertRuleConfig, AlertRuleId, AlertSection } from '@vigia/shared';
import { checkNumber, limitsOf, type LimitError } from './field-limits.ts';
import { RuleRow } from './rule-row.tsx';
import { fieldsOfRule, rulesOfSection } from './rule-sections.ts';
import type { RuleUpdate, SaveResult } from './use-alert-rules.ts';

interface Props {
  section: AlertSection;
  rules: AlertRuleConfig[];
  onToggle: (id: AlertRuleId, enabled: boolean) => void;
  onSave: (updates: RuleUpdate[]) => Promise<SaveResult>;
}

type Texts = Record<string, Record<string, string>>;
type Errors = Record<string, Record<string, LimitError | null>>;

/** One section: its rules, the numbers being edited (as text) and the "Guardar cambios" button. */
export function RuleSection({ section, rules, onToggle, onSave }: Props) {
  const { t } = useTranslation();
  const headingId = useId();
  const ids = rulesOfSection(section);
  const saved = (id: AlertRuleId, key: string) =>
    String(rules.find((r) => r.id === id)?.params[key]);
  const [texts, setTexts] = useState<Texts>(() =>
    Object.fromEntries(
      ids.map((id) => [id, Object.fromEntries(fieldsOfRule(id).map((k) => [k, saved(id, k)]))]),
    ),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);

  const changed = (id: AlertRuleId) =>
    fieldsOfRule(id).filter((k) => texts[id]?.[k] !== saved(id, k));
  const dirty = ids.some((id) => changed(id).length > 0);

  function setError(id: string, key: string, error: LimitError | null) {
    setErrors((all) => ({ ...all, [id]: { ...all[id], [key]: error } }));
  }

  async function save() {
    setFailed(false);
    const bad: Errors = {};
    for (const id of ids) {
      for (const key of changed(id)) {
        const error = checkNumber(key, texts[id]?.[key] ?? '');
        if (error) bad[id] = { ...bad[id], [key]: error };
      }
    }
    setErrors(bad);
    if (Object.keys(bad).length > 0) return;
    const updates = ids
      .filter((id) => changed(id).length > 0)
      .map((id) => ({
        id,
        enabled: rules.find((r) => r.id === id)?.enabled ?? true,
        params: Object.fromEntries(changed(id).map((k) => [k, Number(texts[id]?.[k])])),
      }));
    const result = await onSave(updates);
    if (result.ok) return;
    const { rule, field } = result.invalid ?? {};
    const limits = field ? limitsOf(field) : null;
    if (rule && field && limits) setError(rule, field, limits);
    else setFailed(true);
  }

  return (
    <section className="set-section" aria-labelledby={headingId}>
      <h2 className="chart-title" id={headingId}>
        {t(`alerts.sections.${section}.title`)}
      </h2>
      <p>{t(`alerts.sections.${section}.text`)}</p>
      <div className="card set-list">
        {ids.map((id) => (
          <RuleRow
            key={id}
            id={id}
            enabled={rules.find((r) => r.id === id)?.enabled ?? false}
            values={texts[id] ?? {}}
            errors={errors[id] ?? {}}
            onToggle={(on) => {
              onToggle(id, on);
            }}
            onChange={(key, text) => {
              setTexts((all) => ({ ...all, [id]: { ...all[id], [key]: text } }));
              setError(id, key, null);
            }}
            onBlur={(key) => {
              setError(id, key, checkNumber(key, texts[id]?.[key] ?? ''));
            }}
          />
        ))}
        <div className="set-foot">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!dirty}
            onClick={() => void save()}
          >
            {t('alerts.save')}
          </button>
          {failed ? (
            <span className="field-error" role="alert">
              {t('alerts.saveFailed')}
            </span>
          ) : (
            <span className="meta">{t('alerts.saveHint')}</span>
          )}
        </div>
      </div>
    </section>
  );
}
