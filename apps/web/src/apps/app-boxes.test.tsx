import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo } from '@vigia/shared';
import { AppBoxes } from './app-boxes.tsx';
import { buildAppRows, filterAppRows } from './build-app-rows.ts';

function app(name: string, state: AppInfo['state']): AppInfo {
  return {
    name,
    image: `${name}:1`,
    state,
    health: 'none',
    manageable: true,
    restartCount: 0,
    startedAt: null,
    cpuPct: 1,
    memBytes: 10 * 1024 * 1024,
    card: { ...DEFAULT_APP_CARD, group: 'Casa' },
  };
}

it('while searching, a box keeps the status, count and usage of all its apps', () => {
  const rows = buildAppRows([app('nube', 'restarting'), app('blog', 'running')], [], {});
  render(
    <MemoryRouter>
      <AppBoxes rows={rows} shown={filterAppRows(rows, 'blog')} />
    </MemoryRouter>,
  );
  const box = screen.getByRole('region', { name: 'Casa' });
  expect([...box.querySelectorAll('.box-row-name')].map((n) => n.textContent)).toEqual(['blog']);
  expect(within(box).getByText('Atención')).toBeInTheDocument();
  expect(within(box).getByText('2 apps')).toBeInTheDocument();
  expect(within(box).getByText('20 MB · 2 % CPU')).toBeInTheDocument();
});
