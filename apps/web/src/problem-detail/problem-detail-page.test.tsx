import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { callsTo } from '../test/fetch-mock.ts';
import { detail, ID, NOTE, renderDetail } from './detail-test-kit.tsx';

it('resolve asks nothing and changes the badge', async () => {
  const { fetchMock } = renderDetail({
    [`GET /api/problems/${ID}`]: () => ({ status: 200, body: detail() }),
    [`PATCH /api/problems/${ID}`]: () => ({ status: 200, body: detail({ status: 'resolved' }) }),
  });
  expect(await screen.findByRole('heading', { name: 'Memoria alta en nube' })).toBeInTheDocument();
  expect(screen.getByText('Abierto')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Marcar como resuelto' }));
  expect(await screen.findByText('Resuelto')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();
  const [call] = callsTo(fetchMock, `PATCH /api/problems/${ID}`);
  expect(call?.[1]?.body).toBe(JSON.stringify({ status: 'resolved' }));
});

it('reopen button appears on resolved problems', async () => {
  renderDetail({
    [`GET /api/problems/${ID}`]: () => ({ status: 200, body: detail({ status: 'resolved' }) }),
  });
  expect(await screen.findByRole('button', { name: 'Volver a abrir' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Marcar como resuelto' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Ignorar' })).toBeNull();
});

it('reopened problem shows the note first', async () => {
  renderDetail({
    [`GET /api/problems/${ID}`]: () => ({
      status: 200,
      body: detail({
        reopenCount: 1,
        reopenedAt: '2030-01-02T09:58:00.000Z',
        resolvedAt: '2030-01-01T23:05:00.000Z',
        hasNote: true,
      }),
    }),
    [`GET /api/problems/${ID}/note`]: () => ({ status: 200, body: NOTE }),
  });
  expect(await screen.findByText(/Ha vuelto/)).toHaveTextContent(/Lo habías marcado como resuelto/);
  const label = await screen.findByText('Esto escribiste la última vez');
  const note = screen.getByText('Restarted nube');
  const facts = screen.getByText('Primera vez');
  expect(note.compareDocumentPosition(facts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(label.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('problem not found shows a clear message', async () => {
  renderDetail({
    [`GET /api/problems/${ID}`]: () => ({ status: 404, body: { error: 'PROBLEM_NOT_FOUND' } }),
    [`GET /api/problems/${ID}/events`]: () => ({ status: 404, body: { error: 'PROBLEM_NOT_FOUND' } }),
  });
  expect(await screen.findByText('Este problema no existe')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver todos los problemas' })).toHaveAttribute(
    'href',
    '/problems',
  );
});

it('problems-changed reloads the detail', async () => {
  let calls = 0;
  const { client } = renderDetail({
    [`GET /api/problems/${ID}`]: () => {
      calls += 1;
      return { status: 200, body: detail({ count: calls === 1 ? 2 : 7 }) };
    },
  });
  await screen.findByText('Primera vez');
  expect(screen.getByText('2', { selector: 'dd' })).toBeInTheDocument();
  act(() => {
    client.push('problems', { type: 'problems-changed' });
  });
  expect(await screen.findByText('7', { selector: 'dd' })).toBeInTheDocument();
});

it('shows the repair buttons under the header of an open problem, and none on a resolved one', async () => {
  renderDetail({
    [`GET /api/problems/${ID}`]: () => ({ status: 200, body: detail() }),
  });
  expect(await screen.findByRole('link', { name: 'Reparar con Claude' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Dejar para reparar' })).toBeInTheDocument();
});

it('has no repair buttons when the problem is resolved', async () => {
  renderDetail({
    [`GET /api/problems/${ID}`]: () => ({ status: 200, body: detail({ status: 'resolved' }) }),
  });
  await screen.findByRole('button', { name: 'Volver a abrir' });
  expect(screen.queryByRole('link', { name: 'Reparar con Claude' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Copiar texto' })).toBeNull();
});
