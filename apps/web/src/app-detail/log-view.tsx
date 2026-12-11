import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import { useLogLines, type KeptLine } from './use-log-lines.ts';

function LogRow({ line, language }: { line: KeptLine; language: string }) {
  const { t } = useTranslation();
  const date = new Date(line.at);
  const time = Number.isNaN(date.getTime())
    ? line.at
    : new Intl.DateTimeFormat(language, { timeStyle: 'medium' }).format(date);
  return (
    <li className="log-line">
      <span className="log-time">{time}</span>
      {line.stream === 'stderr' ? (
        <span className="log-level log-level--bad">
          <Icon name="bad" small />
          {t('appDetail.logs.error')}
        </span>
      ) : (
        <span className="log-level" />
      )}
      <span className="log-msg">{line.text}</span>
    </li>
  );
}

/** Live logs of one container: text filter, pause, last 1000 lines. Not announced by screen readers. */
export function LogView({ name }: { name: string }) {
  const { t, i18n } = useTranslation();
  const live = useLogLines(name);
  const [query, setQuery] = useState('');
  const [frozen, setFrozen] = useState<KeptLine[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const lines = frozen ?? live;
  const needle = query.trim().toLowerCase();
  const shown = needle === '' ? lines : lines.filter((l) => l.text.toLowerCase().includes(needle));

  useEffect(() => {
    if (box.current && frozen === null) box.current.scrollTop = box.current.scrollHeight;
  }, [live, frozen]);

  return (
    <section className="card card--flush" aria-labelledby="h-logs">
      <div className="card-head">
        <h2 className="chart-title" id="h-logs">
          {t('appDetail.logs.title')}
        </h2>
      </div>
      <div className="toolbar logs-toolbar">
        <label className="search">
          <span className="search-label">{t('appDetail.logs.filter')}</span>
          <input
            className="input"
            type="search"
            placeholder={t('appDetail.logs.filter')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </label>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setFrozen(frozen === null ? live : null);
          }}
        >
          <Icon name={frozen === null ? 'pause' : 'refresh'} />
          {frozen === null ? t('appDetail.logs.pause') : t('appDetail.logs.follow')}
        </button>
      </div>
      <div
        ref={box}
        className="logs"
        role="region"
        aria-live="off"
        aria-label={t('appDetail.logs.title')}
        tabIndex={0}
      >
        {shown.length === 0 ? (
          <p className="logs-empty muted">
            {lines.length === 0 ? t('appDetail.logs.none') : t('appDetail.logs.noMatch')}
          </p>
        ) : (
          <ol className="logs-list">
            {shown.map((line) => (
              <LogRow key={line.id} line={line} language={i18n.language} />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
