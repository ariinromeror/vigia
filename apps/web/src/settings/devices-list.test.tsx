import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { callsTo } from '../test/fetch-mock.ts';
import { freezeNow, PHONE, renderSettings } from './settings-test-helpers.tsx';

vi.mock('../pwa/use-push.ts', () => ({ usePush: () => ({ status: 'on', refresh: vi.fn() }) }));

freezeNow();

const OLD_PHONE = { ...PHONE, id: 'p2', label: 'Android viejo', createdAt: new Date(2026, 9, 2, 9, 0).toISOString() };

/** Two phones; the list the server returns shrinks when the first one is removed. */
function twoPhones(deleteStatus = 204) {
  let items = [PHONE, OLD_PHONE];
  return renderSettings({
    'GET /api/push/subscriptions': () => ({ status: 200, body: { items } }),
    'DELETE /api/push/subscriptions/p1': () => {
      if (deleteStatus === 204) items = [OLD_PHONE];
      return { status: deleteStatus };
    },
  });
}

it('removing a phone leaves the others in the list', async () => {
  const { fetchMock } = twoPhones();
  await userEvent.click(await screen.findByRole('button', { name: 'Quitar iPhone' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(dialog).toHaveTextContent('¿Quitar el iPhone añadido el 29 nov? Dejará de recibir avisos.');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Quitar' }));
  await waitFor(() => {
    expect(screen.queryByText('iPhone')).not.toBeInTheDocument();
  });
  expect(screen.getByText('Android viejo')).toBeInTheDocument();
  expect(callsTo(fetchMock, 'DELETE /api/push/subscriptions/p1')).toHaveLength(1);
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});

it('cancelling does not call the API and keeps the list', async () => {
  const { fetchMock } = twoPhones();
  await userEvent.click(await screen.findByRole('button', { name: 'Quitar iPhone' }));
  await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancelar' }));
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(callsTo(fetchMock, 'DELETE /api/push/subscriptions/p1')).toHaveLength(0);
  expect(screen.getByText('iPhone')).toBeInTheDocument();
  expect(screen.getByText('Android viejo')).toBeInTheDocument();
});

it('an error is shown and the list does not change', async () => {
  twoPhones(500);
  await userEvent.click(await screen.findByRole('button', { name: 'Quitar iPhone' }));
  const dialog = await screen.findByRole('alertdialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Quitar' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('No se pudo quitar. Inténtalo otra vez.');
  expect(screen.getByText('iPhone')).toBeInTheDocument();
  expect(screen.getByText('Android viejo')).toBeInTheDocument();
});

it('Escape closes the confirmation without removing', async () => {
  const { fetchMock } = twoPhones();
  await userEvent.click(await screen.findByRole('button', { name: 'Quitar iPhone' }));
  await screen.findByRole('alertdialog');
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(callsTo(fetchMock, 'DELETE /api/push/subscriptions/p1')).toHaveLength(0);
});
