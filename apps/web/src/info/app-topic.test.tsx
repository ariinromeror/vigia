import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { app, renderInfo } from './info-test-kit.tsx';

it('an app without a card says so and uses its container name', async () => {
  renderInfo('/info/app/nube', [app('nube')]);
  expect(await screen.findByRole('heading', { level: 1, name: 'nube' })).toBeInTheDocument();
  expect(within(screen.getByRole('article')).getByText('Sin descripción')).toBeInTheDocument();
});

it('the other language is better than none', async () => {
  renderInfo('/info/app/nube', [app('nube', {}, { aboutEn: 'Keeps the photos' })]);
  const article = await screen.findByRole('article');
  expect(within(article).getByText('Keeps the photos')).toHaveAttribute('lang', 'en');
});

it('a manageable app gets the four steps and a way to its page', async () => {
  renderInfo('/info/app/nube', [app('nube', {}, { name: 'Nube' })]);
  const steps = await screen.findByRole('list', { name: 'Cómo reiniciarla' });
  expect(within(steps).getAllByRole('listitem')).toHaveLength(4);
  expect(within(steps).getByText('Pulsa «Reiniciar».')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Abrir Nube' })).toHaveAttribute('href', '/apps/nube');
});

it('an app that cannot be managed shows no steps', async () => {
  renderInfo('/info/app/caddy', [app('caddy', { manageable: false })]);
  expect(await screen.findByText('Esta app no se puede manejar desde el panel.')).toBeInTheDocument();
  expect(screen.queryByRole('list', { name: 'Cómo reiniciarla' })).not.toBeInTheDocument();
});

it('an app that is gone offers the way back', async () => {
  renderInfo('/info/app/fantasma', [app('nube')]);
  expect(await screen.findByText('No hay una app llamada «fantasma»')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Volver al índice' })).toHaveAttribute('href', '/info');
});

it('a strange name keeps its address', async () => {
  renderInfo('/info/app/a%2Fb%20c', [app('a/b c')]);
  expect(await screen.findByRole('heading', { level: 1, name: 'a/b c' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Abrir a/b c' })).toHaveAttribute('href', '/apps/a%2Fb%20c');
});

it('the topic heading takes the focus', async () => {
  renderInfo('/info/app/nube', [app('nube')]);
  const heading = await screen.findByRole('heading', { level: 1, name: 'nube' });
  expect(heading).toHaveFocus();
});

it('the topic page still opens while the server does not answer', async () => {
  renderInfo('/info/app/nube', null);
  expect((await screen.findAllByText('Aún no hay datos de las apps')).length).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
});
