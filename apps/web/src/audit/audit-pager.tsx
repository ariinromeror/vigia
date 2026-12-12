import { useTranslation } from 'react-i18next';

export const AUDIT_PAGE_SIZE = 10;

interface Props {
  page: number;
  total: number;
  onPage: (page: number) => void;
}

/** Card footer: "1–10 de 46 líneas" and the Previous / Next buttons. */
export function AuditPager({ page, total, onPage }: Props) {
  const { t } = useTranslation();
  const from = (page - 1) * AUDIT_PAGE_SIZE + 1;
  const to = Math.min(page * AUDIT_PAGE_SIZE, total);
  const hasNext = page * AUDIT_PAGE_SIZE < total;
  return (
    <div className="card-foot">
      <span className="meta" role="status">
        {total === 0 ? t('audit.footer.none') : t('audit.footer.range', { from, to, total })}
      </span>
      <div className="pager" role="group" aria-label={t('audit.pager.label')}>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={page <= 1}
          onClick={() => {
            onPage(page - 1);
          }}
        >
          {t('audit.pager.previous')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!hasNext}
          onClick={() => {
            onPage(page + 1);
          }}
        >
          {t('audit.pager.next')}
        </button>
      </div>
    </div>
  );
}
