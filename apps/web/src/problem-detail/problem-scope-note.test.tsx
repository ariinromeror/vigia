import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { detail, ID, renderDetail } from './detail-test-kit.tsx';

const serve = (patch: Parameters<typeof detail>[0]) => ({
  [`GET /api/problems/${ID}`]: () => ({ status: 200, body: detail(patch) }),
});

it('a real problem has no scope line', async () => {
  renderDetail(serve({}));
  await screen.findByRole('heading', { name: 'Memoria alta en nube' });
  expect(screen.queryByText(/no cuenta ni avisa/)).toBeNull();
  expect(screen.queryByText(/Callado por una regla/)).toBeNull();
});

it('a test problem says it does not count or alert', async () => {
  renderDetail(serve({ scope: 'test' }));
  expect(await screen.findByText('Viene de una app de prueba: no cuenta ni avisa.')).toBeInTheDocument();
});

it('a startup problem says it counts if it comes back', async () => {
  renderDetail(serve({ scope: 'startup' }));
  expect(
    await screen.findByText('Solo se ha visto al arrancar: si se repite después, contará.'),
  ).toBeInTheDocument();
});

it('a muted problem names the reason and links to Ajustes', async () => {
  renderDetail(serve({ scope: 'muted', mutedReason: 'Sale cada noche al arrancar' }));
  expect(
    await screen.findByText('Callado por una regla de ruido: Sale cada noche al arrancar'),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver las reglas en Ajustes' })).toHaveAttribute(
    'href',
    '/settings',
  );
});

it('a muted problem without a reason still explains itself', async () => {
  renderDetail(serve({ scope: 'muted', mutedReason: null }));
  expect(await screen.findByRole('link', { name: 'Ver las reglas en Ajustes' })).toBeInTheDocument();
  expect(screen.queryByText(/null|undefined/)).toBeNull();
});
