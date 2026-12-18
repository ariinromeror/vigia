import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { mockApi } from '../test/fetch-mock.ts';
import { SummaryCard } from './summary-card.tsx';

const latest = { day: '2026-12-13', text: 'Todo tranquilo.', provider: 'groq' };

function renderCard(extra: Record<string, unknown>) {
  mockApi({
    'GET /api/settings/ai': () => ({
      status: 200,
      body: { language: 'es', summary: true, latest: { ...latest, ...extra } },
    }),
  });
  render(<SummaryCard />);
}

it('shows the login counts under the summary', async () => {
  renderCard({ access: { panelOk: 3, panelFailed: 1, sshOk: 2, sshFailed: 0 } });
  expect(await screen.findByText('Todo tranquilo.')).toBeInTheDocument();
  expect(
    screen.getByText('Entradas en 24 h: panel 3 (1 fallidas) · SSH 2 (0 fallidas)'),
  ).toBeInTheDocument();
});

it('shows no login line when the summary has no counts', async () => {
  renderCard({});
  expect(await screen.findByText('Todo tranquilo.')).toBeInTheDocument();
  expect(screen.queryByText(/Entradas en 24 h/)).not.toBeInTheDocument();
});
