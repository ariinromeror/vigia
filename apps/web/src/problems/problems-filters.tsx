import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EventSource, ProblemStatus } from '@vigia/shared';
import { FilterField } from '../filters/filter-field.tsx';
import { Icon } from '../icons/icon.tsx';
import type { ProblemFilters } from './use-problems.ts';

interface Props {
  filters: ProblemFilters;
  apps: string[];
  onChange: (patch: ProblemFilters) => void;
  onClearAll: () => void;
}

/** Search box, the Status / Source / App selects and the chips of the active filters. */
export function ProblemsFilters({ filters, apps, onChange, onClearAll }: Props) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(filters.q ?? '');
  const appOptions = filters.app && !apps.includes(filters.app) ? [...apps, filters.app] : apps;
  const chips: { key: string; label: string; value: string; clear: ProblemFilters }[] = [];
  if (filters.q)
    chips.push({
      key: 'text',
      label: t('problems.filters.text'),
      value: filters.q,
      clear: { q: '' },
    });
  if (filters.app)
    chips.push({
      key: 'app',
      label: t('problems.filters.app'),
      value: filters.app,
      clear: { app: '' },
    });
  if (filters.source)
    chips.push({
      key: 'source',
      label: t('problems.filters.source'),
      value: t(`problems.source.${filters.source}`),
      clear: { source: undefined },
    });
  if (filters.status)
    chips.push({
      key: 'status',
      label: t('problems.filters.status'),
      value: t(`problems.statusFilter.${filters.status}`),
      clear: { status: undefined },
    });
  const applySearch = () => {
    const q = draft.trim();
    if (q !== (filters.q ?? '')) onChange({ q });
  };
  return (
    <div className="section">
      <div className="toolbar">
        <label className="search">
          <span className="search-label">{t('problems.search.label')}</span>
          <input
            className="input"
            type="search"
            placeholder={t('problems.search.placeholder')}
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
        <FilterField label={t('problems.filters.status')}>
          <select
            className="input filter-select"
            value={filters.status ?? ''}
            onChange={(event) => {
              onChange({ status: ProblemStatus.safeParse(event.target.value).data });
            }}
          >
            <option value="">{t('problems.filters.all')}</option>
            {ProblemStatus.options.map((status) => (
              <option key={status} value={status}>
                {t(`problems.statusFilter.${status}`)}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label={t('problems.filters.source')}>
          <select
            className="input filter-select"
            value={filters.source ?? ''}
            onChange={(event) => {
              onChange({ source: EventSource.safeParse(event.target.value).data });
            }}
          >
            <option value="">{t('problems.filters.all')}</option>
            {EventSource.options.map((source) => (
              <option key={source} value={source}>
                {t(`problems.source.${source}`)}
              </option>
            ))}
          </select>
        </FilterField>
        {appOptions.length > 0 && (
          <FilterField label={t('problems.filters.app')}>
            <select
              className="input filter-select"
              value={filters.app ?? ''}
              onChange={(event) => {
                onChange({ app: event.target.value });
              }}
            >
              <option value="">{t('problems.filters.allApps')}</option>
              {appOptions.map((app) => (
                <option key={app} value={app}>
                  {app}
                </option>
              ))}
            </select>
          </FilterField>
        )}
      </div>
      {chips.length > 0 && (
        <div className="chips">
          <span className="chips-label">{t('problems.filters.active')}</span>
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
              <span className="sr-only">{t('problems.filters.remove')}</span>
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
            {t('problems.filters.clearAll')}
          </button>
        </div>
      )}
    </div>
  );
}
