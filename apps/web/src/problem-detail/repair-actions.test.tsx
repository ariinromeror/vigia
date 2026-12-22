import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { repairLink } from '@vigia/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getNetwork, setNetwork } from '../api/network.ts';
import { callsTo, mockApi, type MockRoutes } from '../test/fetch-mock.ts';
import { repair } from '../repairs/repairs-fixture.ts';
import { RepairActions } from './repair-actions.tsx';

const ID = '11111111-1111-4111-8111-111111111111';
const GET = `GET /api/problems/${ID}/repair`;
const POST = `POST /api/problems/${ID}/repair`;
const REPO = 'someone/my-shop';
const COMMAND = `/reparar problema ${ID}`;

function touch(on: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: on && query.includes('coarse'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
function show(routes: MockRoutes, status: 'open' | 'resolved' | 'ignored' = 'open') {
  const fetchMock = mockApi(routes);
  render(
    <MemoryRouter>
      <RepairActions problemId={ID} status={status} />
    </MemoryRouter>,
  );
  return fetchMock;
}
const bare: MockRoutes = { [GET]: () => ({ status: 200, body: { repair: null, repo: REPO } }) };
const original = getNetwork();

beforeEach(() => {
  touch(false);
});
afterEach(() => {
  setNetwork(original);
});

describe('RepairActions on a computer', () => {
  it('shows the three buttons, the link carries only the problem number and the repo of the card', async () => {
    show(bare);
    const fix = await screen.findByRole('link', { name: 'Reparar con Claude' });
    expect(fix).toHaveAttribute('href', repairLink({ problemId: ID }, REPO));
    expect(new URL(fix.getAttribute('href') ?? '').searchParams.get('q')).toBe(COMMAND);
    expect(screen.getByRole('button', { name: 'Copiar texto' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dejar para reparar' })).toBeInTheDocument();
  });

  it('copying puts the command on the clipboard and says «Copiado» in a live region', async () => {
    const user = userEvent.setup();
    show(bare);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await user.click(await screen.findByRole('button', { name: 'Copiar texto' }));
    expect(writeText).toHaveBeenCalledWith(COMMAND);
    expect(await screen.findByText('Copiado')).toBeInTheDocument();
    expect(screen.getByText('Copiado').closest('[aria-live]')).not.toBeNull();
  });

  it('leaving it for repair calls POST and turns the buttons into «En Reparador: Para reparar»', async () => {
    const user = userEvent.setup();
    const fetchMock = show({ ...bare, [POST]: () => ({ status: 201, body: repair({ state: 'to-repair', problemId: ID }) }) });
    await user.click(await screen.findByRole('button', { name: 'Dejar para reparar' }));
    expect(await screen.findByText('En Reparador: Para reparar')).toBeInTheDocument();
    expect(callsTo(fetchMock, POST)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Dejar para reparar' })).toBeNull();
  });

  it('says it when leaving for repair fails, and keeps the buttons', async () => {
    const user = userEvent.setup();
    show({ ...bare, [POST]: () => ({ status: 500, body: { error: 'INTERNAL' } }) });
    await user.click(await screen.findByRole('button', { name: 'Dejar para reparar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo dejar para reparar');
    expect(screen.getByRole('button', { name: 'Dejar para reparar' })).toBeInTheDocument();
  });
});

describe('RepairActions with a repair already in the list', () => {
  it('shows its state with a link to the Reparador, and «Reparar con Claude» stays to take it up again', async () => {
    show({ [GET]: () => ({ status: 200, body: { repair: repair({ state: 'in-progress', problemId: ID }), repo: REPO } }) });
    expect(await screen.findByText('En Reparador: En curso')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Abrir Reparador/ })).toHaveAttribute('href', '/repairs');
    expect(screen.getByRole('link', { name: 'Reparar con Claude' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar texto' })).toBeInTheDocument();
  });

  it('names the other states in words', async () => {
    show({ [GET]: () => ({ status: 200, body: { repair: repair({ state: 'waiting', problemId: ID }), repo: REPO } }) });
    expect(await screen.findByText('En Reparador: Esperando tu sí')).toBeInTheDocument();
  });
});

describe('RepairActions on a touch screen', () => {
  it('«Dejar para reparar» is the main button, «Copiar texto» stays in view and Claude is not offered', async () => {
    touch(true);
    show(bare);
    const leave = await screen.findByRole('button', { name: 'Dejar para reparar' });
    expect(leave).toHaveClass('btn-primary');
    expect(screen.getByRole('button', { name: 'Copiar texto' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Reparar con Claude' })).toBeNull();
  });
});

describe('RepairActions when the app has no repository', () => {
  it('says Claude can analyse but not change code, and the link opens the Vigía repo', async () => {
    show({ [GET]: () => ({ status: 200, body: { repair: null, repo: null } }) });
    expect(await screen.findByText(/no tiene repositorio/)).toBeInTheDocument();
    const href = screen.getByRole('link', { name: 'Reparar con Claude' }).getAttribute('href') ?? '';
    expect(new URL(href).searchParams.get('repo')).toBe('ariinromeror/vigia');
  });

  it('does not say it when the app has one', async () => {
    show(bare);
    await screen.findByRole('link', { name: 'Reparar con Claude' });
    expect(screen.queryByText(/no tiene repositorio/)).toBeNull();
  });
});

describe('RepairActions on a closed problem', () => {
  it.each(['resolved', 'ignored'] as const)('shows nothing and asks nothing when it is %s', (status) => {
    const fetchMock = show(bare, status);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('RepairActions when the state cannot be read', () => {
  it('keeps only «Copiar texto» in view, so nothing wrong is offered', async () => {
    show({ [GET]: () => ({ status: 500, body: { error: 'INTERNAL' } }) });
    expect(await screen.findByRole('button', { name: 'Copiar texto' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Reparar con Claude' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Dejar para reparar' })).toBeNull();
  });
});

describe('RepairActions in the demo', () => {
  beforeEach(() => {
    setNetwork({ ...original, demo: true });
  });

  it('opens nothing and copies nothing: it says so', async () => {
    const user = userEvent.setup();
    show(bare);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const fix = await screen.findByRole('link', { name: 'Reparar con Claude' });
    expect(fix).toHaveAttribute('href', '#');
    await user.click(fix);
    expect(await screen.findByText('En la demo no se abre nada')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copiar texto' }));
    expect(writeText).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.getByText('En la demo no se abre nada')).toBeInTheDocument();
    });
  });
});
