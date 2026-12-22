import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { VisitRecap } from '@vigia/shared';
import { i18n } from '../i18n/index.ts';
import { VisitContext } from '../visit/visit-context.ts';
import { AwayCard } from './away-card.tsx';

const RECAP: VisitRecap = {
  from: '2026-12-19T01:00:00.000Z',
  to: '2026-12-19T09:00:00.000Z',
  downs: 0,
  outages: 0,
  problems: 0,
  backupsOk: 0,
  backupsLocal: 0,
  backupsFailed: 0,
  repaired: 0,
  cameBack: 0,
};

function renderCard(recap: VisitRecap | null) {
  return render(
    <VisitContext value={recap}>
      <MemoryRouter>
        <AwayCard />
      </MemoryRouter>
    </VisitContext>,
  );
}

describe('AwayCard', () => {
  it('nothing shows without a gap', () => {
    const { container } = renderCard(null);
    expect(container).toBeEmptyDOMElement();
  });

  it('a calm night says so and counts the backup', () => {
    renderCard({ ...RECAP, backupsOk: 1 });
    expect(screen.getByRole('heading', { name: 'Mientras no estabas' })).toBeInTheDocument();
    expect(screen.getByText('Todo tranquilo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '1 copia hecha' })).toHaveAttribute('href', '/backups');
  });

  it('a failed backup is never a calm night', () => {
    renderCard({ ...RECAP, backupsFailed: 1 });
    expect(screen.queryByText('Todo tranquilo')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '1 copia fallida' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /caída|problema|corte/ })).not.toBeInTheDocument();
  });

  it('a backup only on the server is never a calm night either', () => {
    renderCard({ ...RECAP, backupsLocal: 2 });
    expect(screen.queryByText('Todo tranquilo')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '2 copias solo en el servidor' })).toBeInTheDocument();
  });

  it('a repaired problem goes with a calm night, like a backup done', () => {
    renderCard({ ...RECAP, repaired: 1 });
    expect(screen.getByText('Todo tranquilo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '1 reparada' })).toHaveAttribute('href', '/repairs');
  });

  it('a repair that came back is never a calm night', () => {
    renderCard({ ...RECAP, repaired: 2, cameBack: 1 });
    expect(screen.queryByText('Todo tranquilo')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '2 reparadas · 1 volvió' })).toBeInTheDocument();
  });

  it('the repair words read well in English too', async () => {
    await i18n.changeLanguage('en');
    renderCard({ ...RECAP, repaired: 1, cameBack: 2 });
    expect(screen.getByRole('link', { name: '1 repaired · 2 came back' })).toBeInTheDocument();
  });

  it('zeros are left out and the parts are joined with a dot', () => {
    renderCard({ ...RECAP, downs: 2, problems: 3, backupsOk: 1 });
    const line = screen.getByRole('link', { name: '2 caídas · 3 problemas' });
    expect(line).toHaveAttribute('href', '/timeline');
    expect(screen.queryByText(/corte/)).not.toBeInTheDocument();
    expect(screen.queryByText('Todo tranquilo')).not.toBeInTheDocument();
  });

  it('shows the three parts of a bad night in one line', () => {
    renderCard({ ...RECAP, downs: 2, outages: 1, problems: 3, backupsOk: 1 });
    expect(screen.getByRole('link', { name: '2 caídas · 1 corte · 3 problemas' })).toBeInTheDocument();
  });

  it('one and many read well in both languages', async () => {
    const { unmount } = renderCard({ ...RECAP, downs: 1, outages: 1, problems: 1, backupsOk: 1 });
    expect(screen.getByRole('link', { name: '1 caída · 1 corte · 1 problema' })).toBeInTheDocument();
    unmount();
    await i18n.changeLanguage('en');
    renderCard({ ...RECAP, downs: 1, outages: 2, problems: 1, backupsOk: 2 });
    expect(screen.getByRole('heading', { name: 'While you were away' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '1 crash · 2 outages · 1 problem' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '2 backups done' })).toBeInTheDocument();
  });
});
