import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { callsTo } from '../../test/fetch-mock.ts';
import { detail, ID, renderDetail } from '../detail-test-kit.tsx';

const URL_ES = `/api/problems/${ID}/explanation?lang=es`;
const base = { [`GET /api/problems/${ID}`]: () => ({ status: 200, body: detail() }) };
const ready = (simple: string, technical = 'Detalle técnico') => ({
  status: 200,
  body: { status: 'ready', explanation: { simple, technical, confidence: 'medium', lang: 'es', provider: 'groq', model: 'm' } },
});

it('explanation renders as text', async () => {
  const hostile = '<img src=x onerror=alert(1)> **no negrita**';
  renderDetail({ ...base, [`GET ${URL_ES}`]: () => ready(hostile) });
  expect(await screen.findByText(hostile)).toBeInTheDocument();
  expect(document.querySelector('img')).toBeNull();
});

it('switches to the technical version', async () => {
  renderDetail({ ...base, [`GET ${URL_ES}`]: () => ready('Versión simple') });
  await screen.findByText('Versión simple');
  await userEvent.click(screen.getByRole('radio', { name: 'Versión técnica' }));
  expect(screen.getByText('Detalle técnico')).toBeInTheDocument();
});

it.each([
  ['off', /La IA está apagada/],
  ['no-quota', /ha llegado a su límite/],
  ['pending', /se está preparando/],
])('shows the %s state', async (status, text) => {
  renderDetail({ ...base, [`GET ${URL_ES}`]: () => ({ status: 200, body: { status } }) });
  expect(await screen.findByText(text)).toBeInTheDocument();
});

it('asks for the explanation in the current language', async () => {
  const { fetchMock } = renderDetail({
    ...base,
    [`GET ${URL_ES}`]: () => ({ status: 200, body: { status: 'pending' } }),
    [`POST /api/problems/${ID}/explain?lang=es`]: () => ({ status: 202, body: { status: 'pending' } }),
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Pedirla en Español' }));
  expect(callsTo(fetchMock, `POST /api/problems/${ID}/explain?lang=es`)).toHaveLength(1);
});
