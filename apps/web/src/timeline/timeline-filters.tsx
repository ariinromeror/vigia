import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterField } from '../filters/filter-field.tsx';
import { Icon } from '../icons/icon.tsx';
import {
  DEFAULT_DAYS,
  groupOf,
  KIND_GROUPS,
  RANGE_DAYS,
  type RangeDays,
} from './timeline-kinds.ts';
import type { TimelineFilters as Filters } from './use-timeline.ts';

interface Props {
  filters: Filters;
  apps: string[];
  onChange: (patch: Partial<Filters>) => void;
  onClearAll: () => void;
}

const asRange = (value: string): RangeDays =>
  RANGE_DAYS.find((days) => String(days) === value) ?? DEFAULT_DAYS;

/** Search box, the Type / App / Date selects and the chips of the active filters. */
export function TimelineFilters({ filters, apps, onChange, onClearAll }: Props) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(filters.q ?? '');
  const appOptions = filters.app && !apps.includes(filters.app) ? [...apps, filters.app] : apps;
  const group = groupOf(filters.kinds);
  const days = filters.days ?? DEFAULT_DAYS;
  const chips: { key: string; label: string; value: string; clear: Partial<Filters> }[] = [];
  if (filters.q)
    chips.push({
      key: 'text',
      label: t('timeline.filters.text'),
      value: filters.q,
      clear: { q: '' },
    });
  if (filters.app)
    chips.push({
      key: 'app',
      label: t('timeline.filters.app'),
      value: filters.app,
      clear: { app: '' },
    });
  if (group)
    chips.push({
      key: 'kind',
      label: t('timeline.filters.kind'),
      value: t(`timeline.kindFilter.${group.id}`),
      clear: { kinds: [] },
    });
  if (days !== DEFAULT_DAYS)
    chips.push({
      key: 'date',
      label: t('timeline.filters.date'),
      value: t(`timeline.range.${String(days)}`),
      clear: { days: DEFAULT_DAYS },
    });
  const applySearch = () => {
    const q = draft.trim();
    if (q !== (filters.q ?? '')) onChange({ q });
  };
  return (
    <div className="section">
      <div className="toolbar">
        <label className="search">
          <span className="search-label">{t('timeline.search.label')}</span>
          <input
            className="input"
            type="search"
            placeholder={t('timeline.search.placeholder')}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') applySearch();
            }}
            onBlur={applySearch}
          />
        </label>
        <FilterField label={t('timeline.filters.kind')}>
          <select
            className="input filter-select"
            value={group?.id ?? ''}
            onChange={(event) => {
              onChange({
                kinds: KIND_GROUPS.find((g) => g.id === event.target.value)?.kinds ?? [],
              });
            }}
          >
            <option value="">{t('timeline.filters.all')}</option>
            {KIND_GROUPS.map((g) => (
              <option key={g.id} value={g.id}>
                {t(`timeline.kindFilter.${g.id}`)}
              </option>
            ))}
          </select>
        </FilterField>
        {appOptions.length > 0 && (
          <FilterField label={t('timeline.filters.app')}>
            <select
              className="input filter-select"
              value={filters.app ?? ''}
              onChange={(event) => {
                onChange({ app: event.target.value });
              }}
            >
              <option value="">{t('timeline.filters.allApps')}</option>
              {appOptions.map((app) => (
                <option key={app} value={app}>
                  {app}
                </option>
              ))}
            </select>
          </FilterField>
        )}
        <FilterField label={t('timeline.filters.date')}>
          <select
            className="input filter-select"
            value={String(days)}
            onChange={(event) => {
              onChange({ days: asRange(event.target.value) });
            }}
          >
            {RANGE_DAYS.map((range) => (
              <option key={range} value={range}>
                {t(`timeline.range.${String(range)}`)}
              </option>
            ))}
          </select>
        </FilterField>
      </div>
      {chips.length > 0 && (
        <div className="chips">
          <span className="chips-label">{t('timeline.filters.active')}</span>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="chip"
              onClick={() => {
                if (chip.key === 'text') setDraft('');
                onChange(chip.clear);
              }}
            >
              <span className="chip-key">{chip.label}:</span> {chip.value}
              <Icon name="x" />
              <span className="sr-only">{t('timeline.filters.remove')}</span>
            </button>
          ))}
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              setDraft('');
              onClearAll();
            }}
          >
            {t('timeline.filters.clearAll')}
          </button>
        </div>
      )}
    </div>
  );
}
