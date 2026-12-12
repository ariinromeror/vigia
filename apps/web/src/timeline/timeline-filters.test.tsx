import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { callsTo } from '../test/fetch-mock.ts';
import { freezeNow, key, renderPage } from './timeline-test-helpers.tsx';
import { timelineBody, timelineEvent } from './timeline-fixture.ts';

freezeNow();

const EMPTY = { status: 200, body: timelineBody([]) };
const reply = (...events: ReturnType<typeof timelineEvent>[]) => ({
  status: 200,
  body: timelineBody(events),
});

it('kind filter asks the api with kind', async () => {
  const { fetchMock } = renderPage({
    [key(7)]: () => reply(timelineEvent({ kind: 'action', subject: 'Reiniciaste web' })),
    [key(7, '&kind=app-down')]: () => EMPTY,
    [key(7, '&kind=problem-new&kind=problem-reopened')]: () => EMPTY,
  });
  await screen.findByText('Acción: Reiniciaste web');
  await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'Caídas');
  await waitFor(() => {
    expect(callsTo(fetchMock, key(7, '&kind=app-down'))).toHaveLength(1);
  });
  await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'Problemas');
  await waitFor(() => {
    expect(callsTo(fetchMock, key(7, '&kind=problem-new&kind=problem-reopened'))).toHaveLength(1);
  });
});

it('empty state for one app as in the mockup', async () => {
  const { fetchMock } = renderPage({
    [key(7)]: () =>
      reply(timelineEvent({ kind: 'action', app: 'web', subject: 'Reiniciaste web' })),
    [key(7, '&app=web')]: () => reply(timelineEvent({ kind: 'action', app: 'web' })),
    [key(7, '&kind=app-down&app=web')]: () => EMPTY,
    [key(30, '&kind=app-down&app=web')]: () => EMPTY,
    [key(30, '&app=web')]: () => reply(timelineEvent({ kind: 'action', app: 'web' })),
  });
  await screen.findByText('Acción: Reiniciaste web');
  await userEvent.selectOptions(screen.getByLabelText('App'), 'web');
  await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'Caídas');
  await userEvent.selectOptions(screen.getByLabelText('Fecha'), 'Últimos 30 días');
  expect(await screen.findByText('web no se ha caído en los últimos 30 días')).toBeInTheDocument();
  expect(screen.getByText(/la caída saldrá aquí con su hora y lo que duró/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Quitar los filtros' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ver todo lo de web' }));
  await waitFor(() => {
    expect(callsTo(fetchMock, key(30, '&app=web'))).toHaveLength(1);
  });
  expect(screen.queryByRole('button', { name: /Tipo:/ })).not.toBeInTheDocument();
});

it('first-use empty says nothing has happened yet', async () => {
  renderPage({ [key(7)]: () => EMPTY });
  expect(await screen.findByText('Aún no ha pasado nada que contar')).toBeInTheDocument();
  expect(screen.getByText('0 sucesos')).toBeInTheDocument();
});

it('filters can be cleared', async () => {
  renderPage({
    [key(7)]: () => reply(timelineEvent({ subject: 'Reiniciaste web', app: 'web' })),
    [key(7, '&kind=app-down&app=web')]: () =>
      reply(timelineEvent({ kind: 'app-down', app: 'web' })),
    [key(7, '&app=web')]: () => reply(timelineEvent({ app: 'web' })),
  });
  await screen.findByText('Acción: Reiniciaste web');
  await userEvent.selectOptions(screen.getByLabelText('App'), 'web');
  await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'Caídas');
  expect(screen.getByRole('button', { name: /App:.*web/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Tipo:.*Caídas/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Tipo:/ }));
  expect(screen.queryByRole('button', { name: /Tipo:/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Quitar todos' }));
  expect(screen.queryByRole('button', { name: /App:/ })).not.toBeInTheDocument();
  expect(screen.getByLabelText('App')).toHaveValue('');
});
