import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { freezeNow, key, renderPage } from './timeline-test-helpers.tsx';
import { localIso, timelineBody, timelineEvent } from './timeline-fixture.ts';

freezeNow();

const rowOf = (text: string | RegExp) =>
  within(screen.getByText(text).closest('tr') as HTMLElement);
const EMPTY = { status: 200, body: timelineBody([]) };
const reply = (...events: ReturnType<typeof timelineEvent>[]) => ({
  status: 200,
  body: timelineBody(events),
});

it('groups events by local day, newest first', async () => {
  renderPage({
    [key(7)]: () =>
      reply(
        timelineEvent({ id: 'c', at: localIso(11, 28, 11), kind: 'internet-outage' }),
        timelineEvent({ id: 'a', at: localIso(11, 30, 9), kind: 'ssh-login', subject: 'arin' }),
        timelineEvent({ id: 'b', at: localIso(11, 29, 18), kind: 'maintenance' }),
      ),
  });
  const heads = await screen.findAllByRole('rowheader');
  expect(heads.map((h) => h.textContent)).toEqual([
    'Hoy, lunes 30 de noviembre',
    'Ayer, domingo 29 de noviembre',
    'Sábado 28 de noviembre',
  ]);
  expect(screen.getByText('3 sucesos en 3 días con algo que contar')).toBeInTheDocument();
});

it('open outage says ongoing', async () => {
  renderPage({
    [key(7)]: () => reply(timelineEvent({ kind: 'internet-outage', endedAt: null })),
  });
  await screen.findByText('Sin internet en casa.');
  const row = rowOf('Sin internet en casa.');
  expect(row.getAllByText('Sigue').length).toBeGreaterThan(0);
});

it('duration is shown for closed periods', async () => {
  renderPage({
    [key(7)]: () =>
      reply(
        timelineEvent({
          kind: 'app-down',
          app: 'fotos',
          subject: 'fotos',
          at: localIso(11, 30, 3, 10),
          endedAt: localIso(11, 30, 3, 12),
        }),
        timelineEvent({ id: 'x', kind: 'action', at: localIso(11, 30, 8) }),
      ),
  });
  await screen.findByText('fotos se cayó.');
  const row = rowOf('fotos se cayó.');
  expect(row.getByText('2 min', { selector: 'td' })).toBeInTheDocument();
  expect(row.getByText('Duró 2 min')).toBeInTheDocument();
  expect(row.getByText('Caída')).toBeInTheDocument();
  expect(rowOf('Se hizo una acción.').getByText('—')).toBeInTheDocument();
});

it('ssh login row names the user', async () => {
  renderPage({
    [key(7)]: () =>
      reply(timelineEvent({ kind: 'ssh-login', subject: 'arin', data: { ip: '192.168.1.20' } })),
  });
  await screen.findByText('Entrada de arin por SSH');
  const row = rowOf('Entrada de arin por SSH');
  expect(row.getByText('Entrada SSH')).toBeInTheDocument();
  expect(row.getByText('Desde 192.168.1.20')).toBeInTheDocument();
});

it('problem rows link to the problem', async () => {
  renderPage({
    [key(7)]: () =>
      reply(
        timelineEvent({
          kind: 'problem-reopened',
          subject: 'Memoria alta en nube',
          app: 'nube',
          problemId: 'p-1',
        }),
      ),
  });
  const link = await screen.findByRole('link', { name: /Memoria alta en nube/ });
  expect(link).toHaveAttribute('href', '/problems/p-1');
  expect(link).toHaveTextContent('Vuelve el problema «Memoria alta en nube»');
});

it('truncated shows the warning', async () => {
  renderPage({ [key(7)]: () => ({ status: 200, body: timelineBody([timelineEvent()], true) }) });
  expect(await screen.findByText('Hay más: acorta las fechas')).toBeInTheDocument();
});

it('timeline-changed reloads', async () => {
  let calls = 0;
  const { client } = renderPage({
    [key(7)]: () => {
      calls += 1;
      return calls === 1 ? EMPTY : reply(timelineEvent({ kind: 'internet-outage' }));
    },
  });
  await screen.findByText('Aún no ha pasado nada que contar');
  act(() => {
    client.push('timeline', { type: 'timeline-changed' });
  });
  expect(await screen.findByText('Sin internet en casa.')).toBeInTheDocument();
});

it('network error offers to try again', async () => {
  let calls = 0;
  renderPage({
    [key(7)]: () => {
      calls += 1;
      return calls === 1 ? { status: 500 } : reply(timelineEvent({ kind: 'internet-outage' }));
    },
  });
  expect(await screen.findByText('No se ha podido cargar la línea de tiempo')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Volver a intentarlo' }));
  expect(await screen.findByText('Sin internet en casa.')).toBeInTheDocument();
});
