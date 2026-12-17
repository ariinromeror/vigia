import { AppBoxCard } from './app-box.tsx';
import { buildAppBoxes } from './build-app-boxes.ts';
import type { AppRow } from './build-app-rows.ts';

/**
 * The apps, one card per box, one under another. A search hides rows and empty boxes, but a box
 * keeps describing all its apps.
 */
export function AppBoxes({ rows, shown }: { rows: AppRow[]; shown: AppRow[] }) {
  const visible = new Set(shown);
  return (
    <div className="boxes">
      {buildAppBoxes(rows).map((box) => {
        const matching = box.rows.filter((row) => visible.has(row));
        return matching.length === 0 ? null : (
          <AppBoxCard key={box.id} box={box} shown={matching} />
        );
      })}
    </div>
  );
}
