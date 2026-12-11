import type { ReactNode } from 'react';

interface Props {
  id: string;
  title: string;
  /** The "Ahora X" line; omitted when there is no live reading. */
  now: string | null;
  children: ReactNode;
}

/** A chart card: title, "Ahora X" and the chart itself. */
export function ChartCard({ id, title, now, children }: Props) {
  return (
    <section className="card chart" aria-labelledby={id}>
      <div className="chart-head">
        <h2 className="chart-title" id={id}>
          {title}
        </h2>
        {now !== null && <p className="chart-now">{now}</p>}
      </div>
      {children}
    </section>
  );
}
