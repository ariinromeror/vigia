import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from '../icons/icon.tsx';
import { BoxRow } from './box-row.tsx';
import type { AppBox } from './build-app-boxes.ts';
import type { AppRow, Tone } from './build-app-rows.ts';
import { formatMemory } from './format-memory.ts';
import { StatusBadge } from './status-badge.tsx';

const TONE_ICON: Record<Tone, IconName> = {
  bad: 'bad',
  warn: 'warn',
  ok: 'ok',
  info: 'pause',
  none: 'stop',
};

function BoxStatus({ box }: { box: AppBox }) {
  const { t } = useTranslation();
  // A web nobody has checked yet is not "stopped".
  if (box.key.type === 'webs' && box.tone === 'none') {
    return <StatusBadge tone="none" icon="info" label={t('apps.renderStatus.unknown')} />;
  }
  const label = t(`apps.box.status.${box.tone}`);
  return <StatusBadge tone={box.tone} icon={TONE_ICON[box.tone]} label={label} />;
}

/** Memory and processor of the whole box; only what is known is shown. */
function BoxSpend({ box }: { box: AppBox }) {
  const { t, i18n } = useTranslation();
  if (box.memBytes === null) return <span className="box-spend">{t('apps.box.noSpend')}</span>;
  const memory = formatMemory(box.memBytes, i18n.language);
  const text =
    box.cpuPct === null
      ? memory
      : t('apps.box.spend', { memory, cpu: Math.round(box.cpuPct) });
  return <span className="box-spend">{text}</span>;
}

/** A card with the apps of one group, its worst status and what they spend together. */
export function AppBoxCard({ box, shown }: { box: AppBox; shown: AppRow[] }) {
  const { t } = useTranslation();
  const titleId = useId();
  const title = box.key.type === 'group' ? box.key.name : t(`apps.box.${box.key.type}`);
  const bordered = box.tone === 'bad' || box.tone === 'warn';
  return (
    <section
      className={bordered ? `card card--flush box box--${box.tone}` : 'card card--flush box'}
      aria-labelledby={titleId}
    >
      <header className="box-head">
        <Icon name={box.icon} />
        <h2 id={titleId}>{title}</h2>
        <BoxStatus box={box} />
        <div className="box-meta">
          <span>{t('apps.box.count', { count: box.rows.length })}</span>
          {box.key.type !== 'webs' && <BoxSpend box={box} />}
        </div>
      </header>
      <ul className="box-rows">
        {shown.map((row) => (
          <BoxRow key={`${row.linkName}:${row.name}`} row={row} />
        ))}
      </ul>
    </section>
  );
}
