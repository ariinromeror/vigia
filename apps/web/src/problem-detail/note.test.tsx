import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { callsTo } from '../test/fetch-mock.ts';
import { detail, ID, NOTE, renderDetail } from './detail-test-kit.tsx';

const WITH_NOTE = {
  [`GET /api/problems/${ID}`]: () => ({ status: 200, body: detail({ hasNote: true }) }),
  [`GET /api/problems/${ID}/note`]: () => ({ status: 200, body: NOTE }),
};
const WITHOUT_NOTE = {
  [`GET /api/problems/${ID}`]: () => ({ status: 200, body: detail() }),
};

it('note with html is shown as text', async () => {
  const body = '<img src=x onerror=alert(1)>';
  renderDetail({
    ...WITH_NOTE,
    [`GET /api/problems/${ID}/note`]: () => ({ status: 200, body: { ...NOTE, body } }),
  });
  expect(await screen.findByText(body)).toBeInTheDocument();
  expect(document.querySelector('img')).toBeNull();
  expect(screen.getByText('Solo para ti: esta nota nunca se envía a la IA')).toBeInTheDocument();
});

it('note over 4000 shows the limit message', async () => {
  renderDetail(WITHOUT_NOTE);
  await userEvent.click(await screen.findByRole('button', { name: 'Escribir una nota' }));
  const box = screen.getByLabelText('Tu nota');
  await userEvent.click(box);
  await userEvent.paste('a'.repeat(4001));
  await userEvent.click(screen.getByRole('button', { name: 'Guardar la nota' }));
  expect(screen.getByText('La nota puede tener hasta 4000 caracteres')).toBeInTheDocument();
  expect(screen.getByText('4001 / 4000')).toBeInTheDocument();
});

it('empty note card offers to write one', async () => {
  const { fetchMock } = renderDetail(WITHOUT_NOTE);
  expect(await screen.findByText('Aún no hay nota')).toBeInTheDocument();
  expect(screen.getByText('Apunta qué hiciste para arreglarlo, por si vuelve.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Escribir una nota' })).toBeInTheDocument();
  expect(callsTo(fetchMock, `GET /api/problems/${ID}/note`)).toHaveLength(0);
});

it('saving a note shows it without reload', async () => {
  const { fetchMock } = renderDetail({
    ...WITHOUT_NOTE,
    [`PUT /api/problems/${ID}/note`]: () => ({ status: 200, body: NOTE }),
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Escribir una nota' }));
  await userEvent.type(screen.getByLabelText('Tu nota'), 'Restarted nube');
  await userEvent.click(screen.getByRole('button', { name: 'Guardar la nota' }));
  expect(await screen.findByText('Restarted nube')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Editar la nota' })).toBeInTheDocument();
  const [put] = callsTo(fetchMock, `PUT /api/problems/${ID}/note`);
  expect(put?.[1]?.body).toBe(JSON.stringify({ body: 'Restarted nube' }));
  expect(callsTo(fetchMock, `GET /api/problems/${ID}`)).toHaveLength(1);
});

it('deleting a note brings back the empty card', async () => {
  renderDetail({ ...WITH_NOTE, [`DELETE /api/problems/${ID}/note`]: () => ({ status: 204 }) });
  await userEvent.click(await screen.findByRole('button', { name: 'Borrar la nota' }));
  expect(await screen.findByText('Aún no hay nota')).toBeInTheDocument();
  expect(screen.queryByText('Restarted nube')).toBeNull();
});
