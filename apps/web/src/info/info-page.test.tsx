import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { app, renderInfo } from './info-test-kit.tsx';

const index = () => screen.getByRole('navigation', { name: 'Temas de Info' });

it('a new app with a card shows up with no code change', async () => {
  renderInfo('/info', [app('galeria', {}, { name: 'Galería', aboutEs: 'Guarda las fotos' })]);
  const link = await within(index()).findByRole('link', { name: /Galería/ });
  expect(link).toHaveAttribute('href', '/info/app/galeria');
  expect(link).toHaveTextContent('Guarda las fotos');
});

it('lists the ten screens, never Info itself', () => {
  renderInfo('/info', [app('nube')]);
  const screens = within(index()).getByRole('list', { name: 'Pantallas' });
  expect(within(screens).getAllByRole('link')).toHaveLength(10);
  expect(within(screens).queryByRole('link', { name: 'Info' })).not.toBeInTheDocument();
});

it('screens are listed even without app data', async () => {
  renderInfo('/info', null);
  expect(await screen.findByText('Aún no hay datos de las apps')).toBeInTheDocument();
  expect(within(index()).getByRole('link', { name: 'Servidor' })).toBeInTheDocument();
});

it('screens are listed when no report has arrived yet', async () => {
  renderInfo('/info', 'nodata');
  expect(await screen.findByText('Aún no hay datos de las apps')).toBeInTheDocument();
  expect(within(index()).getByRole('link', { name: 'Apps' })).toBeInTheDocument();
});

it('a test app is marked as a test', async () => {
  renderInfo('/info', [app('probando', {}, { kind: 'test' })]);
  expect(await within(index()).findByText(/prueba/)).toBeInTheDocument();
});

it('says to pick a topic when none is open', async () => {
  renderInfo('/info', [app('nube')]);
  expect(await screen.findByText('Elige un tema')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Info' })).toBeInTheDocument();
});

it('an unknown address explains itself and offers the index', async () => {
  renderInfo('/info/nada/de/esto', []);
  expect(await screen.findByText('Ese tema no existe')).toBeInTheDocument();
});
