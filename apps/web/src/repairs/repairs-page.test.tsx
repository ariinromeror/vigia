import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { callsTo, mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { NO_SCORE, PROPOSAL_ID, SCORE, proposal, repair } from './repairs-fixture.ts';
import { RepairsPage } from './repairs-page.tsx';

const URLS = {
  score: 'GET /api/repairs/scoreboard',
  waiting: 'GET /api/repairs/proposals?status=waiting',
  todo: 'GET /api/repairs?section=to-repair',
  history: 'GET /api/repairs?section=history',
  approve: `POST /api/repairs/proposals/${PROPOSAL_ID}/approve`,
  reject: `POST /api/repairs/proposals/${PROPOSAL_ID}/reject`,
};
const items = (list: unknown[]) => () => ({ status: 200, body: { items: list } });

interface Data { score?: unknown; waiting?: unknown[]; todo?: unknown[]; history?: unknown[] }
function routes(d: Data = {}, extra: MockRoutes = {}): MockRoutes {
  return {
    [URLS.score]: () => ({ status: 200, body: d.score ?? NO_SCORE }),
    [URLS.waiting]: items(d.waiting ?? []),
    [URLS.todo]: items(d.todo ?? []),
    [URLS.history]: items(d.history ?? []),
    ...extra,
  };
}
function renderPage(r: MockRoutes) {
  const fetchMock = mockApi(r);
  render(
    <MemoryRouter>
      <RepairsPage />
    </MemoryRouter>,
  );
  return fetchMock;
}

describe('RepairsPage', () => {
  it('has «Revisión a fondo» in the header even while it loads', () => {
    renderPage(routes());
    expect(screen.getByRole('link', { name: 'Revisión a fondo' })).toBeInTheDocument();
  });

  it('without data says there are no repairs yet and each part has its own empty text', async () => {
    renderPage(routes());
    expect(await screen.findAllByText('Aún no hay reparaciones')).toHaveLength(2);
    expect(screen.getByText('Nada espera tu sí')).toBeInTheDocument();
    expect(screen.getByText('Nada para reparar')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Reparador', level: 1 })).toBeInTheDocument();
  });

  it('shows the three numbers of the last 30 days', async () => {
    renderPage(routes({ score: SCORE }));
    const card = await screen.findByRole('region', { name: 'Últimos 30 días' });
    expect(within(card).getByText('Encontrados').nextElementSibling).toHaveTextContent('7');
    expect(within(card).getByText('Reparados').nextElementSibling).toHaveTextContent('4');
    expect(within(card).getByText('Tiempo medio').nextElementSibling).toHaveTextContent('2 h 10 min');
    expect(within(card).queryByText('Aún no hay reparaciones')).toBeNull();
  });

  it('a proposal that expired does not offer Aprobar', async () => {
    renderPage(routes({ waiting: [proposal({ expiresAt: new Date(Date.now() - 60_000).toISOString() })] }));
    expect(await screen.findByText('Caducó')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aprobar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Descartar' })).toBeInTheDocument();
  });

  it('a live proposal shows what, why and when it expires', async () => {
    renderPage(routes({ waiting: [proposal()] }));
    expect(await screen.findByRole('heading', { name: 'Reiniciar nube' })).toBeInTheDocument();
    expect(screen.getByText('Caduca en 23 h')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Memoria alta en nube' })).toHaveAttribute('href', '/problems/22222222-2222-4222-8222-222222222222');
    expect(screen.getByRole('button', { name: 'Aprobar' })).toBeInTheDocument();
  });

  it('free-space shows how much it would free', async () => {
    const p = proposal({ kind: 'free-space', app: null, preview: { bytes: 6.8 * 1024 ** 3, images: 41 } });
    renderPage(routes({ waiting: [p] }));
    expect(await screen.findByText('Liberaría hasta 6,8 GB (41 imágenes)')).toBeInTheDocument();
  });

  it('approving sends the code and reads the list again', async () => {
    const user = userEvent.setup();
    const fetchMock = renderPage(routes({ waiting: [proposal()] }, { [URLS.approve]: () => ({ status: 200, body: { status: 'done' } }) }));
    await user.click(await screen.findByRole('button', { name: 'Aprobar' }));
    await user.type(screen.getByLabelText('Código de 6 cifras'), '123456');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Aprobar y reiniciar nube' }));
    await waitFor(() => { expect(screen.queryByRole('dialog')).toBeNull(); });
    expect(JSON.parse(callsTo(fetchMock, URLS.approve)[0]?.[1]?.body as string)).toEqual({ code: '123456' });
    await waitFor(() => { expect(callsTo(fetchMock, URLS.score).length).toBeGreaterThan(1); });
  });

  it('a proposal that someone else took says so, without blaming', async () => {
    const user = userEvent.setup();
    renderPage(routes({ waiting: [proposal()] }, { [URLS.approve]: () => ({ status: 409, body: { error: 'REPAIR_PROPOSAL_TAKEN' } }) }));
    await user.click(await screen.findByRole('button', { name: 'Aprobar' }));
    await user.type(screen.getByLabelText('Código de 6 cifras'), '123456');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Aprobar y reiniciar nube' }));
    expect(await screen.findByText('Ya se está haciendo. Mira la lista en un momento.')).toBeInTheDocument();
  });

  it('Descartar calls reject and reads the list again', async () => {
    const user = userEvent.setup();
    const fetchMock = renderPage(routes({ waiting: [proposal()] }, { [URLS.reject]: () => ({ status: 200, body: { status: 'rejected' } }) }));
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));
    await waitFor(() => { expect(callsTo(fetchMock, URLS.reject)).toHaveLength(1); });
    await waitFor(() => { expect(callsTo(fetchMock, URLS.waiting).length).toBeGreaterThan(1); });
  });

  it('lists what is left to repair, with its state and the last note', async () => {
    renderPage(routes({ todo: [repair({ state: 'in-progress', problemTitle: 'Error al subir', app: 'fotos', lastNote: 'mirando los registros' })] }));
    const link = await screen.findByRole('link', { name: /Error al subir/ });
    expect(within(link).getByText('En curso')).toBeInTheDocument();
    expect(within(link).getByText('Claude: mirando los registros')).toBeInTheDocument();
  });

  it('the history says how each repair ended', async () => {
    renderPage(routes({ history: [
      repair({ problemTitle: 'A' }),
      repair({ problemTitle: 'B', state: 'failed', failReason: 'came-back' }),
      repair({ problemTitle: 'C', state: 'failed', failReason: 'timeout' }),
      repair({ problemTitle: 'D', state: 'watching', closedAt: null, appliedAt: new Date(Date.now() - 86_400_000).toISOString() }),
    ] }));
    const table = await screen.findByRole('table', { name: 'Lista del historial' });
    expect(within(table).getByText('Reparada')).toBeInTheDocument();
    expect(within(table).getByText('Volvió')).toBeInTheDocument();
    expect(within(table).getByText('Falló: tardó demasiado')).toBeInTheDocument();
    expect(within(table).getByText('Vigilando')).toBeInTheDocument();
    expect(within(table).getByText('Quedan 6 días')).toBeInTheDocument();
  });

  it('a load error offers Reintentar and works after it', async () => {
    const user = userEvent.setup();
    let fail = true;
    renderPage(routes({}, { [URLS.score]: () => (fail ? { status: 500, body: { error: 'X' } } : { status: 200, body: NO_SCORE }) }));
    expect(await screen.findByText('No se pudo cargar el Reparador')).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Nada espera tu sí')).toBeInTheDocument();
  });
});
