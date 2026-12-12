import { useTranslation } from 'react-i18next';
import type { ProblemsList } from './use-problems.ts';

/** Card footer: "1–6 of 6 problems" and the Previous / Next buttons. */
export function ProblemsPager({
  list,
  onPage,
}: {
  list: ProblemsList | null;
  onPage: (page: number) => void;
}) {
  const { t } = useTranslation();
  let count = t('problems.count.loading');
  if (list) {
    const from = (list.page - 1) * list.pageSize + 1;
    count =
      list.items.length === 0
        ? t('problems.count.none', { count: list.total })
        : t('problems.count.range', {
            from,
            to: from + list.items.length - 1,
            count: list.total,
          });
  }
  return (
    <div className="card-foot">
      <span className="meta" role="status">
        {count}
      </span>
      <div className="pager">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!list || list.page <= 1}
          onClick={() => {
            if (list) onPage(list.page - 1);
          }}
        >
          {t('problems.pager.previous')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!list || list.page * list.pageSize >= list.total}
          onClick={() => {
            if (list) onPage(list.page + 1);
          }}
        >
          {t('problems.pager.next')}
        </button>
      </div>
    </div>
  );
}
