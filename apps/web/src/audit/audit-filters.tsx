import { useTranslation } from 'react-i18next';
import { AuditKind, AuditRange, type AuditQuery } from '@vigia/shared';
import { FilterField } from '../filters/filter-field.tsx';
import { Icon } from '../icons/icon.tsx';

export const DEFAULT_RANGE: AuditRange = '7d';

interface Props {
  query: AuditQuery;
  onChange: (patch: { kind?: AuditKind | undefined; range?: AuditRange }) => void;
  onClearAll: () => void;
}

/** The Type and Date selects, plus one chip per active filter. Only the date has a default (last 7 days). */
export function AuditFilters({ query, onChange, onClearAll }: Props) {
  const { t } = useTranslation();
  const chips: {
    key: string;
    label: string;
    value: string;
    clear: Parameters<Props['onChange']>[0];
  }[] = [];
  if (query.kind)
    chips.push({
      key: 'kind',
      label: t('audit.filters.kind'),
      value: t(`audit.kind.${query.kind}`),
      clear: { kind: undefined },
    });
  if (query.range !== DEFAULT_RANGE)
    chips.push({
      key: 'date',
      label: t('audit.filters.date'),
      value: t(`audit.range.${query.range}`),
      clear: { range: DEFAULT_RANGE },
    });
  return (
    <div className="section">
      <div className="toolbar">
        <FilterField label={t('audit.filters.kind')}>
          <select
            className="input filter-select"
            value={query.kind ?? ''}
            onChange={(event) => {
              onChange({ kind: AuditKind.safeParse(event.target.value).data });
            }}
          >
            <option value="">{t('audit.filters.all')}</option>
            {AuditKind.options.map((kind) => (
              <option key={kind} value={kind}>
                {t(`audit.kind.${kind}`)}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label={t('audit.filters.date')}>
          <select
            className="input filter-select"
            value={query.range}
            onChange={(event) => {
              onChange({ range: AuditRange.safeParse(event.target.value).data ?? DEFAULT_RANGE });
            }}
          >
            {AuditRange.options.map((range) => (
              <option key={range} value={range}>
                {t(`audit.range.${range}`)}
              </option>
            ))}
          </select>
        </FilterField>
      </div>
      {chips.length > 0 && (
        <div className="chips">
          <span className="chips-label">{t('audit.filters.active')}</span>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="chip"
              onClick={() => {
                onChange(chip.clear);
              }}
            >
              <span className="chip-key">{chip.label}:</span> {chip.value}
              <Icon name="x" />
              <span className="sr-only">{t('audit.filters.remove')}</span>
            </button>
          ))}
          <button type="button" className="btn btn-quiet" onClick={onClearAll}>
            {t('audit.filters.clearAll')}
          </button>
        </div>
      )}
    </div>
  );
}
