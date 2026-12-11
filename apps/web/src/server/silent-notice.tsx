import { useTranslation } from 'react-i18next';
import { Icon } from '../icons/icon.tsx';
import { formatSince } from '../status-light/reason-params.ts';
import type { HostCheck } from './use-host-check.ts';

interface Props {
  /** ISO time of the last measurement received, if known. */
  since: string | null;
  check: HostCheck;
  onCheck: () => void;
}

/** Shown when measurements stop arriving. The charts below keep showing what was saved. */
export function SilentNotice({ since, check, onCheck }: Props) {
  const { t } = useTranslation();
  if (check === 'received') {
    return (
      <p className="meta" role="status">
        {t('server.silent.received')}
      </p>
    );
  }
  const time = formatSince(since);
  return (
    <section className="card state state--error" role="alert">
      <Icon name="bad" />
      <h2 className="state-title">{t('server.silent.title')}</h2>
      <p>{time ? t('server.silent.text', { since: time }) : t('server.silent.textNosince')}</p>
      <button type="button" className="btn btn-secondary" onClick={onCheck}>
        {t('server.silent.check')}
      </button>
      {check === 'none' && (
        <p className="meta" role="status">
          {t('server.silent.stillNone')}
        </p>
      )}
    </section>
  );
}
